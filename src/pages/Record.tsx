import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { useApp } from '../state';
import { addDays, faLong, faNum, todayKey } from '../lib/date';
import { formatValue, goalText, toNumber } from '../lib/format';
import type { Tab } from '../components/Nav';

interface RecordProps {
  onNavigate: (tab: Tab) => void;
}

export default function RecordPage({ onNavigate }: RecordProps) {
  const app = useApp();
  const [mode, setMode] = useState<'single' | 'daily'>('single');

  return (
    <div className="page">
      <div className="segmented" role="tablist" aria-label="نوع ثبت">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'single'}
          className={mode === 'single' ? 'seg active' : 'seg'}
          onClick={() => setMode('single')}
        >
          یک ثبت
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'daily'}
          className={mode === 'daily' ? 'seg active' : 'seg'}
          onClick={() => setMode('daily')}
        >
          ثبت روزانه همه
        </button>
      </div>

      {app.areas.length === 0 ? (
        <div className="card empty">
          <p>برای ثبت کردن، اول یک زمینه بساز.</p>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('areas')}>
            رفتن به زمینه‌ها
          </button>
        </div>
      ) : mode === 'single' ? (
        <SingleForm />
      ) : (
        <DailyForm />
      )}
    </div>
  );
}

function DatePicker({ date, onChange }: { date: string; onChange: (key: string) => void }) {
  const today = todayKey();
  const yesterday = addDays(today, -1);
  return (
    <div className="field">
      <label htmlFor="entry-date">تاریخ</label>
      <div className="date-row">
        <input
          id="entry-date"
          type="date"
          className="input"
          value={date}
          onChange={(e) => onChange(e.target.value || today)}
        />
        <button
          type="button"
          className={date === today ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
          onClick={() => onChange(today)}
        >
          امروز
        </button>
        <button
          type="button"
          className={date === yesterday ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
          onClick={() => onChange(yesterday)}
        >
          دیروز
        </button>
      </div>
      <p className="hint">{faLong(date)}</p>
    </div>
  );
}

/* ---------- ثبت یک مورد ---------- */

function SingleForm() {
  const app = useApp();
  const areas = app.areas;
  const [areaId, setAreaId] = useState(areas[0]?.id ?? '');
  const [date, setDate] = useState(todayKey());
  const [amount, setAmount] = useState('');
  const [score, setScore] = useState(8);
  const [done, setDone] = useState(false);
  const [note, setNote] = useState('');

  const selected = areas.find((a) => a.id === areaId) ?? areas[0];
  const selectedId = selected?.id ?? '';
  const selectedTarget = selected?.target ?? 1;

  // وقتی زمینه عوض می‌شود، مقدارها از نو تنظیم می‌شوند
  useEffect(() => {
    setAmount('');
    setNote('');
    setDone(false);
    const area = areas.find((a) => a.id === selectedId);
    if (area) setScore(area.type === 'score' ? Math.max(1, Math.round(area.target * 0.8)) : 1);
  }, [selectedId]);

  if (!selected) return null;

  const existing = app.entries.find((e) => e.areaId === selected.id && e.date === date);
  const scorePct = selectedTarget > 1 ? ((score - 1) / (selectedTarget - 1)) * 100 : 100;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    let value: number;
    if (selected.type === 'toggle') {
      if (!done) {
        app.notify('اول «انجام دادم» را بزن.');
        return;
      }
      value = 1;
    } else if (selected.type === 'score') {
      if (!Number.isFinite(score) || score < 1 || score > selectedTarget) {
        app.notify(`امتیاز باید بین ۱ تا ${faNum(selectedTarget)} باشد.`);
        return;
      }
      value = score;
    } else {
      value = toNumber(amount);
      if (!Number.isFinite(value) || value <= 0) {
        app.notify('یک مقدار بیشتر از صفر وارد کن.');
        return;
      }
    }
    app.recordEntry({ areaId: selected.id, date, value, note });
    app.notify('ثبت شد ✓');
    setAmount('');
    setNote('');
    setDone(false);
  };

  return (
    <form className="card form-card" onSubmit={submit}>
      <div className="field">
        <label>زمینه</label>
        <div className="chips">
          {areas.map((a) => (
            <button
              key={a.id}
              type="button"
              className={a.id === selected.id ? 'chip active' : 'chip'}
              style={{ '--c': a.color } as CSSProperties}
              onClick={() => setAreaId(a.id)}
            >
              <span aria-hidden="true">{a.icon}</span>
              {a.name}
            </button>
          ))}
        </div>
      </div>

      {selected.type === 'toggle' && (
        <div className="field">
          <label>امروز انجامش دادی؟</label>
          <button
            type="button"
            className={done ? 'toggle-big on' : 'toggle-big'}
            aria-pressed={done}
            onClick={() => setDone((v) => !v)}
          >
            <span className="toggle-mark" aria-hidden="true">
              {done ? '✓' : ''}
            </span>
            <span>{done ? 'انجام شد' : 'انجام دادم'}</span>
          </button>
        </div>
      )}

      {selected.type === 'score' && (
        <div className="field">
          <label htmlFor="score-range">امتیازت از ۱ تا {faNum(selectedTarget)}</label>
          <div className="score-box">
            <span className="score-num">{faNum(score)}</span>
            <input
              id="score-range"
              type="range"
              min={1}
              max={selectedTarget}
              step={1}
              value={score}
              style={{ '--pct': `${scorePct}%` } as CSSProperties}
              onChange={(e) => setScore(Number(e.target.value))}
            />
            <div className="score-ends" aria-hidden="true">
              <span>۱</span>
              <span>{faNum(selectedTarget)}</span>
            </div>
          </div>
        </div>
      )}

      {selected.type === 'count' && (
        <div className="field">
          <label htmlFor="amount-input">مقدار ({selected.unit})</label>
          <div className="unit-input">
            <input
              id="amount-input"
              className="input"
              inputMode="decimal"
              autoComplete="off"
              placeholder={`مثلاً ${faNum(selected.target)}`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <span className="unit-tag">{selected.unit}</span>
          </div>
        </div>
      )}

      <DatePicker date={date} onChange={setDate} />

      {existing && (
        <p className="hint hint-info">
          {selected.type === 'count'
            ? `برای این روز قبلاً ${formatValue(selected, existing.value)} ثبت کرده‌ای. مقدار جدید به آن اضافه می‌شود.`
            : `برای این روز قبلاً ${formatValue(selected, existing.value)} ثبت کرده‌ای. مقدار جدید جای آن را می‌گیرد.`}
        </p>
      )}

      <div className="field">
        <label htmlFor="note-input">یادداشت کوتاه (اختیاری)</label>
        <input
          id="note-input"
          className="input"
          type="text"
          maxLength={120}
          placeholder="مثلاً: امروز خیلی خوب پیش رفت"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <button type="submit" className="btn btn-primary btn-block">
        ثبت کن
      </button>
    </form>
  );
}

/* ---------- ثبت سریع برای همه زمینه‌ها در یک روز ---------- */

function DailyForm() {
  const app = useApp();
  const areas = app.areas;
  const [date, setDate] = useState(todayKey());
  const [values, setValues] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  // با عوض شدن تاریخ یا داده‌ها، مقدارهای ذخیره‌شده آن روز در فرم می‌آیند
  useEffect(() => {
    const nextValues: Record<string, string> = {};
    const nextChecks: Record<string, boolean> = {};
    for (const area of areas) {
      const existing = app.entries.find((e) => e.areaId === area.id && e.date === date);
      if (area.type === 'toggle') {
        nextChecks[area.id] = existing ? existing.value >= 1 : false;
      } else {
        nextValues[area.id] = existing ? String(existing.value) : '';
      }
    }
    setValues(nextValues);
    setChecks(nextChecks);
  }, [date, areas, app.entries]);

  const save = () => {
    let changed = 0;
    for (const area of areas) {
      const existing = app.entries.find((e) => e.areaId === area.id && e.date === date);

      if (area.type === 'toggle') {
        const checked = !!checks[area.id];
        if (checked) {
          if (!existing || existing.value !== 1) {
            app.setDayValue(area.id, date, 1);
            changed++;
          }
        } else if (existing) {
          app.setDayValue(area.id, date, null);
          changed++;
        }
        continue;
      }

      const raw = (values[area.id] ?? '').trim();
      if (raw === '') {
        if (existing) {
          app.setDayValue(area.id, date, null);
          changed++;
        }
        continue;
      }

      const n = toNumber(raw);
      if (!Number.isFinite(n) || n < 0) {
        app.notify(`مقدار «${area.name}» درست نیست.`);
        return;
      }
      if (area.type === 'score' && (n < 1 || n > area.target)) {
        app.notify(`امتیاز «${area.name}» باید بین ۱ تا ${faNum(area.target)} باشد.`);
        return;
      }
      if (n === 0) {
        if (existing) {
          app.setDayValue(area.id, date, null);
          changed++;
        }
        continue;
      }
      if (existing && existing.value === n) continue;
      app.setDayValue(area.id, date, n);
      changed++;
    }
    app.notify(changed > 0 ? 'ذخیره شد ✓' : 'تغییری نبود');
  };

  return (
    <div className="card form-card">
      <DatePicker date={date} onChange={setDate} />

      <div className="daily-list">
        {areas.map((area) => (
          <div key={area.id} className="daily-row">
            <span
              className="area-icon"
              style={{ background: `${area.color}22`, color: area.color }}
              aria-hidden="true"
            >
              {area.icon}
            </span>
            <div className="daily-body">
              <span className="daily-name">{area.name}</span>
              <span className="muted small">{goalText(area)}</span>
            </div>
            {area.type === 'toggle' ? (
              <button
                type="button"
                className={checks[area.id] ? 'toggle-pill on' : 'toggle-pill'}
                aria-pressed={!!checks[area.id]}
                onClick={() => setChecks((c) => ({ ...c, [area.id]: !c[area.id] }))}
              >
                {checks[area.id] ? '✓ انجام شد' : 'انجام نشد'}
              </button>
            ) : (
              <div className="daily-input">
                <input
                  className="input"
                  inputMode="decimal"
                  autoComplete="off"
                  aria-label={area.name}
                  placeholder={area.type === 'score' ? '۱ تا ۱۰' : '—'}
                  value={values[area.id] ?? ''}
                  onChange={(e) => setValues((v) => ({ ...v, [area.id]: e.target.value }))}
                />
                {area.type === 'count' && <span className="unit-tag">{area.unit}</span>}
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="hint">
        مقدار هر زمینه را وارد کن. اگر خانه‌ای را خالی بگذاری، ثبت آن روزش پاک می‌شود.
      </p>

      <button type="button" className="btn btn-primary btn-block" onClick={save}>
        ذخیره این روز
      </button>
    </div>
  );
}
