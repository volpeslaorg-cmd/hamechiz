import type { Area, Entry } from '../types';
import { addDays, todayKey } from './date';

/** شناسه داده‌های نمونه با این پیشوند شروع می‌شود تا بعداً بشود فقط نمونه‌ها را پاک کرد. */
export const SAMPLE_PREFIX = 'sample-';

function rnd(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const SAMPLE_AREAS: Array<Omit<Area, 'id' | 'createdAt'>> = [
  { name: 'ورزش', icon: '🏃', color: '#22d3ee', type: 'count', unit: 'دقیقه', target: 30 },
  { name: 'درس', icon: '📚', color: '#60a5fa', type: 'count', unit: 'صفحه', target: 20 },
  { name: 'خواب', icon: '😴', color: '#818cf8', type: 'count', unit: 'ساعت', target: 8 },
  { name: 'کار', icon: '💼', color: '#38bdf8', type: 'count', unit: 'ساعت', target: 4 },
  { name: 'پول', icon: '💰', color: '#34d399', type: 'count', unit: 'هزار تومان', target: 50 },
  { name: 'عادت روزانه', icon: '🧘', color: '#a78bfa', type: 'toggle', unit: '', target: 1 },
  { name: 'حال دل', icon: '😊', color: '#fbbf24', type: 'score', unit: '', target: 10 },
];

const NOTES: Record<string, Record<number, string>> = {
  ورزش: { 0: 'دویدن سبک در پارک', 3: 'باشگاه با دوستان', 8: 'پیاده‌روی طولانی' },
  درس: { 1: 'تا وسط فصل سوم خوندم', 5: 'مرور درس دیروز' },
  خواب: { 2: 'زودتر خوابیدم', 9: 'شب بیدار موندم' },
  کار: { 0: 'پروژه جدید را شروع کردم', 4: 'جلسه تیم' },
  پول: { 6: 'حقوق این هفته را پس‌انداز کردم' },
  'عادت روزانه': { 2: 'ده دقیقه تمرکز روی نفس' },
  'حال دل': { 0: 'روز خوبی بود', 7: 'خیلی خسته بودم' },
};

/** یک مجموعه داده نمونه برای ۱۴ روز گذشته می‌سازد. هفته اخیر بهتر از هفته قبل است تا کره پرانرژی‌تر شود. */
export function makeSampleData(): { areas: Area[]; entries: Entry[] } {
  const today = todayKey();
  const now = new Date().toISOString();
  const areas: Area[] = SAMPLE_AREAS.map((a, i) => ({
    ...a,
    id: `${SAMPLE_PREFIX}a${i}`,
    createdAt: now,
  }));

  const entries: Entry[] = [];
  areas.forEach((area, ai) => {
    for (let ago = 13; ago >= 0; ago--) {
      const r = rnd(ai * 31 + ago * 7 + 3);
      const skip = rnd(ai * 13 + ago * 5 + 1) < 0.13 && ago !== 0;
      if (skip) continue;

      // هفته قبل (ago ۷ تا ۱۳) حدود ۰٫۴ تا ۰٫۷۵ کیفیت، هفته اخیر حدود ۰٫۶۵ تا ۱٫۱
      const factor = ago >= 7 ? 0.4 + r * 0.35 : 0.65 + r * 0.5;
      let value: number;
      if (area.type === 'toggle') {
        value = factor > 0.5 ? 1 : 0;
        if (value === 0 && ago !== 0 && rnd(ai + ago) < 0.5) continue;
      } else if (area.type === 'score') {
        value = Math.max(3, Math.min(10, Math.round(10 * factor)));
      } else {
        value = Math.max(1, Math.round(area.target * factor));
      }

      entries.push({
        id: `${SAMPLE_PREFIX}e${ai}-${ago}`,
        areaId: area.id,
        date: addDays(today, -ago),
        value,
        note: NOTES[area.name]?.[ago],
        createdAt: now,
      });
    }
  });

  return { areas, entries };
}
