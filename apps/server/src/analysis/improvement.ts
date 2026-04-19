import { Buffer } from "node:buffer";
import { CARTESIA_TTS_MODEL, CARTESIA_VOICE_ID, getCartesia } from "../lib/cartesia";
import { GEMINI_MODEL, getGemini, parseJsonResponse } from "../lib/gemini";
import { uploadToS3 } from "../lib/s3";
import { loadPrompt } from "./prompts";
import { rewriteResponseSchema } from "./schemas";
import type { CriticalMoment, Improvement, ImprovementResult } from "./types";

type RewriteItem = Omit<Improvement, "audio_filename" | "audio_s3_key" | "audio_url">;

type RewriteResponse = {
  rewrites: RewriteItem[];
};

export async function rewriteMoments(moments: CriticalMoment[], sessionId: string) {
  const momentsJson = moments
    .filter((moment) => moment.original_text.trim().replace(/[.,!?]/g, "").length > 0)
    .map((moment) => ({
      id: moment.id,
      timestamp_start: moment.timestamp_start,
      timestamp_end: moment.timestamp_end,
      original_text: moment.original_text,
      layer: moment.layer,
      problem: moment.problem,
      action: moment.action,
    }));

  if (momentsJson.length === 0) {
    return [];
  }

  const prompt = await loadPrompt("improvement.md", {
    session_id: sessionId,
    critical_moments_json: JSON.stringify(momentsJson, null, 2),
  });

  const response = await getGemini().models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: rewriteResponseSchema,
      temperature: 0.5,
    },
  });

  return parseJsonResponse<RewriteResponse>(response.text, "Gemini improvement").rewrites;
}

export async function synthesizeImprovements(rewrites: RewriteItem[], sessionId: string) {
  const improvements: Improvement[] = [];
  const cartesia = getCartesia();

  for (const rewrite of rewrites) {
    const cleanText = rewrite.improved_text.trim().replace(/[.,!?]/g, "");
    if (cleanText.length < 2) {
      continue;
    }

    const filename = `improvement_${rewrite.critical_moment_id}.wav`;
    const s3Key = `sessions/${sessionId}/${filename}`;
    const response = await cartesia.tts.generate({
      model_id: CARTESIA_TTS_MODEL,
      transcript: rewrite.improved_text,
      voice: { mode: "id", id: CARTESIA_VOICE_ID },
      language: "en",
      output_format: {
        container: "wav",
        encoding: "pcm_s16le",
        sample_rate: 44100,
      },
    });

    const audio = Buffer.from(await response.arrayBuffer());
    await uploadToS3({ key: s3Key, body: audio, contentType: "audio/wav" });

    improvements.push({
      ...rewrite,
      audio_filename: filename,
      audio_s3_key: s3Key,
    });
  }

  return improvements;
}

export async function improve(moments: CriticalMoment[], sessionId: string): Promise<ImprovementResult> {
  const rewrites = await rewriteMoments(moments, sessionId);
  const improvements = await synthesizeImprovements(rewrites, sessionId);
  return { session_id: sessionId, improvements };
}
