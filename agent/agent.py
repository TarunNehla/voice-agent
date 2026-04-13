from __future__ import annotations

import logging
import os
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
from livekit import agents
from livekit.agents import Agent, AgentServer, AgentSession, TurnHandlingOptions
from livekit.plugins import cartesia, deepgram, openai

logger = logging.getLogger("voice-agent")

ROOT_DIR = Path(__file__).resolve().parents[1]
RECORDINGS_DIR = ROOT_DIR / "recordings"
load_dotenv(ROOT_DIR / ".env")

AGENT_NAME = os.getenv("LIVEKIT_AGENT_NAME", "voice-agent")
CARTESIA_VOICE_ID = os.getenv("CARTESIA_VOICE_ID", "f786b574-daa5-4673-aa0c-cbe3e8534c02")
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "openai/gpt-4o-mini")

SYSTEM_PROMPT = """
You are a concise voice assistant for a local development smoke test.
Speak naturally in short sentences. Avoid markdown, bullets, emojis, and long lists.
If the user asks who you are, say you are the LiveKit voice agent running in this project.
When you are unsure, say so briefly and ask one clear follow-up question.
""".strip()

REQUIRED_ENV = (
    "LIVEKIT_URL",
    "LIVEKIT_API_KEY",
    "LIVEKIT_API_SECRET",
    "DEEPGRAM_API_KEY",
    "CARTESIA_API_KEY",
    "OPENROUTER_API_KEY",
)


def require_env() -> None:
    missing = [key for key in REQUIRED_ENV if not os.getenv(key)]

    if missing:
        missing_list = ", ".join(missing)
        raise RuntimeError(f"Missing required environment variables: {missing_list}")


class Assistant(Agent):
    def __init__(self) -> None:
        super().__init__(instructions=SYSTEM_PROMPT)


server = AgentServer()


@server.rtc_session(agent_name=AGENT_NAME)
async def voice_agent(ctx: agents.JobContext) -> None:
    require_env()

    # Point the session directory to a persistent recordings folder so the
    # built-in RecorderIO saves audio there instead of a temp dir.
    session_id = datetime.now().strftime("%Y%m%d_%H%M%S") + f"_{ctx.room.name}"
    session_dir = RECORDINGS_DIR / session_id
    session_dir.mkdir(parents=True, exist_ok=True)
    ctx._session_directory = session_dir  # type: ignore[attr-defined]

    session = AgentSession(
        stt=deepgram.STTv2(model="flux-general-en"),
        llm=openai.LLM(
            model=OPENROUTER_MODEL,
            api_key=os.environ["OPENROUTER_API_KEY"],
            base_url="https://openrouter.ai/api/v1",
        ),
        tts=cartesia.TTS(
            model="sonic-3",
            voice=CARTESIA_VOICE_ID,
            language="en",
        ),
        turn_handling=TurnHandlingOptions(turn_detection="stt"),
        use_tts_aligned_transcript=True,
    )

    await session.start(room=ctx.room, agent=Assistant(), record={"audio": True})
    logger.info(f"Recording to {session_dir / 'audio.ogg'}")
    await session.generate_reply(instructions="Greet the user and offer your help.")


if __name__ == "__main__":
    agents.cli.run_app(server)
