import type {
  AttendanceBadgeColor,
  CalendarConfig,
  CalendarSummary,
  DayOrderOverride,
  HolidayEntry,
  PlannedLeave,
  ResolvedDay,
  Subject,
  SubjectAttendanceResult,
  Weekday,
} from "./types";
import { WEEKDAYS } from "./types";

const DAY_INDEX_TO_NAME: Array<Weekday | "Sat" | "Sun"> = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a YYYY-MM-DD string into a UTC Date at 00:00:00Z,
 * avoiding any local browser timezone offset drift.
 */
export function parseIsoDateUtc(dateStr: string): Date {
  if (!ISO_DATE_RE.test(dateStr)) {
    throw new Error(`Invalid ISO date string: "${dateStr}"`);
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Formats a local browser Date (e.g. `new Date()`) into YYYY-MM-DD
 * using local calendar year/month/day.
 */
export function toLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  const dt = parseIsoDateUtc(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatIsoDateUtc(dt);
}

export function enumerateDateRange(startDate: string, endDate: string): string[] {
  if (!ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(endDate)) return [];
  if (startDate > endDate) return [];

  const dates: string[] = [];
  let cursor = parseIsoDateUtc(startDate);
  const endMs = parseIsoDateUtc(endDate).getTime();

  while (cursor.getTime() <= endMs) {
    dates.push(formatIsoDateUtc(cursor));
    cursor = new Date(cursor.getTime() + 86_400_000);
  }
  return dates;
}

export function getCalendarWeekday(dateStr: string): Weekday | "Sat" | "Sun" {
  const dt = parseIsoDateUtc(dateStr);
  return DAY_INDEX_TO_NAME[dt.getUTCDay()];
}

export function getBadgeColor(percent: number): AttendanceBadgeColor {
  if (percent >= 75) return "green";
  if (percent >= 70) return "yellow";
  return "red";
}

/**
 * Resolves a single YYYY-MM-DD date according to deterministic Day-Order Rules:
 * 1. Check `day_order_overrides`: if matched, working day following `override.follows`.
 * 2. Else if Saturday or Sunday -> Non-working.
 * 3. Else if inside any `non_instructional_ranges` -> Non-working.
 * 4. Else if in `holidays`:
 *    - If `isSectional === true` and `avail_sectional_holidays === false` -> Working day.
 *    - Otherwise -> Non-working.
 * 5. Else -> Working day.
 */
export function resolveDay(
  date: string,
  calendar: Pick<
    CalendarConfig,
    | "avail_sectional_holidays"
    | "holidays"
    | "non_instructional_ranges"
    | "day_order_overrides"
  >,
  lookups?: {
    overrideMap?: Map<string, DayOrderOverride>;
    holidayMap?: Map<string, HolidayEntry>;
  }
): ResolvedDay {
  const calendarWeekday = getCalendarWeekday(date);

  const override = lookups?.overrideMap
    ? lookups.overrideMap.get(date)
    : calendar.day_order_overrides.find((o) => o.date === date);

  if (override) {
    return {
      date,
      calendarWeekday,
      effectiveWeekday: override.follows,
      isWorking: true,
      status: "override",
      label: override.reason || `Follows ${override.follows}`,
    };
  }

  if (calendarWeekday === "Sat" || calendarWeekday === "Sun") {
    return {
      date,
      calendarWeekday,
      effectiveWeekday: null,
      isWorking: false,
      status: "weekend",
      label: calendarWeekday === "Sat" ? "Saturday" : "Sunday",
    };
  }

  const rangeMatch = calendar.non_instructional_ranges.find(
    (r) => date >= r.start && date <= r.end
  );
  if (rangeMatch) {
    return {
      date,
      calendarWeekday,
      effectiveWeekday: null,
      isWorking: false,
      status: "non_instructional",
      label: rangeMatch.name,
    };
  }

  const holiday = lookups?.holidayMap
    ? lookups.holidayMap.get(date)
    : calendar.holidays.find((h) => h.date === date);

  if (holiday) {
    if (holiday.isSectional && !calendar.avail_sectional_holidays) {
      return {
        date,
        calendarWeekday,
        effectiveWeekday: calendarWeekday,
        isWorking: true,
        status: "working",
        sectionalNote: `${holiday.name} (Sectional — Working)`,
      };
    }
    return {
      date,
      calendarWeekday,
      effectiveWeekday: null,
      isWorking: false,
      status: "holiday",
      label: holiday.isSectional ? `${holiday.name} (Sectional)` : holiday.name,
    };
  }

  return {
    date,
    calendarWeekday,
    effectiveWeekday: calendarWeekday,
    isWorking: true,
    status: "working",
  };
}

export function buildCalendarSummary(
  calendar: CalendarConfig,
  plannedLeaves: PlannedLeave[] = []
): CalendarSummary {
  const overrideMap = new Map<string, DayOrderOverride>();
  for (const ov of calendar.day_order_overrides) {
    overrideMap.set(ov.date, ov);
  }

  const holidayMap = new Map<string, HolidayEntry>();
  for (const h of calendar.holidays) {
    holidayMap.set(h.date, h);
  }

  const leaveMap = new Map<string, PlannedLeave>();
  for (const leave of plannedLeaves) {
    leaveMap.set(leave.leave_date, leave);
  }

  const countsByWeekday: Record<Weekday, number> = {
    Mon: 0,
    Tue: 0,
    Wed: 0,
    Thu: 0,
    Fri: 0,
  };
  const missedByWeekday: Record<Weekday, number> = {
    Mon: 0,
    Tue: 0,
    Wed: 0,
    Thu: 0,
    Fri: 0,
  };

  let totalWorkingDays = 0;
  let missedWorkingDays = 0;
  const resolvedDays: ResolvedDay[] = [];
  const dayMap: Record<string, ResolvedDay> = {};

  const dates = enumerateDateRange(calendar.start_date, calendar.cutoff_date);
  for (const date of dates) {
    const resolved = resolveDay(date, calendar, { overrideMap, holidayMap });
    resolvedDays.push(resolved);
    dayMap[date] = resolved;

    if (resolved.isWorking && resolved.effectiveWeekday) {
      totalWorkingDays += 1;
      countsByWeekday[resolved.effectiveWeekday] += 1;

      if (leaveMap.has(date)) {
        missedWorkingDays += 1;
        missedByWeekday[resolved.effectiveWeekday] += 1;
      }
    }
  }

  return {
    totalWorkingDays,
    countsByWeekday,
    missedWorkingDays,
    missedByWeekday,
    resolvedDays,
    dayMap,
  };
}

function leaveAppliesToSubject(leave: PlannedLeave, subjectCode: string): boolean {
  if (!leave.subject_codes || leave.subject_codes.length === 0) {
    return true;
  }
  return leave.subject_codes.includes(subjectCode);
}

/**
 * Computes attendance for a single subject across the active calendar.
 * Supports both Start-of-Term mode (`late_start_offset` + `already_missed`)
 * and Mid-Semester Anchor mode (`anchor_date`, `anchor_conducted`, `anchor_attended`).
 */
export function calculateSubjectAttendance(
  subject: Subject,
  summary: CalendarSummary,
  plannedLeaves: PlannedLeave[],
  targetOverride?: number
): SubjectAttendanceResult {
  const targetPercent =
    targetOverride !== undefined ? targetOverride : subject.target_percent;
  const subjectDaySet = new Set<Weekday>(subject.days);

  const leaveMap = new Map<string, PlannedLeave>();
  for (const leave of plannedLeaves) {
    leaveMap.set(leave.leave_date, leave);
  }

  const isAnchored =
    Boolean(subject.anchor_date) &&
    subject.anchor_conducted !== null &&
    subject.anchor_conducted !== undefined &&
    subject.anchor_attended !== null &&
    subject.anchor_attended !== undefined;

  let scheduledClasses = 0;
  let totalClasses = 0;
  let plannedMissed = 0;
  let alreadyMissed = 0;
  let totalMissed = 0;
  let attended = 0;

  if (isAnchored && subject.anchor_date) {
    const anchorDate = subject.anchor_date;
    const anchorConducted = Math.max(0, subject.anchor_conducted ?? 0);
    const anchorAttended = Math.min(
      anchorConducted,
      Math.max(0, subject.anchor_attended ?? 0)
    );
    let futureScheduled = 0;

    for (const day of summary.resolvedDays) {
      if (!day.isWorking || !day.effectiveWeekday) continue;
      if (!subjectDaySet.has(day.effectiveWeekday)) continue;

      scheduledClasses += 1;

      if (day.date > anchorDate) {
        futureScheduled += 1;
        const leave = leaveMap.get(day.date);
        if (leave && leaveAppliesToSubject(leave, subject.code)) {
          plannedMissed += 1;
        }
      }
    }

    alreadyMissed = Math.max(0, anchorConducted - anchorAttended);
    totalClasses = anchorConducted + futureScheduled;
    totalMissed = alreadyMissed + plannedMissed;
    attended = Math.max(0, totalClasses - totalMissed);
  } else {
    for (const day of summary.resolvedDays) {
      if (!day.isWorking || !day.effectiveWeekday) continue;
      if (!subjectDaySet.has(day.effectiveWeekday)) continue;

      scheduledClasses += 1;

      const leave = leaveMap.get(day.date);
      if (leave && leaveAppliesToSubject(leave, subject.code)) {
        plannedMissed += 1;
      }
    }

    alreadyMissed = Math.max(0, subject.already_missed);
    totalClasses = Math.max(0, scheduledClasses - subject.late_start_offset);
    totalMissed = alreadyMissed + plannedMissed;
    attended = Math.max(0, totalClasses - totalMissed);
  }

  const exactPercent = totalClasses > 0 ? (attended / totalClasses) * 100 : 100;
  const minRequiredToAttend = Math.ceil((targetPercent / 100) * totalClasses);
  const maxTotalLeavesAllowed = totalClasses - minRequiredToAttend;
  const remainingSafeLeaves = maxTotalLeavesAllowed - totalMissed;

  return {
    subjectId: subject.id,
    code: subject.code,
    name: subject.name,
    scheduledClasses,
    totalClasses,
    plannedMissed,
    alreadyMissed,
    totalMissed,
    attended,
    exactPercent,
    minRequiredToAttend,
    maxTotalLeavesAllowed,
    remainingSafeLeaves,
    targetPercent,
    badgeColor: getBadgeColor(exactPercent),
    isAnchored,
    anchorDate: subject.anchor_date ?? null,
  };
}

export function calculateAllSubjects(
  calendar: CalendarConfig,
  subjects: Subject[],
  plannedLeaves: PlannedLeave[],
  targetOverride?: number
): {
  summary: CalendarSummary;
  results: SubjectAttendanceResult[];
} {
  const summary = buildCalendarSummary(calendar, plannedLeaves);
  const results = subjects.map((subject) =>
    calculateSubjectAttendance(subject, summary, plannedLeaves, targetOverride)
  );
  return { summary, results };
}

/**
 * Helper to compute how many classes of a subject occur on a given weekday
 * (currently 0 or 1, keeping the weekday list clean).
 */
export function getSubjectsForWeekday(
  subjects: Subject[],
  weekday: Weekday | null
): Subject[] {
  if (!weekday || !WEEKDAYS.includes(weekday)) return [];
  return subjects.filter((s) => s.days.includes(weekday));
}
