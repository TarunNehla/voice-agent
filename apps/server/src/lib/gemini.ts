import { GoogleGenAI } from "@google/genai";

let client: GoogleGenAI | null = null;

export const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

export function getGemini() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is required");
  }

  client ??= new GoogleGenAI({ apiKey });
  return client;
}

export function parseJsonResponse<T>(text: string | undefined, label: string): T {
  if (!text) {
    throw new Error(`${label} returned an empty response`);
  }

  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new Error(`${label} returned invalid JSON: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}
