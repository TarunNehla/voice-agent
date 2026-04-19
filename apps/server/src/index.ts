import { RoomAgentDispatch, RoomConfiguration } from "@livekit/protocol";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { AccessToken, type VideoGrant } from "livekit-server-sdk";
import { analysisApp } from "./analysis/routes";
import { auth } from "./lib/auth";
import { type AuthVariables, requireAuth } from "./lib/auth-middleware";
import { rememberRoomOwner } from "./lib/room-owners";
import { DEFAULT_SCENARIO_KEY, getScenarioByKey, isScenarioKey, type ScenarioKey } from "./lib/scenarios";

const PORT = Number(process.env.PORT ?? 8787);
const WEB_ORIGIN = process.env.WEB_ORIGIN ?? "http://localhost:3000";
const AGENT_NAME = process.env.LIVEKIT_AGENT_NAME ?? "voice-agent";

const requiredEnv = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"] as const;

type TokenResponse = {
  token: string;
  url: string;
  roomName: string;
  scenarioKey: ScenarioKey;
  scenarioLabel: string;
};

type TokenRequest = {
  scenarioKey?: unknown;
};

const app = new Hono<{ Variables: AuthVariables }>();

app.use(
  "*",
  cors({
    origin: WEB_ORIGIN,
    credentials: true,
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);

app.get("/health", (c) => c.json({ ok: true }));
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.route("/analysis", analysisApp);

app.use("/token", requireAuth);
app.post("/token", async (c) => {
  const user = c.get("user");
  const missing = requiredEnv.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    return c.json({ error: `Missing environment variables: ${missing.join(", ")}` }, 500);
  }

  let body: TokenRequest = {};
  try {
    body = (await c.req.json()) as TokenRequest;
  } catch {
    body = {};
  }

  if (body.scenarioKey !== undefined && !isScenarioKey(body.scenarioKey)) {
    return c.json({ error: "Unknown scenario." }, 400);
  }

  const scenarioKey: ScenarioKey = isScenarioKey(body.scenarioKey)
    ? body.scenarioKey
    : DEFAULT_SCENARIO_KEY;
  const scenario = getScenarioByKey(scenarioKey);
  const livekitUrl = process.env.LIVEKIT_URL as string;
  const roomName = `${scenario.key}-${crypto.randomUUID()}`;
  const identity = user.id;
  const displayName = user.name || user.email || "Caller";
  rememberRoomOwner(roomName, user.id);
  const metadata = JSON.stringify({
    userId: user.id,
    scenarioKey: scenario.key,
    scenarioLabel: scenario.label,
  });

  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, {
    identity,
    name: displayName,
    metadata,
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
        metadata,
      }),
    ],
  });

  const response: TokenResponse = {
    token: await token.toJwt(),
    url: livekitUrl,
    roomName,
    scenarioKey: scenario.key,
    scenarioLabel: scenario.label,
  };

  return c.json(response);
});

Bun.serve({
  port: PORT,
  fetch: app.fetch,
});

console.log(`Token server listening on http://localhost:${PORT}`);
