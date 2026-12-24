import type { Area, AreaType } from '../types';
import { faNum } from './date';

/** رشته ورودی (حتی با رقم فارسی) را به عدد تبدیل می‌کند. */
export function toNumber(input: string): number {
  const normalized = input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٫,،]/g, '.')
    .trim();
  if (normalized === '') return NaN;
  return Number(normalized);
}

/** مقدار یک ثبت را برای نمایش آماده می‌کند. */
export function formatValue(area: Area, value: number): string {
  if (area.type === 'toggle') return value >= 1 ? 'انجام شد' : 'انجام نشد';
  if (area.type === 'score') return `${faNum(value, 1)} از ${faNum(area.target)}`;
  return `${faNum(value, 1)} ${area.unit}`.trim();
}

/** هدف روزانه به زبان ساده. */
export function goalText(area: Area): string {
  if (area.type === 'toggle') return 'انجام شد یا نه';
  if (area.type === 'score') return `امتیاز ۱ تا ${faNum(area.target)}`;
  return `هدف روزانه: ${faNum(area.target, 1)} ${area.unit}`.trim();
}

export const TYPE_LABELS: Record<AreaType, string> = {
  count: 'عدد دارد',
  score: 'امتیاز ۱ تا ۱۰',
  toggle: 'فقط انجام شد یا نه',
};
