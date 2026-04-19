import { formatScenarioTitleFromRoomName } from "./scenarios";
import type { SessionSummary } from "./types";

export function formatSessionDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatSessionTitle(session: Pick<SessionSummary, "roomName">) {
  return formatScenarioTitleFromRoomName(session.roomName);
}

export function formatSessionStatus(status: string) {
  return status
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

export function getSessionStatusColor(status: string) {
  if (status === "completed") return "var(--color-text-success)";
  if (status === "pending" || status === "analyzing" || status === "recorded") {
    return "var(--color-text-warning)";
  }
  if (status === "failed") return "#dc2626";
  return "var(--color-text-secondary)";
}

export function formatAudioDuration(seconds: number | null) {
  if (!seconds || seconds <= 0) {
    return null;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}
