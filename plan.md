# Voice Agent Platform — Phase 1 Plan

## Context
Greenfield, local-dev build of a voice agent platform. Goal: get a working React → LiveKit → Python-agent voice loop running end-to-end, using Deepgram Flux (STT), OpenRouter (LLM), and Cartesia Sonic-3 (TTS). Phase 1 is intentionally lean: **no auth, no DB, no conversation storage, no vector DB, no memory layer**.

Architecture follows the **two-plane pattern** used by Vapi / Retell / Pipecat / LiveKit's own reference stack: a TS control plane (web API) and a Python realtime plane (voice pipeline). Phase 1 pre-commits to the split so there is zero migration cost when Phase 2 grows the control plane (auth/DB/config) and Phase 3 adds ML-heavy features (memory/RAG) that the Python ecosystem dominates.

## Architecture

```
[React / Vite]
     │
     │  POST /token         (one-time, HTTP)
     ▼
[Hono on Bun — control plane]  ──mints LiveKit JWT──▶ returns {token, url, roomName}
     
[React / Vite]  ◀──── WebRTC audio ────▶  LiveKit Cloud  ◀──── WebRTC audio ────▶  [Python agent worker]
                                                                                         │
                                                                                         ├─ Deepgram Flux (STT + built-in endpointing)
                                                                                         ├─ OpenRouter → openai/gpt-4o-mini (LLM)
                                                                                         └─ Cartesia Sonic-3 (TTS)
```

Hono is touched **once** per session (to sign a token) and is then out of the path. During the call, React and the Python worker are peers in the same LiveKit room; audio flows directly over WebRTC through LiveKit Cloud. The Python worker is registered with a fixed agent name, and LiveKit Cloud **auto-dispatches** it into every new room matching that name — no explicit dispatch RPC needed.

## Locked decisions

