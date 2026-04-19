import { useState } from "react";
import type { ActionableItem as ActionableItemType, Improvement } from "../lib/types";

type Props = {
  item: ActionableItemType;
  index: number;
  improvement?: Improvement;
  originalAudioUrl: string | null;
};

const LAYER_LABEL: Record<ActionableItemType["layer"], string> = {
  clarity: "Clarity",
  signal_to_noise: "Signal / noise",
  delivery: "Delivery",
};

function formatTime(start: number) {
  const minutes = Math.floor(start / 60);
  const seconds = Math.floor(start % 60);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function ActionableItem({ item, index, improvement, originalAudioUrl }: Props) {
  const [showWhy, setShowWhy] = useState(false);
  const originalClipUrl = originalAudioUrl
    ? `${originalAudioUrl}#t=${item.timestamp_start.toFixed(1)},${item.timestamp_end.toFixed(1)}`
    : null;

  return (
    <div className="moment-card">
      <div className="m-header">
        <div className="m-badge">Moment {index}</div>
        <div className="m-time">{formatTime(item.timestamp_start)}</div>
        <span className={`m-layer m-layer-${item.layer}`}>{LAYER_LABEL[item.layer]}</span>
      </div>

      <div className="m-audio-grid">
        <div className="m-audio-col">
          <div className="m-audio-label">You said</div>
          {originalClipUrl ? (
            <audio controls preload="none" src={originalClipUrl} className="m-audio-player">
              Audio playback is not supported.
            </audio>
          ) : (
            <p className="m-audio-missing">Original clip unavailable</p>
          )}
          <p className="m-audio-quote">"{item.original_text}"</p>
        </div>

        {improvement ? (
          <div className="m-audio-col better">
            <div className="m-audio-label">Try this</div>
            <audio controls preload="none" src={improvement.audio_url} className="m-audio-player">
              Audio playback is not supported.
            </audio>
            <p className="m-audio-quote">"{improvement.improved_text}"</p>
          </div>
        ) : (
          <div className="m-audio-col better">
            <div className="m-audio-label">Try this</div>
            <p className="m-audio-missing">No rewrite available.</p>
          </div>
        )}
      </div>

      <div className="m-tip">
        <div className="m-tip-dot"></div>
        <div className="m-tip-text">{item.action}</div>
      </div>

      {improvement?.explanation && (
        <>
          <button
            type="button"
            className="m-why-toggle"
            onClick={() => setShowWhy((v) => !v)}
            aria-expanded={showWhy}
          >
            {showWhy ? "Hide why" : "Why?"}
          </button>
          {showWhy && <div className="m-why-text">{improvement.explanation}</div>}
        </>
      )}
    </div>
  );
}
