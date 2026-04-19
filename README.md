# Voice Agent Platform

Phase 1 local development scaffold for a React frontend, Hono/Bun control plane, LiveKit Cloud media room, and Python LiveKit Agents worker.

## Prerequisites

- Node.js 20 or newer
- pnpm 10.15 or newer
- Bun
- Python 3.10 or newer
- uv
- LiveKit Cloud project
- API keys for Deepgram, Cartesia, and OpenRouter

## Setup

```bash
pnpm install
cd agent && uv sync && cd ..
cp .env.example .env
```

Fill in `.env` with your LiveKit Cloud credentials and provider API keys.

## Run

```bash
pnpm dev
```

Open `http://localhost:3000`, click **Start Call**, allow microphone access, and speak to the agent. The server mints a LiveKit join token for a new room and includes a room configuration that dispatches the `voice-agent` worker into that room.

## Apps

- `apps/web`: React + Vite client using LiveKit React components.
- `apps/server`: Hono on Bun token endpoint at `POST /token`.
- `agent`: Python LiveKit Agents worker using Deepgram Flux, OpenRouter, and Cartesia Sonic-3.

## Notes

- Phase 1 intentionally has no auth, database, call history, memory, RAG, deployment, Docker, or CI.
- The Python worker uses Deepgram Flux STT endpointing via `turn_detection="stt"` and does not configure a separate local VAD or turn detector.
- The agent name is `voice-agent`; keep the server dispatch value and Python `@server.rtc_session(agent_name=...)` value in sync.
