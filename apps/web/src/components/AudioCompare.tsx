type Props = {
  originalUrl: string | null;
  improvedUrl: string;
  start: number;
  end: number;
};

export function AudioCompare({ originalUrl, improvedUrl, start, end }: Props) {
  const originalSegmentUrl = originalUrl ? `${originalUrl}#t=${start.toFixed(1)},${end.toFixed(1)}` : null;

  return (
    <div className="audio-compare" aria-label="Original and improved audio">
      <div className="audio-panel">
        <span>Original</span>
        {originalSegmentUrl ? (
          <audio controls preload="none" src={originalSegmentUrl}>
            Audio playback is not supported in this browser.
          </audio>
        ) : (
          <p className="muted">Original audio is not available.</p>
        )}
      </div>
      <div className="audio-panel">
        <span>Improved</span>
        <audio controls preload="none" src={improvedUrl}>
          Audio playback is not supported in this browser.
        </audio>
      </div>
    </div>
  );
}
