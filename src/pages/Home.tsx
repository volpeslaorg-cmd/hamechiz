import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useApp } from '../state';
import Sphere from '../components/Sphere';
import ConfirmModal from '../components/ConfirmModal';
import { areaRatio, buildAnalysis, buildDayMap } from '../lib/stats';
import { faLong, faNum, todayKey } from '../lib/date';
import { formatValue } from '../lib/format';
import { exportBackup, sanitizeData } from '../lib/storage';
import type { Area, Entry } from '../types';
import type { Tab } from '../components/Nav';

interface HomeProps {
  onNavigate: (tab: Tab, areaId?: string) => void;
}

function moodFor(level: number): string {
  if (level >= 0.8) return 'در اوجی! همین‌طور ادامه بده ✨';
  if (level >= 0.55) return 'رو به رشدی و پرانرژی';
  if (level >= 0.3) return 'در حال شکل گرفتن';
  if (level > 0.05) return 'کمی آرام است؛ با یک ثبت جانش بگیر';
  return 'با اولین ثبت شروع کن';
}

export default function Home({ onNavigate }: HomeProps) {
  const app = useApp();
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmClearSample, setConfirmClearSample] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ areas: Area[]; entries: Entry[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const analysis = useMemo(() => buildAnalysis(app.areas, app.entries), [app.areas, app.entries]);
  const dayMap = useMemo(() => buildDayMap(app.entries), [app.entries]);
  const today = todayKey();
  const todayMap = dayMap.get(today);
  const showWelcome = !app.welcomeDismissed && app.entries.length === 0;
  const level = analysis.overallWeek;

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = sanitizeData(JSON.parse(text));
      if (!parsed) {
        app.notify('این فایل درست به نظر نمی‌رسد.');
        return;
      }
      setPendingImport({ areas: parsed.areas, entries: parsed.entries });
    } catch {
      app.notify('خواندن فایل ممکن نشد.');
    }
  };

  return (
    <div className="page">
      {/* کره سه‌بعدی و پیشرفت کلی */}
      <section className="hero card" aria-label="پیشرفت کلی">
        <Sphere level={level} />
        <div className="hero-caption">
          <p className="hero-mood">{moodFor(level)}</p>
          <div className="hero-stats">
            <div className="hero-stat hero-stat-main">
              <span className="hero-percent">{faNum(Math.round(level * 100))}٪</span>
              <span>پیشرفت ۷ روز اخیر</span>
            </div>
            <div className="hero-stat">
              <span className="hero-flame" aria-hidden="true">
                🔥
              </span>
              <span className="hero-streak">{faNum(analysis.currentStreak)} روز</span>
              <span>پیوسته</span>
            </div>
          </div>
        </div>
      </section>

      {showWelcome && (
        <section className="card welcome">
          <h2>خوش آمدی 👋</h2>
          <p>
            اینجا پیشرفتت را در همه زمینه‌های زندگی‌ات یکجا می‌بینی: ورزش، درس، کار، خواب، پول و هر
            چیز دیگری که برایت مهم است.
          </p>
          <p className="muted">
            می‌توانی با یک داده نمونه کوچک شروع کنی تا کره جان بگیرد، یا از اول زمینه‌های خودت را
            بسازی.
          </p>
          <div className="row wrap">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                app.loadSample();
                app.notify('داده نمونه بارگذاری شد');
              }}
            >
              بارگذاری داده نمونه
            </button>
            <button type="button" className="btn" onClick={() => app.dismissWelcome()}>
              شروع از صفر
            </button>
          </div>
        </section>
      )}

      {app.hasSample && (
        <div className="banner">
          <span>🧪 الان با داده نمونه کار می‌کنی تا ببینی اپ چطور است.</span>
          <button type="button" className="btn btn-sm" onClick={() => setConfirmClearSample(true)}>
            پاک کردن داده نمونه
          </button>
        </div>
      )}

      {/* امروز */}
      <section aria-label="امروز">
        <div className="section-head">
          <div>
            <h2>امروز</h2>
            <p className="muted small">{faLong(today)}</p>
          </div>
          {app.areas.length > 0 && (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('record')}>
              ثبت سریع
            </button>
          )}
        </div>

        {app.areas.length === 0 ? (
          <div className="card empty">
            <p>هنوز هیچ زمینه‌ای نساخته‌ای.</p>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('areas')}>
              ساختن اولین زمینه
            </button>
          </div>
        ) : (
          <div className="card today-card">
            {app.areas.map((area) => {
              const value = todayMap?.get(area.id);
              const ratio = areaRatio(area, value);
              const has = value !== undefined && value > 0;
              return (
                <button
                  key={area.id}
                  type="button"
                  className="area-row"
                  onClick={() => onNavigate('history', area.id)}
                >
                  <span
                    className="area-icon"
                    style={{ background: `${area.color}22`, color: area.color }}
                    aria-hidden="true"
                  >
                    {area.icon}
                  </span>
                  <span className="area-row-body">
                    <span className="area-row-top">
                      <span className="area-row-name">{area.name}</span>
                      <span className={has ? 'area-row-value' : 'area-row-value muted'}>
                        {value !== undefined ? formatValue(area, value) : 'ثبت نشده'}
                      </span>
                    </span>
                    <span className="bar">
                      <span
                        className="bar-fill"
                        style={{ width: `${Math.round(ratio * 100)}%`, background: area.color }}
                      />
                    </span>
                  </span>
                  <span className="chev" aria-hidden="true">
                    ‹
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* داده‌های من */}
      <section aria-label="داده‌های من">
        <div className="section-head">
          <div>
            <h2>داده‌های من</h2>
            <p className="muted small">
              {faNum(app.areas.length)} زمینه · {faNum(app.entries.length)} ثبت
            </p>
          </div>
        </div>
        <div className="card">
          <p className="muted small data-note">
            داده‌ها فقط در همین مرورگر ذخیره می‌شوند. برای اطمینان، یک نسخه پشتیبان بگیر.
          </p>
          <div className="row wrap">
            <button
              type="button"
              className="btn"
              disabled={app.areas.length === 0 && app.entries.length === 0}
              onClick={() => {
                exportBackup(app.areas, app.entries);
                app.notify('فایل پشتیبان دانلود شد');
              }}
            >
              خروجی گرفتن (JSON)
            </button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              آوردن از فایل
            </button>
            {(app.areas.length > 0 || app.entries.length > 0) && (
              <button type="button" className="btn btn-danger" onClick={() => setConfirmClearAll(true)}>
                پاک کردن همه داده‌ها
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="visually-hidden"
            onChange={handleFile}
          />
        </div>
      </section>

      <ConfirmModal
        open={confirmClearSample}
        title="پاک کردن داده نمونه؟"
        message="زمینه‌ها و ثبت‌های نمونه پاک می‌شوند. زمینه‌ها و ثبت‌های خودت دست نمی‌خورند."
        confirmLabel="پاک کن"
        danger
        onConfirm={() => {
          app.clearSample();
          setConfirmClearSample(false);
          app.notify('داده نمونه پاک شد');
        }}
        onCancel={() => setConfirmClearSample(false)}
      />

      <ConfirmModal
        open={confirmClearAll}
        title="پاک کردن همه داده‌ها؟"
        message="همه زمینه‌ها و ثبت‌ها برای همیشه پاک می‌شوند. این کار برگشت‌پذیر نیست."
        confirmLabel="همه را پاک کن"
        danger
        onConfirm={() => {
          app.clearAll();
          setConfirmClearAll(false);
          app.notify('همه داده‌ها پاک شد');
        }}
        onCancel={() => setConfirmClearAll(false)}
      />

      <ConfirmModal
        open={pendingImport !== null}
        title="آوردن داده از فایل؟"
        message={
          pendingImport
            ? `${faNum(pendingImport.areas.length)} زمینه و ${faNum(
                pendingImport.entries.length,
              )} ثبت از فایل خوانده شد. جای داده‌های فعلی را می‌گیرد.`
            : ''
        }
        confirmLabel="جایگزین کن"
        onConfirm={() => {
          if (pendingImport) {
            app.replaceAll(pendingImport);
            app.notify('داده‌ها از فایل آمد');
          }
          setPendingImport(null);
        }}
        onCancel={() => setPendingImport(null)}
      />
    </div>
  );
}
