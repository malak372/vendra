import { useId, useMemo, useState } from "react";
import { fmtMoney, fmtMoneyShort } from "../../api/merchant";

const W = 720, H = 220, P = { l: 52, r: 12, t: 14, b: 28 };

// Daily revenue for the last 30 days of activity — a light SVG bar chart (no chart library).
export default function SalesChart({ daily }) {
  const titleId = useId();
  const [hover, setHover] = useState(null);
  const { max, bars, ticks } = useMemo(() => {
    const values = daily.map((d) => Number(d.revenue));
    const top = Math.max(1, ...values);
    const step = niceStep(top / 4);
    const maxV = Math.ceil(top / step) * step;
    const innerW = W - P.l - P.r, innerH = H - P.t - P.b;
    const bw = innerW / Math.max(1, daily.length);
    return {
      max: maxV,
      ticks: Array.from({ length: 5 }, (_, i) => (maxV / 4) * i),
      bars: daily.map((d, i) => {
        const h = (Number(d.revenue) / maxV) * innerH;
        return { ...d, x: P.l + i * bw + bw * 0.16, w: bw * 0.68, y: P.t + innerH - h, h };
      })
    };
  }, [daily]);

  const innerH = H - P.t - P.b;
  const active = hover != null ? bars[hover] : null;

  return (
    <figure className="vm-chart" aria-labelledby={titleId}>
      <figcaption id={titleId} className="va-admin-sr-only">Daily revenue for the last {daily.length} days</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-hidden="true" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => {
          const y = P.t + innerH - (t / max) * innerH;
          return (
            <g key={t}>
              <line x1={P.l} x2={W - P.r} y1={y} y2={y} className="vm-chart-grid" />
              <text x={P.l - 8} y={y + 4} textAnchor="end" className="vm-chart-label">{fmtMoneyShort(t)}</text>
            </g>
          );
        })}
        {bars.map((b, i) => (
          <g key={b.day} onMouseEnter={() => setHover(i)}>
            <rect x={b.x - b.w * 0.25} y={P.t} width={b.w * 1.5} height={innerH} fill="transparent" />
            <rect x={b.x} y={b.h > 0 ? b.y : P.t + innerH - 2} width={b.w} height={Math.max(b.h, 2)} rx={Math.min(4, b.w / 2)}
              className={`vm-chart-bar${hover === i ? " is-active" : ""}${b.h === 0 ? " is-empty" : ""}`} />
            {(i % 5 === 0 || i === bars.length - 1) && (
              <text x={b.x + b.w / 2} y={H - 8} textAnchor="middle" className="vm-chart-label">
                {new Date(`${b.day}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className="vm-chart-readout" aria-live="polite">
        {active ? (
          <>
            <strong>{fmtMoney(active.revenue)}</strong>
            <span>{active.orders} order{active.orders === 1 ? "" : "s"} · {new Date(`${active.day}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span>
          </>
        ) : (
          <span>Hover a bar to see that day</span>
        )}
      </div>
    </figure>
  );
}

function niceStep(raw) {
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}