| Area | Choice |
|---|---|
| Frontend | React + Vite + TypeScript |
| Frontend LiveKit client | `@livekit/components-react` + `livekit-client` (use `useVoiceAssistant`, `RoomAudioRenderer`, `BarVisualizer`) |
| Control plane | Hono on Bun, TS, pnpm workspace member |
| Control plane Phase 1 scope | one endpoint: `POST /token` → `{ token, url, roomName }` |
| Realtime plane | Python LiveKit Agents worker |
| Python packaging | `uv` (single tool: venv + lockfile + runner) |
| LiveKit host | LiveKit Cloud free tier (wss URL in `.env`) |
| Session start | Hono generates UUID room name + anon identity; LiveKit auto-dispatch |
| LLM | `openai/gpt-4o-mini` via OpenRouter (base_url override on LiveKit's openai plugin) |
| STT | Deepgram Flux via `livekit-plugins-deepgram` |
| TTS | Cartesia Sonic-3 via `livekit-plugins-cartesia` |
| Turn detection | Ride Flux's built-in endpointing events; no local VAD/turn-detector |
| Env vars | Single root `.env`; web reads `VITE_*`, server + agent read full set |
| System prompt | Hardcoded constant in `agent/agent.py` for Phase 1 |
| Dev runner | Root `pnpm dev` using `concurrently` to boot web + server + agent |
| Tests | None. Manual smoke test only. |

## File layout

```
voice-agent-project/
  pnpm-workspace.yaml
  package.json              # root: devDeps (concurrently), scripts (dev)
  .env.example              # all keys, documented
  .env                      # gitignored
  .gitignore
  README.md                 # setup + run instructions

  apps/
    web/                    # React + Vite + TS
      package.json
      vite.config.ts
      index.html
      src/
        main.tsx
        App.tsx             # Start/Stop + <LiveKitRoom> + visualizer + transcript
        lib/token.ts        # fetches POST /token from control plane

    server/                 # Hono on Bun
      package.json
      tsconfig.json
      src/
        index.ts            # Hono app, CORS for localhost:5173, POST /token

  agent/                    # Python, NOT in pnpm workspace
    pyproject.toml          # uv-managed
    uv.lock
    .python-version
    agent.py                # LiveKit Agents worker, SYSTEM_PROMPT, pipeline
```

## Critical files to create

- **`package.json` (root)** — `"dev": "concurrently -n web,server,agent -c blue,green,magenta \"pnpm --filter web dev\" \"pnpm --filter server dev\" \"cd agent && uv run python agent.py dev\""`, devDep: `concurrently`.
- **`pnpm-workspace.yaml`** — includes `apps/*` (and `packages/*` if we add shared later).
- **`.env.example`** — documents `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `DEEPGRAM_API_KEY`, `CARTESIA_API_KEY`, `OPENROUTER_API_KEY`, `VITE_LIVEKIT_URL`, `VITE_SERVER_URL`.
- **`apps/server/src/index.ts`** — Hono app. On `POST /token`: generate `roomName = crypto.randomUUID()`, `identity = "user-" + short()`, use `livekit-server-sdk` `AccessToken`, grant `roomJoin + canPublish + canSubscribe`, return `{ token, url: process.env.LIVEKIT_URL, roomName }`. CORS `http://localhost:5173`.
- **`apps/web/src/App.tsx`** — Start button → fetches token → renders `<LiveKitRoom token url connect audio>` with `<RoomAudioRenderer />`, `<BarVisualizer />` bound to the agent participant, and a transcript list built from `useVoiceAssistant().agentTranscriptions` + user transcriptions. End button disconnects.
- **`agent/pyproject.toml`** — deps: `livekit-agents`, `livekit-plugins-deepgram`, `livekit-plugins-cartesia`, `livekit-plugins-openai`, `python-dotenv`.
- **`agent/agent.py`** — entrypoint using `livekit.agents.cli.run_app(WorkerOptions(...))`. Inside the entry function: build a `VoicePipelineAgent` (or the current equivalent) wiring `deepgram.STT(model="flux-...")`, `openai.LLM(base_url="https://openrouter.ai/api/v1", api_key=OPENROUTER_API_KEY, model="openai/gpt-4o-mini")`, `cartesia.TTS(model="sonic-3", voice=...)`. Hardcoded `SYSTEM_PROMPT = "..."`. No separate VAD/turn-detector — rely on Deepgram Flux endpointing events emitted by the Deepgram plugin.

## Implementation order (step by step)

1. **Repo skeleton.** Root `package.json`, `pnpm-workspace.yaml`, `.gitignore`, `.env.example`, `README.md`. Empty `apps/web`, `apps/server`, `agent/` folders.
2. **LiveKit Cloud account.** Create project, copy URL + API key + secret into `.env`.
3. **Grab API keys.** Deepgram, Cartesia, OpenRouter — put in `.env`.
4. **Hono `/token`.** `pnpm create hono@latest apps/server --template bun`, add `livekit-server-sdk`, write the endpoint, test with `curl`.
5. **React client.** `pnpm create vite@latest apps/web -- --template react-ts`, add `@livekit/components-react livekit-client`, write `App.tsx` with Start/End + `LiveKitRoom` + visualizer + transcript. Verify it connects to an empty room (no agent yet) and shows the local audio track.
6. **Python agent worker.** `cd agent && uv init && uv add livekit-agents livekit-plugins-deepgram livekit-plugins-cartesia livekit-plugins-openai python-dotenv`. Write `agent.py` with the pipeline. `uv run python agent.py dev` to register the worker.
7. **Root `pnpm dev`.** Wire `concurrently`. Boot all three with one command.
8. **Smoke test.** Talk to the agent end-to-end. Iterate on `SYSTEM_PROMPT` and voice until it feels right.

## Verification (manual smoke test)

From a clean clone:

```bash
pnpm install
cd agent && uv sync && cd ..
cp .env.example .env       # fill in keys
pnpm dev
```

Open `http://localhost:5173`. Expected flow:

1. **Happy path.** Click **Start Call**. Browser prompts for mic permission → grant. Agent state pill shows `listening`. Say: *"Hi, who are you?"*. Within ~1–2s TTFT, pill flips to `thinking` then `speaking`, the visualizer animates, and the agent replies through your speakers. The transcript list shows both your turn and the agent's turn as text. Click **End Call** → disconnects cleanly.
2. **Interruption / barge-in.** Start a call. Ask the agent to *"count to 20 slowly"*. While it's speaking, say *"stop, tell me a joke instead"*. The agent should cut off mid-count and switch topics (this exercises Flux's endpointing + the pipeline's interrupt handling).
3. **Silence.** Start a call, stay silent for 10s. Agent should not fire spurious turns.
4. **Bad key.** Break `OPENROUTER_API_KEY` in `.env`, restart. Start a call → agent should log a clear error; UI should still show connection state correctly rather than freezing.
5. **Restart resilience.** Ctrl+C the agent process mid-call → pill should reflect disconnect. Restart agent with `cd agent && uv run python agent.py dev` → next Start Call should auto-dispatch the new worker.

No automated tests in Phase 1. Keep a short `VERIFICATION.md` with the above checklist so future-you can re-run it after each meaningful change.

## Out of scope (explicit)

- Authentication (deferred to Phase 2; Better Auth candidate).
- Database, conversation storage, call history.
- Vector DB, memory, RAG.
- Multi-agent, per-session agent configuration / metadata.
- SIP/phone integration.
- Deployment, CI, Docker.
- Observability beyond stdout logs.

## Phase 2+ teaser (why the split exists)

Phase 2 extends Hono with auth + Postgres + agent config CRUD, and switches session start from "anon UUID" to authenticated users. The Python worker gains a config fetch at room join to read per-agent system prompts from the DB. Phase 3 adds memory/RAG on the Python side using pgvector or similar. The Phase 1 split means none of these phases require moving code between runtimes — each plane grows in its native ecosystem.
