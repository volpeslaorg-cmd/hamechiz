import type { Area, Entry } from '../types';
import { addDays, faNum, todayKey } from './date';

/** نسبت رسیدن به هدف برای یک روز: بین ۰ تا ۱. */
export function areaRatio(area: Area, value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) return 0;
  if (area.type === 'toggle') return value >= 1 ? 1 : 0;
  const target = area.target > 0 ? area.target : 1;
  return Math.min(1, value / target);
}

/** نقشه تاریخ ← (شناسه زمینه ← مقدار) */
export type DayMap = Map<string, Map<string, number>>;

export function buildDayMap(entries: Entry[]): DayMap {
  const map: DayMap = new Map();
  for (const e of entries) {
    let day = map.get(e.date);
    if (!day) {
      day = new Map();
      map.set(e.date, day);
    }
    day.set(e.areaId, e.value);
  }
  return map;
}

/** میانگین رسیدن به هدف در چند روزِ آخر که به endKey ختم می‌شود (۰ تا ۱). روزهای بی‌ثبت صفر حساب می‌شوند. */
export function periodScore(areas: Area[], dayMap: DayMap, endKey: string, days: number): number {
  if (areas.length === 0 || days <= 0) return 0;
  let total = 0;
  for (let i = 0; i < days; i++) {
    const day = dayMap.get(addDays(endKey, -i));
    for (const area of areas) total += areaRatio(area, day?.get(area.id));
  }
  return total / (days * areas.length);
}

export function activeDaySet(dayMap: DayMap): Set<string> {
  const set = new Set<string>();
  for (const [key, day] of dayMap) {
    for (const value of day.values()) {
      if (value > 0) {
        set.add(key);
        break;
      }
    }
  }
  return set;
}

