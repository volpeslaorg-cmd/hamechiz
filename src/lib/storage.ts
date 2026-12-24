import type { AppData, Area, AreaType, Entry } from '../types';
import { isValidDateKey, todayKey } from './date';

const STORAGE_KEY = 'hamechiz:v1';
const TYPES: AreaType[] = ['count', 'score', 'toggle'];

export function emptyData(): AppData {
  return { version: 1, areas: [], entries: [], welcomeDismissed: false };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function cleanArea(raw: unknown): Area | null {
  if (!isObject(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id ? raw.id : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null;
  if (!id || !name) return null;
  const type = TYPES.includes(raw.type as AreaType) ? (raw.type as AreaType) : 'count';
  const targetNum = typeof raw.target === 'number' && Number.isFinite(raw.target) && raw.target > 0 ? raw.target : 1;
  return {
    id,
    name,
    icon: typeof raw.icon === 'string' && raw.icon ? raw.icon : '🎯',
    color: typeof raw.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.color) ? raw.color : '#60a5fa',
    type,
    unit: type === 'count' && typeof raw.unit === 'string' ? raw.unit : '',
    target: type === 'toggle' ? 1 : type === 'score' ? 10 : targetNum,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
  };
}

function cleanEntry(raw: unknown, areaIds: Set<string>): Entry | null {
  if (!isObject(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id ? raw.id : null;
  const areaId = typeof raw.areaId === 'string' && areaIds.has(raw.areaId) ? raw.areaId : null;
  const date = typeof raw.date === 'string' && isValidDateKey(raw.date) ? raw.date : null;
  const value = typeof raw.value === 'number' && Number.isFinite(raw.value) && raw.value >= 0 ? raw.value : null;
  if (!id || !areaId || !date || value === null) return null;
  return {
    id,
    areaId,
    date,
    value,
    note: typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim().slice(0, 200) : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

/** هر ورودی ناشناخته را به داده سالم تبدیل می‌کند. اگر ساختار اصلی درست نباشد null برمی‌گرداند. */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isObject(raw) || !Array.isArray(raw.areas) || !Array.isArray(raw.entries)) return null;
  const areas: Area[] = [];
  for (const a of raw.areas) {
    const cleaned = cleanArea(a);
    if (cleaned && !areas.some((x) => x.id === cleaned.id)) areas.push(cleaned);
  }
  const ids = new Set(areas.map((a) => a.id));
  const entries: Entry[] = [];
  const seen = new Set<string>();
  for (const e of raw.entries) {
    const cleaned = cleanEntry(e, ids);
    if (!cleaned) continue;
    // برای هر زمینه و هر روز فقط یک ثبت نگه می‌داریم
    const key = `${cleaned.areaId}|${cleaned.date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push(cleaned);
  }
  return {
    version: 1,
    areas,
    entries,
    welcomeDismissed: raw.welcomeDismissed === true,
  };
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    return sanitizeData(JSON.parse(raw)) ?? emptyData();
  } catch {
    return emptyData();
  }
}

export function saveData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // حافظه مرورگر پر یا غیرفعال است؛ اپ همچنان کار می‌کند.
  }
}

/** داده پشتیبان را به شکل فایل JSON دانلود می‌کند. */
export function exportBackup(areas: Area[], entries: Entry[]): void {
  const payload = {
    app: 'hamechiz',
    version: 1,
    exportedAt: new Date().toISOString(),
    areas,
    entries,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `hamechiz-backup-${todayKey()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
