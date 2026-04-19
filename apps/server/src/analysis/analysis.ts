import { GEMINI_MODEL, getGemini, parseJsonResponse } from "../lib/gemini";
import { loadPrompt } from "./prompts";
import { analysisResponseSchema } from "./schemas";
import type { AnalysisResult, ComputedMetrics, ExtractionResult } from "./types";

export async function analyze(
  extraction: ExtractionResult,
  metrics: ComputedMetrics,
  sessionId: string,
) {
  const context = {
    transcript: extraction.segments,
    audio_duration: extraction.audio_duration,
    metrics,
  };

  const prompt = await loadPrompt("analysis.md", {
    session_id: sessionId,
    transcript_and_metrics_json: JSON.stringify(context, null, 2),
  });

  const response = await getGemini().models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: analysisResponseSchema,
      temperature: 0.4,
    },
  });

  return parseJsonResponse<AnalysisResult>(response.text, "Gemini analysis");
}
