import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useApp } from '../state';
import Chart from '../components/Chart';
import { faLong, faNum, faShort, relativeDay, todayKey } from '../lib/date';
import { formatValue, goalText, toNumber } from '../lib/format';
import { buildDayMap, periodScore } from '../lib/stats';
import type { Entry } from '../types';

interface HistoryProps {
  focusAreaId: string | null;
}

const RANGES = [7, 14, 30];

export default function History({ focusAreaId }: HistoryProps) {
  const app = useApp();
  const [selectedId, setSelectedId] = useState<string>(focusAreaId ?? app.areas[0]?.id ?? '');
  const [days, setDays] = useState(14);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ value: '', date: '', note: '' });
  const [error, setError] = useState('');

  // اگر از صفحه خانه روی یک زمینه کلیک شده باشد
  useEffect(() => {
    if (focusAreaId) {
      setSelectedId(focusAreaId);
      setEditingId(null);
      setDeletingId(null);
    }
  }, [focusAreaId]);

  const area = app.areas.find((a) => a.id === selectedId) ?? app.areas[0];

  useEffect(() => {
    if (area && area.id !== selectedId) setSelectedId(area.id);
  }, [area, selectedId]);

  const areaEntries = useMemo(() => {
    if (!area) return [];
    return app.entries
      .filter((e) => e.areaId === area.id)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [app.entries, area]);

  const dayMap = useMemo(() => buildDayMap(app.entries), [app.entries]);
  const today = todayKey();

  if (!area) {
    return (
      <div className="page">
        <div className="card empty">
          <p>هنوز زمینه‌ای نداری.</p>
          <p className="muted small">اول از بخش «زمینه‌ها» یک زمینه بساز تا تاریخچه‌اش اینجا بیاید.</p>
        </div>
      </div>
    );
  }

  const monthAvg = periodScore([area], dayMap, today, 30);
  const bestValue = areaEntries.reduce((m, e) => Math.max(m, e.value), 0);
  const doneDays = areaEntries.filter((e) => e.value >= 1).length;

  const startEdit = (entry: Entry) => {
    setDeletingId(null);
    setEditingId(entry.id);
    setDraft({ value: String(entry.value), date: entry.date, note: entry.note ?? '' });
    setError('');
  };

  const saveEdit = (entry: Entry) => {
    let value: number;
    if (area.type === 'toggle') {
      value = 1;
    } else {
      value = toNumber(draft.value);
      if (!Number.isFinite(value) || value <= 0) {
        setError('یک مقدار بیشتر از صفر وارد کن.');
        return;
      }
      if (area.type === 'score' && value > area.target) {
        setError(`امتیاز باید بین ۱ تا ${faNum(area.target)} باشد.`);
        return;
      }
    }
    if (!draft.date) {
      setError('تاریخ را انتخاب کن.');
      return;
    }
    app.updateEntry(entry.id, { date: draft.date, value, note: draft.note });
    app.notify('ثبت ویرایش شد ✓');
    setEditingId(null);
    setError('');
  };

  const renderEditor = (entry: Entry) => (
    <div className="entry-edit">
      <div className="two-col">
        {area.type !== 'toggle' && (
          <div className="field">
            <label htmlFor={`edit-value-${entry.id}`}>مقدار{area.type === 'count' ? ` (${area.unit})` : ''}</label>
            <input
              id={`edit-value-${entry.id}`}
              className="input"
              inputMode="decimal"
              autoComplete="off"
              value={draft.value}
              onChange={(e) => setDraft((d) => ({ ...d, value: e.target.value }))}
            />
          </div>
        )}
        <div className="field">
          <label htmlFor={`edit-date-${entry.id}`}>تاریخ</label>
          <input
            id={`edit-date-${entry.id}`}
            type="date"
            className="input"
            value={draft.date}
            onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value || today }))}
          />
        </div>
      </div>
      {area.type === 'toggle' && <p className="hint">این زمینه فقط «انجام شد» یا «نشده» دارد.</p>}
      <div className="field">
        <label htmlFor={`edit-note-${entry.id}`}>یادداشت (اختیاری)</label>
        <input
          id={`edit-note-${entry.id}`}
          className="input"
          type="text"
          maxLength={120}
          value={draft.note}
          onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
        />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="button" className="btn btn-sm btn-primary" onClick={() => saveEdit(entry)}>
          ذخیره
        </button>
        <button type="button" className="btn btn-sm" onClick={() => setEditingId(null)}>
          لغو
        </button>
      </div>
    </div>
  );

  return (
    <div className="page">
      <section aria-label="انتخاب زمینه">
        <div className="section-head">
          <div>
            <h2>تاریخچه</h2>
            <p className="muted small">زمینه‌ای را انتخاب کن تا ثبت‌ها و نمودارش را ببینی.</p>
          </div>
        </div>
        <div className="chips chips-scroll">
          {app.areas.map((a) => (
            <button
              key={a.id}
              type="button"
              className={a.id === area.id ? 'chip active' : 'chip'}
              style={{ '--c': a.color } as CSSProperties}
              onClick={() => {
                setSelectedId(a.id);
                setEditingId(null);
                setDeletingId(null);
                setError('');
              }}
            >
              <span aria-hidden="true">{a.icon}</span>
              {a.name}
            </button>
          ))}
        </div>
      </section>

      <section className="card area-summary" aria-label="خلاصه زمینه">
        <div className="area-summary-top">
          <span
            className="area-icon lg"
            style={{ background: `${area.color}22`, color: area.color }}
            aria-hidden="true"
          >
            {area.icon}
          </span>
          <div>
            <h3>{area.name}</h3>
            <p className="muted small">{goalText(area)}</p>
          </div>
        </div>
        <div className="summary-stats">
          <div className="mini-stat">
            <span className="mini-stat-value">{faNum(Math.round(monthAvg * 100))}٪</span>
            <span className="mini-stat-label">میانگین ۳۰ روز</span>
          </div>
          {area.type === 'toggle' ? (
            <div className="mini-stat">
              <span className="mini-stat-value">{faNum(doneDays)}</span>
              <span className="mini-stat-label">روز انجام‌شده</span>
            </div>
          ) : (
            <div className="mini-stat">
              <span className="mini-stat-value">{bestValue > 0 ? formatValue(area, bestValue) : '—'}</span>
              <span className="mini-stat-label">بهترین ثبت</span>
            </div>
          )}
          <div className="mini-stat">
            <span className="mini-stat-value">{faNum(areaEntries.length)}</span>
            <span className="mini-stat-label">ثبت</span>
          </div>
        </div>
      </section>

      <section className="card chart-card" aria-label="نمودار روند">
        <div className="chart-head">
          <h3>روند {faNum(days)} روز گذشته</h3>
          <div className="segmented small" role="group" aria-label="بازه نمودار">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                className={days === r ? 'seg active' : 'seg'}
                onClick={() => setDays(r)}
              >
                {faNum(r)} روز
              </button>
            ))}
          </div>
        </div>
        <Chart area={area} entries={app.entries} days={days} />
        <div className="chart-legend">
          {area.type === 'toggle' ? (
            <>
              <span className="legend-dot" style={{ background: area.color }} />
              <span>نقطه پررنگ یعنی آن روز انجام شد</span>
            </>
          ) : (
            <>
              <span className="legend-line" style={{ background: area.color }} />
              <span>خط‌چین: هدف روزانه ({faNum(area.target, 1)} {area.unit})</span>
            </>
          )}
        </div>
      </section>

      <section aria-label="ثبت‌های گذشته">
        <div className="section-head">
          <h3>ثبت‌های گذشته</h3>
        </div>
        {areaEntries.length === 0 ? (
          <div className="card empty">
            <p>هنوز ثبتی برای «{area.name}» نداری.</p>
            <p className="muted small">از بخش «ثبت» اولین مورد را اضافه کن.</p>
          </div>
        ) : (
          <ul className="card entry-list">
            {areaEntries.map((entry) => (
              <li key={entry.id} className="entry">
                <div className="entry-main">
                  <div className="entry-top">
                    <span className="entry-date">{relativeDay(entry.date)}</span>
                    <span className="muted small">{faLong(entry.date)}</span>
                  </div>
                  <div className="entry-value">{formatValue(area, entry.value)}</div>
                  {entry.note && <p className="entry-note">{entry.note}</p>}
                </div>

                {editingId !== entry.id && deletingId !== entry.id && (
                  <div className="entry-actions">
                    <button type="button" className="btn btn-xs" onClick={() => startEdit(entry)}>
                      ویرایش
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-danger-ghost"
                      onClick={() => {
                        setDeletingId(entry.id);
                        setEditingId(null);
                        setError('');
                      }}
                    >
                      حذف
                    </button>
                  </div>
                )}

                {deletingId === entry.id && (
                  <div className="inline-confirm">
                    <span>این ثبت حذف شود؟</span>
                    <button
                      type="button"
                      className="btn btn-xs btn-danger-solid"
                      onClick={() => {
                        app.removeEntry(entry.id);
                        setDeletingId(null);
                        app.notify('ثبت حذف شد');
                      }}
                    >
                      حذف
                    </button>
                    <button type="button" className="btn btn-xs" onClick={() => setDeletingId(null)}>
                      لغو
                    </button>
                  </div>
                )}

                {editingId === entry.id && renderEditor(entry)}
              </li>
            ))}
          </ul>
        )}
        <p className="hint center">{faShort(today)} · جمعاً {faNum(areaEntries.length)} ثبت</p>
      </section>
    </div>
  );
}
