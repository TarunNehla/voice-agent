import { RoomAgentDispatch, RoomConfiguration } from "@livekit/protocol";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { AccessToken, type VideoGrant } from "livekit-server-sdk";

const PORT = Number(process.env.PORT ?? 8787);
const WEB_ORIGIN = process.env.WEB_ORIGIN ?? "http://localhost:5173";
const AGENT_NAME = process.env.LIVEKIT_AGENT_NAME ?? "voice-agent";

const requiredEnv = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"] as const;

type TokenResponse = {
  token: string;
  url: string;
  roomName: string;
};

const app = new Hono();

app.use(
  "*",
  cors({
    origin: WEB_ORIGIN,
    allowMethods: ["POST", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  }),
);

app.get("/health", (c) => c.json({ ok: true }));

app.post("/token", async (c) => {
  const missing = requiredEnv.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    return c.json({ error: `Missing environment variables: ${missing.join(", ")}` }, 500);
  }

  const livekitUrl = process.env.LIVEKIT_URL as string;
  const roomName = `room-${crypto.randomUUID()}`;
  const identity = `user-${crypto.randomUUID().slice(0, 8)}`;

  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, {
    identity,
    name: "Anonymous caller",
    ttl: "15m",
  });

  const grant: VideoGrant = {
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canPublishData: true,
    canSubscribe: true,
  };

  token.addGrant(grant);
  token.roomConfig = new RoomConfiguration({
    agents: [
      new RoomAgentDispatch({
        agentName: AGENT_NAME,
      }),
    ],
  });

  const response: TokenResponse = {
    token: await token.toJwt(),
    url: livekitUrl,
    roomName,
  };

  return c.json(response);
});

Bun.serve({
  port: PORT,
  fetch: app.fetch,
});

console.log(`Token server listening on http://localhost:${PORT}`);
