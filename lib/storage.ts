import { createVitBhopalWinter2026Preset } from "./preset";
import { createClient, isSupabaseConfigured } from "./supabase/client";
import type { CalendarConfig, PlannedLeave, Subject } from "./types";

const GUEST_STORAGE_KEY = "leavit_guest_state_v1";

export interface AppDataState {
  mode: "supabase" | "guest";
  userEmail: string | null;
  userId: string | null;
  calendar: CalendarConfig | null;
  subjects: Subject[];
  plannedLeaves: PlannedLeave[];
}

interface GuestStoredPayload {
  calendar: CalendarConfig;
  subjects: Subject[];
  plannedLeaves: PlannedLeave[];
}

function readGuestStorage(): GuestStoredPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GuestStoredPayload;
  } catch {
    return null;
  }
}

function writeGuestStorage(payload: GuestStoredPayload): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(payload));
}

function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function loadAppState(): Promise<AppDataState> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: calendars, error: calErr } = await supabase
          .from("calendars")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1);

        if (calErr) throw calErr;

        const calRow = calendars?.[0] ?? null;
        if (!calRow) {
          return {
            mode: "supabase",
            userEmail: user.email ?? null,
            userId: user.id,
            calendar: null,
            subjects: [],
            plannedLeaves: [],
          };
        }

        const [{ data: subjectsData }, { data: leavesData }] = await Promise.all([
          supabase
            .from("subjects")
            .select("*")
            .eq("calendar_id", calRow.id)
            .eq("user_id", user.id)
            .order("created_at", { ascending: true }),
          supabase
            .from("planned_leaves")
            .select("*")
            .eq("calendar_id", calRow.id)
            .eq("user_id", user.id)
            .order("leave_date", { ascending: true }),
        ]);

        const calendar: CalendarConfig = {
          id: calRow.id,
          user_id: calRow.user_id,
          name: calRow.name,
          start_date: calRow.start_date,
          cutoff_date: calRow.cutoff_date,
          active_exam: calRow.active_exam ?? "cat2",
          exam_cutoffs: calRow.exam_cutoffs ?? undefined,
          avail_sectional_holidays: Boolean(calRow.avail_sectional_holidays),
          holidays: calRow.holidays ?? [],
          non_instructional_ranges: calRow.non_instructional_ranges ?? [],
          day_order_overrides: calRow.day_order_overrides ?? [],
        };

        return {
          mode: "supabase",
          userEmail: user.email ?? null,
          userId: user.id,
          calendar,
          subjects: (subjectsData ?? []) as Subject[],
          plannedLeaves: (leavesData ?? []) as PlannedLeave[],
        };
      }
    } catch (err) {
      console.error("Failed to load Supabase state, falling back to guest:", err);
    }
  }

  // Guest Mode (localStorage) — seed with Winter 2026-27 preset on first visit
  let guest = readGuestStorage();
  if (!guest) {
    const preset = createVitBhopalWinter2026Preset();
    guest = {
      calendar: preset.calendar,
      subjects: preset.subjects,
      plannedLeaves: [],
    };
    writeGuestStorage(guest);
  }

  return {
    mode: "guest",
    userEmail: null,
    userId: null,
    calendar: guest.calendar,
    subjects: guest.subjects,
    plannedLeaves: guest.plannedLeaves,
  };
}

export async function loadPresetIntoStorage(
  state: AppDataState
): Promise<AppDataState> {
  const preset = createVitBhopalWinter2026Preset(generateId());

  if (state.mode === "supabase" && state.userId) {
    const supabase = createClient();
    if (state.calendar) {
      await supabase
        .from("calendars")
        .delete()
        .eq("id", state.calendar.id)
        .eq("user_id", state.userId);
    }

    const { data: insertedCal, error: calErr } = await supabase
      .from("calendars")
      .insert({
        user_id: state.userId,
        name: preset.calendar.name,
        start_date: preset.calendar.start_date,
        cutoff_date: preset.calendar.cutoff_date,
        active_exam: preset.calendar.active_exam ?? "cat2",
        exam_cutoffs: preset.calendar.exam_cutoffs ?? {},
        avail_sectional_holidays: preset.calendar.avail_sectional_holidays,
        holidays: preset.calendar.holidays,
        non_instructional_ranges: preset.calendar.non_instructional_ranges,
        day_order_overrides: preset.calendar.day_order_overrides,
      })
      .select("*")
      .single();

    if (calErr) throw calErr;

    const subjectRows = preset.subjects.map((s) => ({
      user_id: state.userId,
      calendar_id: insertedCal.id,
      code: s.code,
      name: s.name,
      days: s.days,
      slots: s.slots ?? [],
      late_start_offset: s.late_start_offset,
      already_missed: s.already_missed,
      target_percent: s.target_percent,
    }));

    const { data: insertedSubjects, error: subErr } = await supabase
      .from("subjects")
      .insert(subjectRows)
      .select("*");

    if (subErr) throw subErr;

    return {
      ...state,
      calendar: {
        ...preset.calendar,
        id: insertedCal.id,
        user_id: state.userId,
      },
      subjects: (insertedSubjects ?? []) as Subject[],
      plannedLeaves: [],
    };
  }

  const next: GuestStoredPayload = {
    calendar: preset.calendar,
    subjects: preset.subjects,
    plannedLeaves: [],
  };
  writeGuestStorage(next);
  return {
    ...state,
    ...next,
  };
}

