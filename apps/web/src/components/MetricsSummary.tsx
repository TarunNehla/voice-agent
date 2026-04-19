import type { ComputedMetrics } from "../lib/types";

type Props = {
  metrics: ComputedMetrics;
};

function formatSeconds(value: number) {
  return `${value.toFixed(1)}s`;
}

export function MetricsSummary({ metrics }: Props) {
  const tiles = [
    { label: "Speaking Time", value: formatSeconds(metrics.user_total_speaking_time) },
    { label: "Average WPM", value: metrics.user_avg_wpm.toFixed(1) },
    { label: "Filler Count", value: String(metrics.user_filler_count) },
    { label: "Fillers / Min", value: metrics.user_filler_rate_per_min.toFixed(1) },
  ];

  return (
    <section className="metrics-section" aria-labelledby="metrics-title">
      <div className="section-heading">
        <p className="eyebrow">Metrics</p>
        <h2 id="metrics-title">Speaking patterns</h2>
      </div>
      <div className="metrics-grid">
        {tiles.map((tile) => (
          <article key={tile.label} className="metric-tile">
            <span>{tile.label}</span>
            <strong>{tile.value}</strong>
          </article>
        ))}
      </div>
    </section>
  );
}
