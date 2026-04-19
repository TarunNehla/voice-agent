import { SERVER_URL } from "./auth-client";
import type { JobStatusResponse, SessionDetailResponse, SessionSummary } from "./types";

type ErrorResponse = {
  error?: string;
};

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${SERVER_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let detail = response.statusText;

    try {
      const body = (await response.json()) as ErrorResponse;
      detail = body.error ?? detail;
    } catch {
      // Keep status text when the server does not return JSON.
    }

    throw new Error(detail);
  }

  return (await response.json()) as T;
}

export async function fetchSessions() {
  return fetchJson<{ sessions: SessionSummary[] }>("/analysis/sessions");
}

export async function fetchSessionDetail(sessionId: string) {
  return fetchJson<SessionDetailResponse>(`/analysis/${encodeURIComponent(sessionId)}`);
}

export async function pollJobStatus(sessionId: string) {
  return fetchJson<JobStatusResponse>(`/analysis/${encodeURIComponent(sessionId)}/status`);
}
