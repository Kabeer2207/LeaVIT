"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  calculateAllSubjects,
  toLocalIsoDate,
} from "@/lib/attendance";
import {
  batchSetPlannedLeaves,
  loadAppState,
  loadPresetIntoStorage,
  removePlannedLeave,
  saveCalendarConfig,
  saveSubjectsList,
  updateAllSubjectsTarget,
  upsertPlannedLeave,
  type AppDataState,
} from "@/lib/storage";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  CalendarConfig,
  CalendarSummary,
  ExamKey,
  PlannedLeave,
  Subject,
  SubjectAttendanceResult,
} from "@/lib/types";

interface AppDataContextValue {
  state: AppDataState;
  loading: boolean;
  saving: boolean;
  error: string | null;
  clearError: () => void;
  now: Date;
  todayIso: string;
  targetOverride: number | undefined;
  setTargetThreshold: (target: number) => Promise<void>;
  summary: CalendarSummary | null;
  results: SubjectAttendanceResult[];
  loadPreset: () => Promise<void>;
  switchExam: (exam: Exclude<ExamKey, "custom">) => Promise<void>;
  toggleSectionalHolidays: () => Promise<void>;
  toggleFullDayLeave: (date: string) => Promise<void>;
  setPartialLeave: (
    date: string,
    subjectCodes: string[] | null,
    note?: string | null
  ) => Promise<void>;
  removeLeave: (date: string) => Promise<void>;
  batchToggleLeaves: (
    dates: string[],
    action: "add" | "remove"
  ) => Promise<void>;
  toggleUnplannedHoliday: (date: string, name?: string) => Promise<void>;
  updateCalendar: (calendar: CalendarConfig) => Promise<void>;
  updateSubjects: (subjects: Subject[]) => Promise<void>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

const EMPTY_STATE: AppDataState = {
  mode: "guest",
  userEmail: null,
  userId: null,
  calendar: null,
  subjects: [],
  plannedLeaves: [],
};

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppDataState>(EMPTY_STATE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [targetOverride, setTargetOverride] = useState<number | undefined>(
    undefined
  );

  // Keep live date & time tracker accurate
  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  const todayIso = useMemo(() => toLocalIsoDate(now), [now]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const loaded = await loadAppState();
      setState(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const runMutation = useCallback(
    async (fn: (current: AppDataState) => Promise<AppDataState>) => {
      setSaving(true);
      setError(null);
      try {
        const next = await fn(state);
        setState(next);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save changes");
      } finally {
        setSaving(false);
      }
    },
    [state]
  );

  const loadPreset = useCallback(async () => {
    await runMutation((curr) => loadPresetIntoStorage(curr));
  }, [runMutation]);

  const switchExam = useCallback(
    async (exam: Exclude<ExamKey, "custom">) => {
      if (!state.calendar) return;
      const cutoffs = state.calendar.exam_cutoffs ?? {
        cat1: "2026-12-14",
        cat2: "2027-02-04",
        tee: "2027-03-09",
      };
      const nextCutoff = cutoffs[exam];
      if (!nextCutoff) return;
      await runMutation((curr) =>
        saveCalendarConfig(curr, {
          ...curr.calendar!,
          active_exam: exam,
          cutoff_date: nextCutoff,
        })
      );
    },
    [state.calendar, runMutation]
  );

  const toggleSectionalHolidays = useCallback(async () => {
    if (!state.calendar) return;
    await runMutation((curr) =>
      saveCalendarConfig(curr, {
        ...curr.calendar!,
        avail_sectional_holidays: !curr.calendar!.avail_sectional_holidays,
      })
    );
  }, [state.calendar, runMutation]);

  const setTargetThreshold = useCallback(
    async (target: number) => {
      const clamped = Math.min(100, Math.max(1, Math.round(target * 100) / 100));
      setTargetOverride(clamped);
      if (state.subjects.length > 0) {
        await runMutation((curr) => updateAllSubjectsTarget(curr, clamped));
      }
    },
    [state.subjects.length, runMutation]
  );

  const toggleFullDayLeave = useCallback(
    async (date: string) => {
      const existing = state.plannedLeaves.find((l) => l.leave_date === date);
      if (existing) {
        await runMutation((curr) => removePlannedLeave(curr, date));
      } else {
        await runMutation((curr) => upsertPlannedLeave(curr, date, null));
      }
    },
    [state.plannedLeaves, runMutation]
  );

  const setPartialLeave = useCallback(
    async (
      date: string,
      subjectCodes: string[] | null,
      note?: string | null
    ) => {
      await runMutation((curr) =>
        upsertPlannedLeave(curr, date, subjectCodes, note)
      );
    },
    [runMutation]
  );

  const removeLeave = useCallback(
    async (date: string) => {
      await runMutation((curr) => removePlannedLeave(curr, date));
    },
    [runMutation]
  );

  const batchToggleLeaves = useCallback(
    async (dates: string[], action: "add" | "remove") => {
      await runMutation((curr) => batchSetPlannedLeaves(curr, dates, action));
    },
    [runMutation]
  );

  const toggleUnplannedHoliday = useCallback(
    async (date: string, name = "Unplanned Holiday") => {
      if (!state.calendar) return;
      const cal = state.calendar;
      const existingHoliday = cal.holidays.find(
        (h) => h.date === date && !h.isSectional
      );

      let nextHolidays = [...cal.holidays];
      let nextOverrides = [...cal.day_order_overrides];

      if (existingHoliday) {
        nextHolidays = nextHolidays.filter(
          (h) => !(h.date === date && !h.isSectional)
        );
      } else {
        // Remove any day-order override on that date so the holiday takes effect
        nextOverrides = nextOverrides.filter((o) => o.date !== date);
        // Remove sectional flag if present on that same date and mark full holiday
        nextHolidays = nextHolidays.filter((h) => h.date !== date);
        nextHolidays.push({
          date,
          name: name.trim() || "Unplanned Holiday",
          isSectional: false,
        });
        nextHolidays.sort((a, b) => a.date.localeCompare(b.date));
      }

      await runMutation((curr) =>
        saveCalendarConfig(curr, {
          ...cal,
          holidays: nextHolidays,
          day_order_overrides: nextOverrides,
        })
      );
    },
    [state.calendar, runMutation]
  );

  const updateCalendar = useCallback(
    async (calendar: CalendarConfig) => {
      await runMutation((curr) => saveCalendarConfig(curr, calendar));
    },
    [runMutation]
  );

  const updateSubjects = useCallback(
    async (subjects: Subject[]) => {
      await runMutation((curr) => saveSubjectsList(curr, subjects));
    },
    [runMutation]
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    await refresh();
  }, [refresh]);

  const { summary, results } = useMemo(() => {
    if (!state.calendar) {
      return { summary: null, results: [] };
    }
    return calculateAllSubjects(
      state.calendar,
      state.subjects,
      state.plannedLeaves,
      targetOverride
    );
  }, [state.calendar, state.subjects, state.plannedLeaves, targetOverride]);

  const value: AppDataContextValue = {
    state,
    loading,
    saving,
    error,
    clearError: () => setError(null),
    now,
    todayIso,
    targetOverride,
    setTargetThreshold,
    summary,
    results,
    loadPreset,
    switchExam,
    toggleSectionalHolidays,
    toggleFullDayLeave,
    setPartialLeave,
    removeLeave,
    batchToggleLeaves,
    toggleUnplannedHoliday,
    updateCalendar,
    updateSubjects,
    refresh,
    signOut,
  };

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData must be used inside AppDataProvider");
  }
  return ctx;
}
