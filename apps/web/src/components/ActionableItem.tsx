import type { ActionableItem as ActionableItemType, Improvement } from "../lib/types";

type Props = {
  item: ActionableItemType;
  index: number;
  improvement?: Improvement;
  originalAudioUrl: string | null;
};

function formatTime(start: number) {
  const minutes = Math.floor(start / 60);
  const seconds = Math.floor(start % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function ActionableItem({ item, index, improvement }: Props) {
  return (
    <div className="moment-card">
      <div className="m-header">
        <div className="m-badge">Moment {index}</div>
        <div className="m-time">{formatTime(item.timestamp_start)}</div>
        <div className="m-dot">·</div>
        <div className="m-ctx">{item.problem}</div>
      </div>
      
      <div className="m-content-box">
        <div className="m-box-label">What you said</div>
        <div className="m-box-text">"{item.original_text}"</div>
      </div>

      {improvement && (
        <>
          <div className="m-arrow">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 2v10M4 9l4 4 4-4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          
          <div className="m-content-box better">
            <div className="m-box-label">A stronger version</div>
            <div className="m-box-text">"{improvement.improved_text}"</div>
          </div>
          
          <div className="m-reason">
            <div className="m-reason-dot"></div>
            <div className="m-reason-text">{item.action} — {improvement.explanation}</div>
          </div>
        </>
      )}
      {!improvement && (
         <div className="m-reason" style={{ marginTop: '0.5rem' }}>
            <div className="m-reason-text" style={{ color: "var(--color-text-tertiary)" }}>No improved rewrite available.</div>
         </div>
      )}
    </div>
  );
}
