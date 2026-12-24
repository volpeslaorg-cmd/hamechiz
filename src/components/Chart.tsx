import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Area, Entry } from '../types';
import { addDays, faDayNum, faNum, faShort, todayKey } from '../lib/date';
import { formatValue } from '../lib/format';

interface ChartProps {
  area: Area;
  entries: Entry[];
  days: number;
}

const CHART_HEIGHT = 220;
const PAD = { top: 20, right: 46, bottom: 30, left: 10 };

function barPath(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

/** نمودار ساده ستونی (یا نقطه‌ای برای «انجام شد یا نه») برای یک زمینه. */
export default function Chart({ area, entries, days }: ChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const rawId = useId();
  const gradId = `chart-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const today = todayKey();

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setBoxWidth(Math.round(el.clientWidth));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const data = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const e of entries) {
      if (e.areaId === area.id) byDate.set(e.date, e.value);
    }
    const out: { key: string; value: number | null }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const key = addDays(today, -i);
      out.push({ key, value: byDate.has(key) ? (byDate.get(key) as number) : null });
    }
    return out;
  }, [area.id, entries, days, today]);

  const W = Math.max(boxWidth, 260);
  const H = CHART_HEIGHT;
  const isToggle = area.type === 'toggle';
  const maxVal = Math.max(area.target, ...data.map((d) => d.value ?? 0), 0.0001);
  const top = maxVal * 1.12;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const baseY = PAD.top + plotH;
  const slot = plotW / days;
  const barW = Math.min(Math.max(slot * 0.56, 4), 26);
  const yOf = (v: number) => baseY - (v / top) * plotH;
  const targetY = yOf(area.target);
  const labelEvery = days <= 7 ? 1 : days <= 14 ? 2 : 5;

  return (
    <div ref={wrapRef} className="chart-wrap">
      {boxWidth > 0 && (
        <svg
          className="chart"
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`نمودار ${area.name} در ${faNum(days)} روز گذشته`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={area.color} stopOpacity="0.95" />
              <stop offset="100%" stopColor={area.color} stopOpacity="0.25" />
            </linearGradient>
          </defs>

          {[0.5, 1].map((f) => (
            <line
              key={f}
              x1={PAD.left}
              x2={W - PAD.right}
              y1={yOf(maxVal * f)}
              y2={yOf(maxVal * f)}
              className="chart-grid"
            />
          ))}
          <line x1={PAD.left} x2={W - PAD.right} y1={baseY} y2={baseY} className="chart-axis" />

          {!isToggle && (
            <>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={targetY}
                y2={targetY}
                className="chart-target"
                stroke={area.color}
              />
              <text x={W - PAD.right + 6} y={targetY + 4} className="chart-label chart-label-target">
                هدف
              </text>
              <text x={W - PAD.right + 6} y={PAD.top + 4} className="chart-label">
                {faNum(Math.round(maxVal * 10) / 10, 1)}
              </text>
            </>
          )}

          {data.map((d, i) => {
            const cx = PAD.left + slot * i + slot / 2;
            const showLabel = (data.length - 1 - i) % labelEvery === 0;
            const dateLabel = showLabel ? (
              <text x={cx} y={H - 8} textAnchor="middle" className="chart-label">
                {faDayNum(d.key)}
              </text>
            ) : null;

            if (isToggle) {
              const done = (d.value ?? 0) >= 1;
              return (
                <g key={d.key}>
                  {done ? (
                    <circle cx={cx} cy={yOf(1)} r={Math.min(7, slot * 0.34)} fill={area.color}>
                      <title>{`${faShort(d.key)}: انجام شد`}</title>
                    </circle>
                  ) : (
                    <circle
                      cx={cx}
                      cy={baseY}
                      r={Math.min(3.5, slot * 0.18)}
                      fill="none"
                      stroke="rgba(150,180,230,0.35)"
                      strokeWidth={1.5}
                    />
                  )}
                  {dateLabel}
                </g>
              );
            }

            if (d.value === null) {
              return <g key={d.key}>{dateLabel}</g>;
            }

            const y = yOf(d.value);
            const h = Math.max(baseY - y, 2);
            return (
              <g key={d.key}>
                <path
                  d={barPath(cx - barW / 2, baseY - h, barW, h, Math.min(6, barW / 2))}
                  fill={`url(#${gradId})`}
                >
                  <title>{`${faShort(d.key)}: ${formatValue(area, d.value)}`}</title>
                </path>
                {dateLabel}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
