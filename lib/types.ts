export type Weekday = "Mon" | "Tue" | "Wed" | "Thu" | "Fri";

export const WEEKDAYS: Weekday[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export type ExamKey = "cat1" | "cat2" | "tee" | "custom";

export interface HolidayEntry {
  date: string; // YYYY-MM-DD
  name: string;
  isSectional: boolean;
}

export interface NonInstructionalRange {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  name: string;
}

export interface DayOrderOverride {
  date: string; // YYYY-MM-DD
  follows: Weekday;
  reason: string;
}

export interface ExamCutoffs {
  cat1: string;
  cat2: string;
  tee: string;
}

export interface CalendarConfig {
  id: string;
  user_id?: string;
  name: string;
  start_date: string; // YYYY-MM-DD
  cutoff_date: string; // YYYY-MM-DD
  active_exam?: ExamKey;
  exam_cutoffs?: ExamCutoffs;
  avail_sectional_holidays: boolean;
  holidays: HolidayEntry[];
  non_instructional_ranges: NonInstructionalRange[];
  day_order_overrides: DayOrderOverride[];
}

export interface ClassSlot {
  day: Weekday;
  startTime?: string; // "HH:MM" 24h, e.g. "14:50"
  endTime?: string; // "HH:MM" 24h, e.g. "16:20"
  slotCode?: string; // e.g. "A14"
  room?: string; // e.g. "AB02-116"
}

export interface Subject {
  id: string;
  user_id?: string;
  calendar_id: string;
  code: string;
  name: string;
  days: Weekday[];
  slots?: ClassSlot[];
  late_start_offset: number;
  already_missed: number;
  target_percent: number;
  // Optional mid-semester VTOP anchor ("Mode A"):
  anchor_date?: string | null;
  anchor_conducted?: number | null;
  anchor_attended?: number | null;
}

export interface PlannedLeave {
  id: string;
  user_id?: string;
  calendar_id: string;
  leave_date: string; // YYYY-MM-DD
  note?: string | null;
  /**
   * When null/undefined/empty, applies to all subjects scheduled that day (full-day leave).
   * When non-empty, applies only to the listed subject codes (partial-day leave).
   */
  subject_codes?: string[] | null;
}

export type DayStatus =
  | "working"
  | "override"
  | "weekend"
  | "non_instructional"
  | "holiday";

export interface ResolvedDay {
  date: string; // YYYY-MM-DD
  calendarWeekday: Weekday | "Sat" | "Sun";
  effectiveWeekday: Weekday | null; // null if non-working
  isWorking: boolean;
  status: DayStatus;
  label?: string; // e.g. holiday name, range name, or override reason
  sectionalNote?: string; // present when sectional holiday falls on a working day
}

export type AttendanceBadgeColor = "green" | "yellow" | "red";

export interface SubjectAttendanceResult {
  subjectId: string;
  code: string;
  name: string;
  scheduledClasses: number;
  totalClasses: number;
  plannedMissed: number;
  alreadyMissed: number;
  totalMissed: number;
  attended: number;
  exactPercent: number;
  minRequiredToAttend: number;
  maxTotalLeavesAllowed: number;
  remainingSafeLeaves: number;
  targetPercent: number;
  badgeColor: AttendanceBadgeColor;
  isAnchored: boolean;
  anchorDate?: string | null;
}

export interface CalendarSummary {
  totalWorkingDays: number;
  countsByWeekday: Record<Weekday, number>;
  missedWorkingDays: number;
  missedByWeekday: Record<Weekday, number>;
  resolvedDays: ResolvedDay[];
  dayMap: Record<string, ResolvedDay>;
}
