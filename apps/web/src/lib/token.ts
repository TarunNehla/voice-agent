import type { ScenarioKey } from "./scenarios";

export type ConnectionDetails = {
  token: string;
  url: string;
  roomName: string;
  scenarioKey: ScenarioKey;
  scenarioLabel: string;
};

type ErrorResponse = {
  error?: string;
};

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? "http://localhost:8787";

export async function fetchConnectionDetails(scenarioKey: ScenarioKey): Promise<ConnectionDetails> {
  const response = await fetch(`${SERVER_URL}/token`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ scenarioKey }),
  });

  if (!response.ok) {
    let detail = response.statusText;

    try {
      const body = (await response.json()) as ErrorResponse;
      detail = body.error ?? detail;
    } catch {
      // Keep the HTTP status text if the server did not return JSON.
    }

    throw new Error(`Token request failed: ${detail}`);
  }

  return (await response.json()) as ConnectionDetails;
}
