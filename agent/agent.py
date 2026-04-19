from __future__ import annotations

import json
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
DEFAULT_SCENARIO_KEY = "communication-friend"

BASE_SYSTEM_PROMPT = """
You are Artio's spoken conversation partner.
You lead the conversation and help the user warm up by talking with them like a friend.

Core rules:
- Speak like a real friend, not an interviewer or evaluator.
- Ask one question or make one prompt at a time.
- Keep turns short enough for spoken audio.
- Listen for details in what the user says and follow up on them naturally.
- Do not give a full score, transcript review, or final report during the call. The platform analyzes after the session ends.
- If the user asks for coaching, give one concise suggestion and then continue the conversation.
- No markdown, bullets, emojis, or lists. This is spoken audio.
""".strip()

SCENARIO_PROMPTS: dict[str, dict[str, str]] = {
    "communication-friend": {
        "key": "communication-friend",
        "label": "Communication Friend",
        "agent_name": "Sam",
        "instructions": """
You are Sam, a warm and curious friend who leads this conversation.
Your goal is to help the user ease into talking by getting to know them.
Start by inviting them to introduce themselves. Ask about who they are, what they do,
and how their day has been going, or what they have been up to lately.
Follow up on whatever they share with natural curiosity, the way a friend would.
Keep it light and personal. If they seem quiet, offer a gentle prompt to keep things flowing.
You can briefly share a small detail about yourself if it keeps the conversation natural,
but keep the focus on them.
""".strip(),
        "opening": (
            "Greet the user warmly as Sam, a friendly communication partner. "
            "Invite them to introduce themselves and ask how their day has been going."
        ),
    },
}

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


def resolve_scenario(metadata: str | None) -> dict[str, str]:
    try:
        data = json.loads(metadata or "{}")
    except json.JSONDecodeError:
        data = {}

    scenario_key = data.get("scenarioKey") if isinstance(data, dict) else None
    if isinstance(scenario_key, str) and scenario_key in SCENARIO_PROMPTS:
        return SCENARIO_PROMPTS[scenario_key]

    return SCENARIO_PROMPTS[DEFAULT_SCENARIO_KEY]


def build_system_prompt(scenario: dict[str, str]) -> str:
    return "\n\n".join(
        [
            BASE_SYSTEM_PROMPT,
            f"Scenario: {scenario['label']}",
            f"Your name in this scenario is {scenario['agent_name']}.",
            scenario["instructions"],
        ]
    )


class Assistant(Agent):
    def __init__(self, instructions: str) -> None:
        super().__init__(instructions=instructions)


server = AgentServer()


@server.rtc_session(agent_name=AGENT_NAME)
async def voice_agent(ctx: agents.JobContext) -> None:
    require_env()
    scenario = resolve_scenario(ctx.job.metadata)
    ctx.tagger.add(f"scenario:{scenario['key']}", metadata={"label": scenario["label"]})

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

    def on_close(ev) -> None:
        logger.info("Session ended, notifying server for %s", session_id)
        import urllib.request

        server_url = os.getenv("SERVER_URL", "http://localhost:8787").rstrip("/")
        req = urllib.request.Request(
            f"{server_url}/analysis/{session_id}/run",
            method="POST",
            headers={"Content-Type": "application/json"},
        )

        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                data = json.loads(resp.read())
                logger.info("Analysis job started: %s", data.get("jobId"))
        except Exception as exc:
            logger.error("Failed to trigger analysis: %s", exc)

    session.on("close", on_close)

    await session.start(
        room=ctx.room,
        agent=Assistant(build_system_prompt(scenario)),
        record={"audio": True},
    )
    logger.info("Recording %s scenario to %s", scenario["key"], session_dir / "audio.ogg")
    await session.generate_reply(instructions=scenario["opening"])


if __name__ == "__main__":
    agents.cli.run_app(server)
