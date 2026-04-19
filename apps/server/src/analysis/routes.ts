import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { join, resolve } from "node:path";
import { db } from "../db";
import { analysisJobs, analysisResults, sessions } from "../db/schema";
import type { AuthVariables } from "../lib/auth-middleware";
import { getAuthState, requireAuth } from "../lib/auth-middleware";
import { forgetRoomOwner, getRoomOwner } from "../lib/room-owners";
import { getPresignedUrl } from "../lib/s3";
import { runPipeline } from "./pipeline";
import type { ImprovementResult } from "./types";

const ROOT_DIR = resolve(import.meta.dir, "../../../..");
const RECORDINGS_DIR = join(ROOT_DIR, "recordings");

const analysisApp = new Hono<{ Variables: AuthVariables }>();

function parseRoomName(sessionId: string) {
  const timestampMatch = /^\d{8}_\d{6}_(.+)$/.exec(sessionId);
  if (timestampMatch?.[1]) {
    return timestampMatch[1];
  }

  const marker = "_room-";
  const markerIndex = sessionId.indexOf(marker);
  return markerIndex >= 0 ? sessionId.slice(markerIndex + 1) : sessionId;
}

async function resolveRunUserId(headers: Headers, sessionId: string) {
  const authState = await getAuthState(headers);
  if (authState) {
    return authState.user.id;
  }

  return getRoomOwner(parseRoomName(sessionId));
}

analysisApp.post("/:sessionId/run", async (c) => {
  const sessionId = c.req.param("sessionId");
  const userId = await resolveRunUserId(c.req.raw.headers, sessionId);

  if (!userId) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const sessionDir = join(RECORDINGS_DIR, sessionId);
  const audioFile = Bun.file(join(sessionDir, "audio.ogg"));

  if (!(await audioFile.exists())) {
    return c.json({ error: "No audio.ogg found for this session" }, 404);
  }

  const existing = await db
    .select({ id: analysisResults.id })
    .from(analysisResults)
    .where(eq(analysisResults.sessionId, sessionId))
    .limit(1);

  if (existing.length > 0) {
    return c.json({ error: "Session already analyzed", results_exist: true }, 409);
  }

  const roomName = parseRoomName(sessionId);
  await db
    .insert(sessions)
    .values({
      id: sessionId,
      userId,
      roomName,
      status: "recorded",
    })
    .onConflictDoUpdate({
      target: sessions.id,
      set: {
        userId,
        roomName,
      },
    });

  const jobId = crypto.randomUUID();
  await db.insert(analysisJobs).values({
    id: jobId,
    sessionId,
    status: "pending",
    currentStep: "Queued",
  });

  void runPipeline({ sessionId, jobId, sessionDir }).catch((error) => {
    console.error(`Analysis job ${jobId} failed`, error);
  });
  forgetRoomOwner(roomName);

  return c.json({ jobId, status: "pending" });
});

analysisApp.use("*", requireAuth);

analysisApp.get("/sessions", async (c) => {
  const user = c.get("user");
  const rows = await db
    .select()
    .from(sessions)
    .where(eq(sessions.userId, user.id))
    .orderBy(desc(sessions.createdAt));

  return c.json({
    sessions: rows.map((session) => ({
      id: session.id,
      roomName: session.roomName,
      createdAt: session.createdAt.toISOString(),
      status: session.status,
      audioDuration: session.audioDuration,
    })),
  });
});

analysisApp.get("/:sessionId/status", async (c) => {
  const user = c.get("user");
  const sessionId = c.req.param("sessionId");
  const rows = await db
    .select({
      id: analysisJobs.id,
      status: analysisJobs.status,
      currentStep: analysisJobs.currentStep,
      error: analysisJobs.error,
    })
    .from(analysisJobs)
    .innerJoin(sessions, eq(analysisJobs.sessionId, sessions.id))
    .where(and(eq(analysisJobs.sessionId, sessionId), eq(sessions.userId, user.id)))
    .orderBy(desc(analysisJobs.createdAt))
    .limit(1);

  const job = rows[0];
  if (!job) {
    return c.json({ error: "Analysis job not found" }, 404);
  }

  return c.json({
    jobId: job.id,
    status: job.status,
    currentStep: job.currentStep,
    error: job.error,
  });
});

analysisApp.get("/:sessionId", async (c) => {
  const user = c.get("user");
  const sessionId = c.req.param("sessionId");
  const rows = await db
    .select({
      session: sessions,
      result: analysisResults,
    })
    .from(analysisResults)
    .innerJoin(sessions, eq(analysisResults.sessionId, sessions.id))
    .where(and(eq(analysisResults.sessionId, sessionId), eq(sessions.userId, user.id)))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return c.json({ error: "Analysis not found for this session" }, 404);
  }

  const audioUrl = row.session.audioS3Key ? await getPresignedUrl(row.session.audioS3Key) : null;
  const improvement = row.result.improvement as ImprovementResult;
  const improvements = await Promise.all(
    improvement.improvements.map(async (item) => {
      const key = item.audio_s3_key ?? `sessions/${sessionId}/${item.audio_filename}`;
      return {
        ...item,
        audio_url: await getPresignedUrl(key),
      };
    }),
  );

  return c.json({
    session_id: row.session.id,
    room_name: row.session.roomName,
    audio_url: audioUrl,
    pipeline_version: row.result.pipelineVersion,
    created_at: row.result.createdAt.toISOString(),
    extraction: row.result.extraction,
    metrics: row.result.metrics,
    analysis: row.result.analysis,
    improvement: {
      ...improvement,
      improvements,
    },
  });
});

export { analysisApp };
