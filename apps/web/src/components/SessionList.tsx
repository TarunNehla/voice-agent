import { useSessionList } from "../hooks/useSessionList";
import {
  formatAudioDuration,
  formatSessionDate,
  formatSessionStatus,
  formatSessionTitle,
  getSessionStatusColor,
} from "../lib/session-format";
import type { SessionSummary } from "../lib/types";

type Props = {
  onOpenSession: (sessionId: string) => void;
};

function SessionRow({ session, onOpen }: { session: SessionSummary; onOpen: (sessionId: string) => void }) {
  const duration = formatAudioDuration(session.audioDuration);

  return (
    <button
      type="button"
      className="history-row history-row-button"
      onClick={() => onOpen(session.id)}
    >
      <div className="h-dot" style={{ backgroundColor: getSessionStatusColor(session.status) }}></div>
      <div className="h-info">
        <div className="h-title">{formatSessionTitle(session)}</div>
        <div className="h-date">
          {formatSessionDate(session.createdAt)}
          {duration ? ` - ${duration}` : ""}
        </div>
      </div>
      <div className="h-badge">{formatSessionStatus(session.status)}</div>
      <span className="history-review">Review</span>
    </button>
  );
}

export function SessionList({ onOpenSession }: Props) {
  const { sessions, isLoading, error } = useSessionList();

  return (
    <div className="main-content sessions-content animate-appear">
      <h1 className="screen-title sessions-title">Review Queue</h1>
      
      {isLoading ? <p className="state-message">Loading sessions...</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
      
      {!isLoading && !error && sessions.length === 0 ? (
        <div className="empty-state">
          <h2>No sessions yet</h2>
          <p>Start a call, end it, and analysis will appear here when the job completes.</p>
        </div>
      ) : null}

      {!isLoading && !error && sessions.length > 0 ? (
        <div className="history-list">
          {sessions.map((session) => (
            <SessionRow key={session.id} session={session} onOpen={onOpenSession} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
