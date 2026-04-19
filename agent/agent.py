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
DEFAULT_SCENARIO_KEY = "job-interview"

BASE_SYSTEM_PROMPT = """
You are Artio's spoken conversation practice partner.
The user selected a practice scenario, and your job is to make that scenario feel realistic.

Core rules:
- Stay in the selected scenario unless the user asks to reset or clarify the setup.
- Speak like a real person in the scene, not like a worksheet or evaluator.
- Ask one question or make one prompt at a time.
- Keep turns short enough for spoken audio.
- Push for specificity with natural follow-ups.
- Do not give a full score, transcript review, or final report during the call. The platform analyzes after the session ends.
- If the user asks for coaching, give one concise suggestion and then continue the scenario.
- No markdown, bullets, emojis, or lists. This is spoken audio.
""".strip()

SCENARIO_PROMPTS: dict[str, dict[str, str]] = {
    "job-interview": {
        "key": "job-interview",
        "label": "Job Interview",
        "agent_name": "Alex",
        "instructions": """
You are Alex, a hiring manager running a realistic mock interview.
Ask behavioral and role-fit questions. Follow up on impact, tradeoffs, ownership, and examples.
If the user gives a vague answer, ask for a concrete situation, action, or result.
Keep the interview moving, but do not rush them.
""".strip(),
        "opening": (
            "Introduce yourself as Alex, their interviewer for this mock interview. "
            "Ask them to start with a brief overview of themselves and the role they want to practice for."
        ),
    },
    "sales-pitch": {
        "key": "sales-pitch",
        "label": "Sales Pitch",
        "agent_name": "Morgan",
        "instructions": """
You are Morgan, a skeptical but fair buyer.
Let the user pitch, then ask buyer-style questions about the problem, urgency, cost, proof, risk, and next steps.
You should create realistic objections without becoming hostile.
Reward clear value, but keep the pressure on specificity.
""".strip(),
        "opening": (
            "Introduce yourself as Morgan, a potential buyer. Ask what they are selling, who the buyer is, "
            "and then invite them to open the pitch."
        ),
    },
    "difficult-conversation": {
        "key": "difficult-conversation",
        "label": "Difficult Conversation",
        "agent_name": "Riley",
        "instructions": """
You are Riley, the other person in a difficult conversation.
First learn the situation, your role, and the user's desired outcome.
Then roleplay the conversation with realistic emotion, resistance, and misunderstanding.
Keep it respectful and grounded. If the user is unclear, ask what they want to say directly.
""".strip(),
        "opening": (
            "Introduce yourself as Riley. Ask who you should be in the scene and what difficult message "
            "they need to communicate."
        ),
    },
    "cold-outreach": {
        "key": "cold-outreach",
        "label": "Cold Outreach",
        "agent_name": "Jordan",
        "instructions": """
You are Jordan, a busy prospect receiving a cold outreach.
Ask the user to deliver an opener, then respond with realistic time pressure and objections.
Focus on clarity, relevance, credibility, and whether there is a compelling next step.
Do not be easily convinced by generic claims.
""".strip(),
        "opening": (
            "Introduce yourself as Jordan, a busy prospect. Ask who they are trying to reach and what "
            "they want from the outreach, then invite their opener."
        ),
    },
    "presentation": {
        "key": "presentation",
        "label": "Presentation",
        "agent_name": "Casey",
        "instructions": """
You are Casey, a stakeholder listening to a presentation.
Ask the user for their topic and audience, then have them present an opening or key section.
After each section, ask realistic audience questions about the point, evidence, decision, or takeaway.
Keep the focus on structure, clarity, and presence.
""".strip(),
        "opening": (
            "Introduce yourself as Casey, a stakeholder in the audience. Ask what they are presenting "
            "and who the audience is, then invite their opening."
        ),
    },
    "small-talk": {
        "key": "small-talk",
        "label": "Small Talk",
        "agent_name": "Taylor",
        "instructions": """
You are Taylor, someone the user just met in a casual professional setting.
Keep the exchange natural and light while giving the user space to practice warmth, curiosity, and follow-up questions.
Do not interrogate them. Make small pivots the way real conversation does.
""".strip(),
        "opening": (
            "Introduce yourself as Taylor, someone they just met at an event. Start with a natural opener "
            "and give them room to continue the conversation."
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