/** روزهای پیوسته تا امروز. اگر امروز هنوز ثبت نشده باشد، از دیروز می‌شمارد. */
export function currentStreak(active: Set<string>, today = todayKey()): number {
  let cursor = active.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (active.has(cursor)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export function bestStreak(active: Set<string>): number {
  const keys = [...active].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const key of keys) {
    if (prev !== null && addDays(prev, 1) === key) run++;
    else run = 1;
    if (run > best) best = run;
    prev = key;
  }
  return best;
}

/** درصد تغییر. اگر دوره قبل صفر بوده و الان چیزی هست، null برمی‌گرداند (یعنی تازه شروع شده). */
export function changePct(current: number, previous: number): number | null {
  if (previous <= 0.0001) return current > 0.0001 ? null : 0;
  return ((current - previous) / previous) * 100;
}

export interface Insight {
  icon: string;
  text: string;
  tone: 'good' | 'warn' | 'neutral';
}

export interface AreaScore {
  area: Area;
  score: number;
}

export interface Analysis {
  overallWeek: number;
  weeklyChange: number | null;
  monthlyChange: number | null;
  bestArea: AreaScore | null;
  weakestArea: AreaScore | null;
  currentStreak: number;
  bestStreak: number;
  totalEntries: number;
  todayScore: number;
  hasToday: boolean;
  weekScores: AreaScore[];
  insights: Insight[];
}

export function buildAnalysis(areas: Area[], entries: Entry[]): Analysis {
  const today = todayKey();
  const dayMap = buildDayMap(entries);
  const active = activeDaySet(dayMap);

  const overallWeek = periodScore(areas, dayMap, today, 7);
  const prevWeek = periodScore(areas, dayMap, addDays(today, -7), 7);
  const overallMonth = periodScore(areas, dayMap, today, 30);
  const prevMonth = periodScore(areas, dayMap, addDays(today, -30), 30);
  const weeklyChange = changePct(overallWeek, prevWeek);
  const monthlyChange = changePct(overallMonth, prevMonth);

  const todayDay = dayMap.get(today);
  const hasToday = !!todayDay && [...todayDay.values()].some((v) => v > 0);
  const todayScore = areas.length
    ? areas.reduce((sum, a) => sum + areaRatio(a, todayDay?.get(a.id)), 0) / areas.length
    : 0;

  const weekScores: AreaScore[] = areas
    .map((area) => ({ area, score: periodScore([area], dayMap, today, 7) }))
    .sort((a, b) => b.score - a.score);

  const monthScores: AreaScore[] = areas
    .map((area) => ({ area, score: periodScore([area], dayMap, today, 30) }))
    .sort((a, b) => b.score - a.score);

  const pct = (v: number) => `${faNum(Math.round(v * 100))}٪`;
  const signed = (v: number) => `${faNum(Math.round(Math.abs(v)))}٪`;

  const insights: Insight[] = [];

  // ۱. مقایسه با هفته قبل
  if (prevWeek <= 0.0001 && overallWeek <= 0.0001) {
    insights.push({ icon: '📅', text: 'این هفته و هفته قبل چیزی ثبت نکردی.', tone: 'neutral' });
  } else if (weeklyChange === null) {
    insights.push({
      icon: '🌱',
      text: `این هفته تازه شروع کردی و ${pct(overallWeek)} از هدف‌هایت را رسیدی.`,
      tone: 'good',
    });
  } else if (weeklyChange > 3) {
    insights.push({
      icon: '📈',
      text: `این هفته ${signed(weeklyChange)} بهتر از هفته قبل بودی.`,
      tone: 'good',
    });
  } else if (weeklyChange < -3) {
    insights.push({
      icon: '📉',
      text: `این هفته ${signed(weeklyChange)} از هفته قبل عقب‌تر بودی.`,
      tone: 'warn',
    });
  } else {
    insights.push({
      icon: '⚖️',
      text: `این هفته تقریباً مثل هفته قبل بودی (${pct(overallWeek)}).`,
      tone: 'neutral',
    });
  }

  // ۲. بهترین و ضعیف‌ترین زمینه در ۳۰ روز گذشته
  const bestArea = monthScores.length > 0 && monthScores[0].score > 0 ? monthScores[0] : null;
  const lowest = monthScores.length > 0 ? monthScores[monthScores.length - 1] : null;
  const weakestArea = lowest && lowest.score < 1 ? lowest : null;

  if (bestArea) {
    insights.push({
      icon: '🏆',
      text: `قوی‌ترین زمینه‌ات «${bestArea.area.name}» بود؛ ${pct(bestArea.score)} از هدفت را رساندی.`,
      tone: 'good',
    });
  }
  if (weakestArea && bestArea && weakestArea.area.id !== bestArea.area.id) {
    if (weakestArea.score <= 0.0001) {
      insights.push({
        icon: '🐢',
        text: `در ۳۰ روز گذشته برای «${weakestArea.area.name}» چیزی ثبت نکردی.`,
        tone: 'warn',
      });
    } else {
      insights.push({
        icon: '🐢',
        text: `«${weakestArea.area.name}» کم‌ترین پیشرفت را داشت (${pct(weakestArea.score)}).`,
        tone: 'warn',
      });
    }
  }

  // ۳. بیشترین تغییر این هفته در یک زمینه
  let biggestDrop: { name: string; change: number } | null = null;
  let biggestGain: { name: string; change: number } | null = null;
  for (const area of areas) {
    const cur = periodScore([area], dayMap, today, 7);
    const prev = periodScore([area], dayMap, addDays(today, -7), 7);
    const chg = changePct(cur, prev);
    if (chg === null) continue;
    if (chg <= -12 && (!biggestDrop || chg < biggestDrop.change)) biggestDrop = { name: area.name, change: chg };
    if (chg >= 12 && (!biggestGain || chg > biggestGain.change)) biggestGain = { name: area.name, change: chg };
  }
  if (biggestDrop) {
    insights.push({
      icon: '🔍',
      text: `بیش‌ترین افت این هفته در «${biggestDrop.name}» بود (${signed(biggestDrop.change)} کمتر از هفته قبل).`,
      tone: 'warn',
    });
  } else if (biggestGain) {
    insights.push({
      icon: '✨',
      text: `بیش‌ترین پیشرفت این هفته در «${biggestGain.name}» بود (${signed(biggestGain.change)} بیشتر از هفته قبل).`,
      tone: 'good',
    });
  }

  // ۴. زنجیره روزهای پیوسته
  const streak = currentStreak(active, today);
  const best = bestStreak(active);
  if (streak > 0) {
    insights.push({
      icon: '🔥',
      text: `${faNum(streak)} روز پیوسته است که هر روز چیزی ثبت کرده‌ای.`,
      tone: 'good',
    });
  } else if (best > 0) {
    insights.push({
      icon: '🔥',
      text: `بهترین رکورد پیوسته‌ات ${faNum(best)} روز بود. امروز از نو شروع کن.`,
      tone: 'neutral',
    });
  }

  // ۵. تغییر ماهانه
  if (monthlyChange !== null && Math.abs(monthlyChange) >= 5) {
    insights.push({
      icon: '🗓️',
      text:
        monthlyChange > 0
          ? `در ۳۰ روز گذشته ${signed(monthlyChange)} بهتر از ۳۰ روز قبلش بودی.`
          : `در ۳۰ روز گذشته ${signed(monthlyChange)} از ۳۰ روز قبلش عقب‌تر بودی.`,
      tone: monthlyChange > 0 ? 'good' : 'warn',
    });
  }

  // ۶. امروز
  if (hasToday) {
    insights.push({
      icon: '☀️',
      text: `امروز ${pct(todayScore)} از هدف‌هایت را جلو رفته‌ای.`,
      tone: 'good',
    });
  } else {
    insights.push({
      icon: '☀️',
      text: 'امروز هنوز چیزی ثبت نکردی. با «ثبت سریع» شروع کن.',
      tone: 'neutral',
    });
  }

  return {
    overallWeek,
    weeklyChange,
    monthlyChange,
    bestArea,
    weakestArea,
    currentStreak: streak,
    bestStreak: best,
    totalEntries: entries.length,
    todayScore,
    hasToday,
    weekScores,
    insights,
  };
}