export async function saveCalendarConfig(
  state: AppDataState,
  calendar: CalendarConfig
): Promise<AppDataState> {
  if (state.mode === "supabase" && state.userId) {
    const supabase = createClient();
    const { error } = await supabase
      .from("calendars")
      .update({
        name: calendar.name,
        start_date: calendar.start_date,
        cutoff_date: calendar.cutoff_date,
        active_exam: calendar.active_exam ?? "cat2",
        exam_cutoffs: calendar.exam_cutoffs ?? {},
        avail_sectional_holidays: calendar.avail_sectional_holidays,
        holidays: calendar.holidays,
        non_instructional_ranges: calendar.non_instructional_ranges,
        day_order_overrides: calendar.day_order_overrides,
        updated_at: new Date().toISOString(),
      })
      .eq("id", calendar.id)
      .eq("user_id", state.userId);

    if (error) throw error;
    return { ...state, calendar };
  }

  writeGuestStorage({
    calendar,
    subjects: state.subjects,
    plannedLeaves: state.plannedLeaves,
  });
  return { ...state, calendar };
}

export async function upsertPlannedLeave(
  state: AppDataState,
  leaveDate: string,
  subjectCodes?: string[] | null,
  note?: string | null
): Promise<AppDataState> {
  if (!state.calendar) return state;

  const normalizedCodes =
    subjectCodes && subjectCodes.length > 0 ? subjectCodes : null;

  const existing = state.plannedLeaves.find((l) => l.leave_date === leaveDate);

  if (state.mode === "supabase" && state.userId) {
    const supabase = createClient();
    if (existing) {
      const { data, error } = await supabase
        .from("planned_leaves")
        .update({
          subject_codes: normalizedCodes,
          note: note ?? existing.note ?? null,
        })
        .eq("id", existing.id)
        .eq("user_id", state.userId)
        .select("*")
        .single();
      if (error) throw error;
      return {
        ...state,
        plannedLeaves: state.plannedLeaves.map((l) =>
          l.id === existing.id ? (data as PlannedLeave) : l
        ),
      };
    }

    const { data, error } = await supabase
      .from("planned_leaves")
      .insert({
        user_id: state.userId,
        calendar_id: state.calendar.id,
        leave_date: leaveDate,
        subject_codes: normalizedCodes,
        note: note ?? null,
      })
      .select("*")
      .single();
    if (error) throw error;
    return {
      ...state,
      plannedLeaves: [...state.plannedLeaves, data as PlannedLeave],
    };
  }

  const nextLeaves = existing
    ? state.plannedLeaves.map((l) =>
        l.leave_date === leaveDate
          ? {
              ...l,
              subject_codes: normalizedCodes,
              note: note ?? l.note ?? null,
            }
          : l
      )
    : [
        ...state.plannedLeaves,
        {
          id: generateId(),
          calendar_id: state.calendar.id,
          leave_date: leaveDate,
          subject_codes: normalizedCodes,
          note: note ?? null,
        },
      ];

  writeGuestStorage({
    calendar: state.calendar,
    subjects: state.subjects,
    plannedLeaves: nextLeaves,
  });

  return { ...state, plannedLeaves: nextLeaves };
}

export async function removePlannedLeave(
  state: AppDataState,
  leaveDate: string
): Promise<AppDataState> {
  if (!state.calendar) return state;

  if (state.mode === "supabase" && state.userId) {
    const supabase = createClient();
    const { error } = await supabase
      .from("planned_leaves")
      .delete()
      .eq("calendar_id", state.calendar.id)
      .eq("user_id", state.userId)
      .eq("leave_date", leaveDate);
    if (error) throw error;
  }

  const nextLeaves = state.plannedLeaves.filter(
    (l) => l.leave_date !== leaveDate
  );

  if (state.mode === "guest") {
    writeGuestStorage({
      calendar: state.calendar,
      subjects: state.subjects,
      plannedLeaves: nextLeaves,
    });
  }

  return { ...state, plannedLeaves: nextLeaves };
}

