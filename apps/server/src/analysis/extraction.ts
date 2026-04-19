import { GEMINI_MODEL, getGemini, parseJsonResponse } from "../lib/gemini";
import type { ExtractionResult } from "./types";
import { loadPrompt } from "./prompts";
import { extractionResponseSchema } from "./schemas";

export async function extract(audioPath: string, sessionId: string) {
  const gemini = getGemini();
  const uploaded = await gemini.files.upload({
    file: audioPath,
    config: {
      mimeType: "audio/ogg",
      displayName: `${sessionId}.ogg`,
    },
  });

  if (!uploaded.uri) {
    throw new Error("Gemini file upload did not return a file URI");
  }

  const prompt = await loadPrompt("extraction.md", { session_id: sessionId });
  const response = await gemini.models.generateContent({
    model: GEMINI_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            fileData: {
              fileUri: uploaded.uri,
              mimeType: uploaded.mimeType ?? "audio/ogg",
            },
          },
          { text: prompt },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: extractionResponseSchema,
      temperature: 0.1,
    },
  });

  return parseJsonResponse<ExtractionResult>(response.text, "Gemini extraction");
}
