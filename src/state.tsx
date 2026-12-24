import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AppData, Area, AreaType, Entry } from './types';
import { loadData, saveData, emptyData } from './lib/storage';
import { makeSampleData, SAMPLE_PREFIX } from './lib/sample';

export interface AreaInput {
  name: string;
  icon: string;
  color: string;
  type: AreaType;
  unit: string;
  target: number;
}

export interface EntryInput {
  areaId: string;
  date: string;
  value: number;
  note?: string;
}

interface AppContextValue {
  areas: Area[];
  entries: Entry[];
  welcomeDismissed: boolean;
  hasSample: boolean;
  addArea(input: AreaInput): void;
  updateArea(id: string, input: AreaInput): void;
  removeArea(id: string): void;
  recordEntry(input: EntryInput): void;
  setDayValue(areaId: string, date: string, value: number | null): void;
  updateEntry(id: string, patch: { date: string; value: number; note?: string }): void;
  removeEntry(id: string): void;
  loadSample(): void;
  clearSample(): void;
  clearAll(): void;
  dismissWelcome(): void;
  replaceAll(data: { areas: Area[]; entries: Entry[] }): void;
  notify(message: string): void;
}

const AppContext = createContext<AppContextValue | null>(null);

function uid(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${raw}`;
}

function cleanValue(area: Area | undefined, value: number): number {
  if (area?.type === 'toggle') return value > 0 ? 1 : 0;
  return Math.max(0, value);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData());
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    saveData(data);
  }, [data]);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const notify = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const addArea = useCallback((input: AreaInput) => {
    setData((prev) => ({
      ...prev,
      areas: [...prev.areas, { ...input, id: uid('a'), createdAt: new Date().toISOString() }],
    }));
  }, []);

  const updateArea = useCallback((id: string, input: AreaInput) => {
    setData((prev) => ({
      ...prev,
      areas: prev.areas.map((a) => (a.id === id ? { ...a, ...input } : a)),
    }));
  }, []);

  const removeArea = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      areas: prev.areas.filter((a) => a.id !== id),
      entries: prev.entries.filter((e) => e.areaId !== id),
    }));
  }, []);

  /** ثبت معمولی: اگر برای آن روز قبلاً ثبتی باشد، برای «عدد دارد» جمع می‌شود و برای بقیه جایگزین. */
  const recordEntry = useCallback(({ areaId, date, value, note }: EntryInput) => {
    setData((prev) => {
      const area = prev.areas.find((a) => a.id === areaId);
      if (!area) return prev;
      const clean = cleanValue(area, value);
      const trimmedNote = note?.trim().slice(0, 120) || undefined;
      const now = new Date().toISOString();
      const existing = prev.entries.find((e) => e.areaId === areaId && e.date === date);
      if (existing) {
        const nextValue = area.type === 'count' ? existing.value + clean : clean;
        return {
          ...prev,
          entries: prev.entries.map((e) =>
            e.id === existing.id
              ? { ...e, value: nextValue, note: trimmedNote ?? e.note, updatedAt: now }
              : e,
          ),
        };
      }
      return {
        ...prev,
        entries: [
          ...prev.entries,
          { id: uid('e'), areaId, date, value: clean, note: trimmedNote, createdAt: now },
        ],
      };
    });
  }, []);

  /** ثبت سریع روزانه: مقدار آن روز را مستقیم تنظیم می‌کند. مقدار null یعنی ثبت آن روز پاک شود. */
  const setDayValue = useCallback((areaId: string, date: string, value: number | null) => {
    setData((prev) => {
      const area = prev.areas.find((a) => a.id === areaId);
      const existing = prev.entries.find((e) => e.areaId === areaId && e.date === date);
      if (value === null) {
        if (!existing) return prev;
        return { ...prev, entries: prev.entries.filter((e) => e.id !== existing.id) };
      }
      const clean = cleanValue(area, value);
      const now = new Date().toISOString();
      if (existing) {
        if (existing.value === clean) return prev;
        return {
          ...prev,
          entries: prev.entries.map((e) =>
            e.id === existing.id ? { ...e, value: clean, updatedAt: now } : e,
          ),
        };
      }
      return {
        ...prev,
        entries: [
          ...prev.entries,
          { id: uid('e'), areaId, date, value: clean, createdAt: now },
        ],
      };
    });
  }, []);

  const updateEntry = useCallback((id: string, patch: { date: string; value: number; note?: string }) => {
    setData((prev) => {
      const target = prev.entries.find((e) => e.id === id);
      if (!target) return prev;
      const area = prev.areas.find((a) => a.id === target.areaId);
      const value = cleanValue(area, patch.value);
      const note = patch.note?.trim().slice(0, 120) || undefined;
      const now = new Date().toISOString();
      const clash = prev.entries.find(
        (e) => e.id !== id && e.areaId === target.areaId && e.date === patch.date,
      );
      if (clash) {
        // تاریخ جدید قبلاً ثبت داشته؛ با هم یکی می‌شوند تا ثبت تکراری ساخته نشود
        const merged = area?.type === 'count' ? clash.value + value : value;
        return {
          ...prev,
          entries: prev.entries
            .filter((e) => e.id !== id)
            .map((e) =>
              e.id === clash.id ? { ...e, value: merged, note: note ?? e.note, updatedAt: now } : e,
            ),
        };
      }
      return {
        ...prev,
        entries: prev.entries.map((e) =>
          e.id === id ? { ...e, date: patch.date, value, note, updatedAt: now } : e,
        ),
      };
    });
  }, []);

  const removeEntry = useCallback((id: string) => {
    setData((prev) => ({ ...prev, entries: prev.entries.filter((e) => e.id !== id) }));
  }, []);

  const loadSample = useCallback(() => {
    const sample = makeSampleData();
    setData({ version: 1, areas: sample.areas, entries: sample.entries, welcomeDismissed: true });
  }, []);

  const clearSample = useCallback(() => {
    setData((prev) => ({
      ...prev,
      areas: prev.areas.filter((a) => !a.id.startsWith(SAMPLE_PREFIX)),
      entries: prev.entries.filter((e) => !e.areaId.startsWith(SAMPLE_PREFIX)),
      welcomeDismissed: true,
    }));
  }, []);

  const clearAll = useCallback(() => {
    setData({ ...emptyData(), welcomeDismissed: false });
  }, []);

  const dismissWelcome = useCallback(() => {
    setData((prev) => ({ ...prev, welcomeDismissed: true }));
  }, []);

  const replaceAll = useCallback((incoming: { areas: Area[]; entries: Entry[] }) => {
    setData({
      version: 1,
      areas: incoming.areas,
      entries: incoming.entries,
      welcomeDismissed: true,
    });
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      areas: data.areas,
      entries: data.entries,
      welcomeDismissed: data.welcomeDismissed,
      hasSample: data.areas.some((a) => a.id.startsWith(SAMPLE_PREFIX)),
      addArea,
      updateArea,
      removeArea,
      recordEntry,
      setDayValue,
      updateEntry,
      removeEntry,
      loadSample,
      clearSample,
      clearAll,
      dismissWelcome,
      replaceAll,
      notify,
    }),
    [
      data,
      addArea,
      updateArea,
      removeArea,
      recordEntry,
      setDayValue,
      updateEntry,
      removeEntry,
      loadSample,
      clearSample,
      clearAll,
      dismissWelcome,
      replaceAll,
      notify,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && (
        <div className="toast" role="status" key={toast.id}>
          {toast.text}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

