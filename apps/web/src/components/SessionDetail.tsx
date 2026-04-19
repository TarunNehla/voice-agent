import { useMemo } from "react";
import { useSessionDetail } from "../hooks/useSessionDetail";
import { formatSessionDate } from "../lib/session-format";
import { formatScenarioTitleFromRoomName } from "../lib/scenarios";
import { ActionableItem } from "./ActionableItem";
import type { ComputedMetrics } from "../lib/types";

type Props = {
  sessionId: string;
  onBack: () => void;
};

function formatDuration(seconds: number | null | undefined) {
  if (!seconds || seconds <= 0) return "—";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function MetricTiles({ metrics, momentCount }: { metrics: ComputedMetrics; momentCount: number }) {
  const tiles = [
    { label: "Speaking time", value: formatDuration(metrics.user_total_speaking_time) },
    { label: "Words / min", value: metrics.user_avg_wpm.toFixed(0) },
    { label: "Fillers / min", value: metrics.user_filler_rate_per_min.toFixed(1) },
    { label: "Moments", value: String(momentCount) },
  ];

  return (
    <div className="report-metrics">
      {tiles.map((tile) => (
        <div key={tile.label} className="report-metric">
          <span className="report-metric-label">{tile.label}</span>
          <strong className="report-metric-value">{tile.value}</strong>
        </div>
      ))}
    </div>
  );
}

export function SessionDetail({ sessionId, onBack }: Props) {
  const { detail, isLoading, error } = useSessionDetail(sessionId);
  const improvementsByMoment = useMemo(() => {
    const map = new Map<string, NonNullable<typeof detail>["improvement"]["improvements"][number]>();
    detail?.improvement.improvements.forEach((item) => {
      map.set(item.critical_moment_id, item);
    });
    return map;
  }, [detail]);
  const sessionTitle = detail ? formatScenarioTitleFromRoomName(detail.room_name) : "Session";

  return (
    <div className="main-content report-content animate-appear">
      <div className="report-nav">
        <button className="btn-back" onClick={onBack}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Home
        </button>
        <div className="report-subtitle">
          {detail ? `${sessionTitle} · ${formatSessionDate(detail.created_at)}` : "Loading..."}
        </div>
        <div className="report-spacer"></div>
      </div>

      {isLoading ? <p className="state-message">Loading report...</p> : null}
      {error ? <p className="form-error">{error}</p> : null}

      {detail && (
        <>
          <div className="report-hero">
            <div className="report-hero-top">
              <h1 className="report-hero-title">{sessionTitle}</h1>
              <span className="report-hero-count">
                {detail.analysis.actionable_items.length} moments to work on
              </span>
            </div>
            <MetricTiles
              metrics={detail.metrics}
              momentCount={detail.analysis.actionable_items.length}
            />
          </div>

          {detail.analysis.summary && (
            <div className="pattern-card pattern-card-top">
              <div className="pattern-label">Your pattern</div>
              <div className="pattern-desc">{detail.analysis.summary}</div>
            </div>
          )}

          <div className="moment-list">
            {detail.analysis.actionable_items.map((item, index) => (
              <ActionableItem
                key={item.id}
                item={item}
                index={index + 1}
                improvement={improvementsByMoment.get(item.id)}
                originalAudioUrl={detail.audio_url}
              />
            ))}
          </div>

          <div className="report-action">
            <button className="btn-large" onClick={onBack}>Practice again</button>
          </div>
        </>
      )}
    </div>
  );
}
