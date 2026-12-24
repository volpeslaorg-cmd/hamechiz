/** ابزارهای تاریخ و عدد فارسی. تاریخ‌ها به شکل YYYY-MM-DD و به وقت محلی ذخیره می‌شوند. */

export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

/** تعداد روزهای فاصله بین دو تاریخ (a منهای b). */
export function diffDays(a: string, b: string): number {
  return Math.round((parseKey(a).getTime() - parseKey(b).getTime()) / 86400000);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = parseKey(key);
  return !Number.isNaN(d.getTime()) && dateKey(d) === key;
}

function fmt(key: string, options: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', options).format(parseKey(key));
  } catch {
    try {
      return new Intl.DateTimeFormat('fa-IR', options).format(parseKey(key));
    } catch {
      return key;
    }
  }
}

/** «۳ دی» */
export function faShort(key: string): string {
  return fmt(key, { day: 'numeric', month: 'long' });
}

/** «سه‌شنبه ۳ دی ۱۴۰۵» */
export function faLong(key: string): string {
  return fmt(key, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** «۳» برای محور نمودار */
export function faDayNum(key: string): string {
  return fmt(key, { day: 'numeric' });
}

/** «امروز»، «دیروز»، «۳ روز پیش» یا تاریخ کوتاه */
export function relativeDay(key: string): string {
  const delta = diffDays(todayKey(), key);
  if (delta === 0) return 'امروز';
  if (delta === 1) return 'دیروز';
  if (delta > 1 && delta < 7) return `${faNum(delta)} روز پیش`;
  return faShort(key);
}

/** عدد را با رقم‌های فارسی نشان می‌دهد. */
export function faNum(value: number, maxFraction = 0): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('fa-IR', { maximumFractionDigits: maxFraction });
}
