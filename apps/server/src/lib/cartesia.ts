import Cartesia from "@cartesia/cartesia-js";

let client: Cartesia | null = null;

export const CARTESIA_TTS_MODEL = process.env.CARTESIA_TTS_MODEL ?? "sonic-3";
export const CARTESIA_VOICE_ID =
  process.env.CARTESIA_VOICE_ID ?? "f786b574-daa5-4673-aa0c-cbe3e8534c02";

export function getCartesia() {
  const apiKey = process.env.CARTESIA_API_KEY;
  if (!apiKey) {
    throw new Error("CARTESIA_API_KEY is required");
  }

  client ??= new Cartesia({ apiKey });
  return client;
}
