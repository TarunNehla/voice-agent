import { eq } from "drizzle-orm";
import { Buffer } from "node:buffer";
import { join } from "node:path";
import { db } from "../db";
import { analysisJobs, analysisResults, sessions } from "../db/schema";
import { uploadToS3 } from "../lib/s3";
import { analyze } from "./analysis";
import { extract } from "./extraction";
import { improve } from "./improvement";
import { computeMetrics } from "./metrics";
import type { JobStatus, PipelineResult } from "./types";

export const PIPELINE_VERSION = "2.0.0";

type PipelineParams = {
  sessionId: string;
  jobId: string;
  sessionDir: string;
};

async function setJobStatus(
  jobId: string,
  status: JobStatus,
  currentStep: string | null,
  error: string | null = null,
) {
  await db
    .update(analysisJobs)
    .set({
      status,
      currentStep,
      error,
      startedAt: status === "extracting" ? new Date() : undefined,
      completedAt: status === "completed" || status === "failed" ? new Date() : undefined,
    })
    .where(eq(analysisJobs.id, jobId));
}

export async function runPipeline({ sessionId, jobId, sessionDir }: PipelineParams) {
  const audioPath = join(sessionDir, "audio.ogg");

  try {
    await setJobStatus(jobId, "extracting", "Uploading audio and extracting transcript");
    await db.update(sessions).set({ status: "analyzing" }).where(eq(sessions.id, sessionId));

    const audioFile = Bun.file(audioPath);
    if (!(await audioFile.exists())) {
      throw new Error(`No audio.ogg found for ${sessionId}`);
    }

    const audioS3Key = `sessions/${sessionId}/audio.ogg`;
    const audioBuffer = Buffer.from(await audioFile.arrayBuffer());
    await uploadToS3({ key: audioS3Key, body: audioBuffer, contentType: "audio/ogg" });
    await db.update(sessions).set({ audioS3Key }).where(eq(sessions.id, sessionId));

    const extraction = await extract(audioPath, sessionId);

    await setJobStatus(jobId, "computing_metrics", "Computing deterministic speaking metrics");
    const metrics = computeMetrics(extraction);

    await setJobStatus(jobId, "analyzing", "Finding actionable communication moments");
    const analysis = await analyze(extraction, metrics, sessionId);

    await setJobStatus(jobId, "improving", "Generating rewrites and improved audio");
    const improvement = await improve(analysis.actionable_items, sessionId);

    const result: PipelineResult = {
      session_id: sessionId,
      audio_file: "audio.ogg",
      audio_s3_key: audioS3Key,
      pipeline_version: PIPELINE_VERSION,
      ran_at: new Date().toISOString(),
      extraction,
      metrics,
      analysis,
      improvement,
    };

    await db
      .insert(analysisResults)
      .values({
        id: sessionId,
        sessionId,
        extraction,
        metrics,
        analysis,
        improvement,
        pipelineVersion: PIPELINE_VERSION,
      })
      .onConflictDoUpdate({
        target: analysisResults.sessionId,
        set: {
          extraction,
          metrics,
          analysis,
          improvement,
          pipelineVersion: PIPELINE_VERSION,
          createdAt: new Date(),
        },
      });

    await db
      .update(sessions)
      .set({
        status: "completed",
        audioDuration: extraction.audio_duration,
        audioS3Key,
      })
      .where(eq(sessions.id, sessionId));
    await setJobStatus(jobId, "completed", "Analysis complete");

    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed";
    await setJobStatus(jobId, "failed", "Analysis failed", message);
    await db.update(sessions).set({ status: "failed" }).where(eq(sessions.id, sessionId));
    throw error;
  }
}
