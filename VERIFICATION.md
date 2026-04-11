# Manual Verification

From a clean clone:

```bash
pnpm install
cd agent && uv sync && cd ..
cp .env.example .env
pnpm dev
```

Fill `.env` before running `pnpm dev`.

## Checklist

- Happy path: click **Start Call**, allow microphone access, say "Hi, who are you?", hear an agent reply, see user and agent transcript text, then click **End Call** and confirm disconnect.
- Interruption: ask the agent to count to 20 slowly, then say "stop, tell me a joke instead" while it is speaking and confirm it changes topic.
- Silence: start a call and stay silent for 10 seconds; confirm no spurious turn is generated.
- Bad key: break `OPENROUTER_API_KEY`, restart, start a call, and confirm the agent logs a clear provider error while the UI connection state remains accurate.
- Restart resilience: stop the agent process mid-call, confirm the UI reflects the disconnect, restart with `cd agent && uv run python agent.py dev`, then start a new call and confirm dispatch works.
