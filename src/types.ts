export type AreaType = 'count' | 'score' | 'toggle';

/** یک زمینه زندگی که کاربر برای پیگیری تعریف می‌کند. */
export interface Area {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: AreaType;
  /** واحد شمارش برای نوع «عدد دارد». برای بقیه خالی است. */
  unit: string;
  /** هدف روزانه. برای «انجام شد یا نه» همیشه ۱ و برای امتیاز همیشه ۱۰ است. */
  target: number;
  createdAt: string;
}

/** یک ثبت روزانه برای یک زمینه. برای هر زمینه و هر روز فقط یک ثبت نگه داشته می‌شود. */
export interface Entry {
  id: string;
  areaId: string;
  /** تاریخ به شکل YYYY-MM-DD (وقت محلی) */
  date: string;
  value: number;
  note?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AppData {
  version: 1;
  areas: Area[];
  entries: Entry[];
  welcomeDismissed: boolean;
}
