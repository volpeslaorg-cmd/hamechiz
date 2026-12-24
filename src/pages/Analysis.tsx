import { useMemo } from 'react';
import { useApp } from '../state';
import { buildAnalysis } from '../lib/stats';
import { faNum } from '../lib/date';
import type { Tab } from '../components/Nav';
import type { Analysis as AnalysisData } from '../lib/stats';

interface AnalysisProps {
  onNavigate: (tab: Tab) => void;
}

function changeView(change: number | null): { text: string; tone: 'good' | 'bad' | 'flat' } {
  if (change === null) return { text: 'تازه شروع شده', tone: 'good' };
  if (Math.abs(change) < 1) return { text: 'بدون تغییر', tone: 'flat' };
  const value = `${faNum(Math.round(Math.abs(change)))}٪`;
  return change > 0 ? { text: `▲ ${value}`, tone: 'good' } : { text: `▼ ${value}`, tone: 'bad' };
}

function Ring({ value }: { value: number }) {
  const r = 50;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <svg viewBox="0 0 128 128" className="ring" aria-hidden="true">
      <defs>
        <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
      </defs>
      <circle cx="64" cy="64" r={r} className="ring-track" />
      <circle
        cx="64"
        cy="64"
        r={r}
        className="ring-fill"
        stroke="url(#ring-grad)"
        strokeDasharray={`${c * pct} ${c}`}
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Analysis({ onNavigate }: AnalysisProps) {
  const app = useApp();
  const a = useMemo<AnalysisData>(() => buildAnalysis(app.areas, app.entries), [app.areas, app.entries]);

  if (app.entries.length === 0 || app.areas.length === 0) {
    return (
      <div className="page">
        <div className="card empty">
          <span className="empty-icon" aria-hidden="true">
            📊
          </span>
          <p>هنوز داده‌ای برای تحلیل نیست.</p>
          <p className="muted small">اول چند ثبت اضافه کن تا اینجا پیشرفتت را تحلیل کنم.</p>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('record')}>
            رفتن به ثبت
          </button>
        </div>
      </div>
    );
  }

  const weekly = changeView(a.weeklyChange);
  const monthly = changeView(a.monthlyChange);

  return (
    <div className="page">
      <div className="section-head">
        <div>
          <h2>تحلیل پیشرفت</h2>
          <p className="muted small">همه عددها از ثبت‌های واقعی خودت حساب شده‌اند.</p>
        </div>
      </div>

      <section className="card score-card" aria-label="امتیاز کلی">
        <div className="ring-wrap">
          <Ring value={a.overallWeek} />
          <div className="ring-center">
            <span className="ring-value">{faNum(Math.round(a.overallWeek * 100))}٪</span>
          </div>
        </div>
        <div className="score-text">
          <h3>پیشرفت ۷ روز گذشته</h3>
          <p className="muted small">
            میانگین رسیدن به هدف‌ها در همه زمینه‌ها. اگر هر روز به همه هدف‌هایت برسی، این عدد ۱۰۰٪
            می‌شود.
          </p>
          <p className="muted small">
            امروز {a.hasToday ? `${faNum(Math.round(a.todayScore * 100))}٪ از هدف‌هایت را رفته‌ای.` : 'هنوز چیزی ثبت نکرده‌ای.'}
          </p>
        </div>
      </section>

      <section className="stat-grid" aria-label="آمار کلی">
        <div className="card stat">
          <span className="stat-label">بهترین زمینه</span>
          {a.bestArea ? (
            <>
              <span className="stat-value">
                <span aria-hidden="true">{a.bestArea.area.icon}</span> {a.bestArea.area.name}
              </span>
              <span className="stat-sub good">{faNum(Math.round(a.bestArea.score * 100))}٪ در ۳۰ روز</span>
            </>
          ) : (
            <span className="stat-value muted">—</span>
          )}
        </div>

        <div className="card stat">
          <span className="stat-label">ضعیف‌ترین زمینه</span>
          {a.weakestArea ? (
            <>
              <span className="stat-value">
                <span aria-hidden="true">{a.weakestArea.area.icon}</span> {a.weakestArea.area.name}
              </span>
              <span className="stat-sub warn">{faNum(Math.round(a.weakestArea.score * 100))}٪ در ۳۰ روز</span>
            </>
          ) : (
            <>
              <span className="stat-value">همه خوبن</span>
              <span className="stat-sub">زمینه ضعیفی پیدا نشد</span>
            </>
          )}
        </div>

        <div className="card stat">
          <span className="stat-label">تغییر این هفته</span>
          <span className={`stat-value change ${weekly.tone}`}>{weekly.text}</span>
          <span className="stat-sub">نسبت به ۷ روز قبل</span>
        </div>

        <div className="card stat">
          <span className="stat-label">تغییر این ماه</span>
          <span className={`stat-value change ${monthly.tone}`}>{monthly.text}</span>
          <span className="stat-sub">نسبت به ۳۰ روز قبل</span>
        </div>

        <div className="card stat">
          <span className="stat-label">رکورد پیوسته</span>
          <span className="stat-value">
            <span aria-hidden="true">🔥</span> {faNum(a.bestStreak)} روز
          </span>
          <span className="stat-sub">بهترین زنجیره تا امروز</span>
        </div>

        <div className="card stat">
          <span className="stat-label">زنجیره فعلی</span>
          <span className="stat-value">{faNum(a.currentStreak)} روز</span>
          <span className="stat-sub">روزهای پیوسته اخیر</span>
        </div>
      </section>

      <section className="card insights-card" aria-label="نکته‌ها">
        <h3>نکته‌های این هفته</h3>
        <ul className="insights">
          {a.insights.map((insight, i) => (
            <li key={i} className={`insight ${insight.tone}`}>
              <span className="insight-icon" aria-hidden="true">
                {insight.icon}
              </span>
              <span>{insight.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card week-card" aria-label="وضعیت زمینه‌ها">
        <h3>وضعیت زمینه‌ها در ۷ روز گذشته</h3>
        <div className="week-list">
          {a.weekScores.map(({ area, score }) => (
            <div key={area.id} className="week-row">
              <span className="week-name">
                <span aria-hidden="true">{area.icon}</span> {area.name}
              </span>
              <span className="bar">
                <span
                  className="bar-fill"
                  style={{ width: `${Math.round(score * 100)}%`, background: area.color }}
                />
              </span>
              <span className="week-pct">{faNum(Math.round(score * 100))}٪</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