export async function batchSetPlannedLeaves(
  state: AppDataState,
  dates: string[],
  action: "add" | "remove"
): Promise<AppDataState> {
  if (!state.calendar || dates.length === 0) return state;

  if (state.mode === "supabase" && state.userId) {
    const supabase = createClient();
    if (action === "remove") {
      const { error } = await supabase
        .from("planned_leaves")
        .delete()
        .eq("calendar_id", state.calendar.id)
        .eq("user_id", state.userId)
        .in("leave_date", dates);
      if (error) throw error;
      const dateSet = new Set(dates);
      return {
        ...state,
        plannedLeaves: state.plannedLeaves.filter(
          (l) => !dateSet.has(l.leave_date)
        ),
      };
    }

    const rows = dates.map((d) => ({
      user_id: state.userId,
      calendar_id: state.calendar!.id,
      leave_date: d,
      subject_codes: null,
    }));
    const { data, error } = await supabase
      .from("planned_leaves")
      .upsert(rows, { onConflict: "user_id,calendar_id,leave_date" })
      .select("*");
    if (error) throw error;
    const byDate = new Map<string, PlannedLeave>();
    for (const l of state.plannedLeaves) byDate.set(l.leave_date, l);
    for (const l of (data ?? []) as PlannedLeave[]) byDate.set(l.leave_date, l);
    return {
      ...state,
      plannedLeaves: Array.from(byDate.values()).sort((a, b) =>
        a.leave_date.localeCompare(b.leave_date)
      ),
    };
  }

  const dateSet = new Set(dates);
  let nextLeaves: PlannedLeave[];
  if (action === "remove") {
    nextLeaves = state.plannedLeaves.filter((l) => !dateSet.has(l.leave_date));
  } else {
    const byDate = new Map<string, PlannedLeave>();
    for (const l of state.plannedLeaves) byDate.set(l.leave_date, l);
    for (const d of dates) {
      if (!byDate.has(d)) {
        byDate.set(d, {
          id: generateId(),
          calendar_id: state.calendar.id,
          leave_date: d,
          subject_codes: null,
        });
      }
    }
    nextLeaves = Array.from(byDate.values()).sort((a, b) =>
      a.leave_date.localeCompare(b.leave_date)
    );
  }

  writeGuestStorage({
    calendar: state.calendar,
    subjects: state.subjects,
    plannedLeaves: nextLeaves,
  });

  return { ...state, plannedLeaves: nextLeaves };
}

export async function saveSubjectsList(
  state: AppDataState,
  subjects: Subject[]
): Promise<AppDataState> {
  if (!state.calendar) return state;

  if (state.mode === "supabase" && state.userId) {
    const supabase = createClient();
    await supabase
      .from("subjects")
      .delete()
      .eq("calendar_id", state.calendar.id)
      .eq("user_id", state.userId);

    if (subjects.length === 0) {
      return { ...state, subjects: [] };
    }

    const rows = subjects.map((s) => ({
      user_id: state.userId,
      calendar_id: state.calendar!.id,
      code: s.code,
      name: s.name,
      days: s.days,
      slots: s.slots ?? [],
      late_start_offset: s.late_start_offset,
      already_missed: s.already_missed,
      target_percent: s.target_percent,
      anchor_date: s.anchor_date ?? null,
      anchor_conducted: s.anchor_conducted ?? null,
      anchor_attended: s.anchor_attended ?? null,
    }));

    const { data, error } = await supabase
      .from("subjects")
      .insert(rows)
      .select("*");
    if (error) throw error;
    return { ...state, subjects: (data ?? []) as Subject[] };
  }

  const normalized = subjects.map((s) => ({
    ...s,
    id: s.id || generateId(),
    calendar_id: state.calendar!.id,
  }));

  writeGuestStorage({
    calendar: state.calendar,
    subjects: normalized,
    plannedLeaves: state.plannedLeaves,
  });
  return { ...state, subjects: normalized };
}

export async function updateAllSubjectsTarget(
  state: AppDataState,
  targetPercent: number
): Promise<AppDataState> {
  const updated = state.subjects.map((s) => ({
    ...s,
    target_percent: targetPercent,
  }));
  return saveSubjectsList(state, updated);
}
