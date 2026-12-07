import type { CalendarConfig, PlannedLeave, Subject } from "./types";

export const PRESET_CALENDAR_ID = "preset-vit-bhopal-winter-2026-27";

export function createVitBhopalWinter2026Preset(
  calendarId = PRESET_CALENDAR_ID
): {
  calendar: CalendarConfig;
  subjects: Subject[];
  plannedLeaves: PlannedLeave[];
} {
  const calendar: CalendarConfig = {
    id: calendarId,
    name: "VIT Bhopal Winter 2026-27",
    start_date: "2026-11-16",
    cutoff_date: "2027-02-04", // CAT-2 default (matches spec verification); switchable to CAT-1 / TEE
    active_exam: "cat2",
    exam_cutoffs: {
      cat1: "2026-12-14",
      cat2: "2027-02-04",
      tee: "2027-03-09",
    },
    avail_sectional_holidays: false,
    holidays: [
      { date: "2026-11-24", name: "Guru Nanak Jayanti", isSectional: true },
      { date: "2026-12-25", name: "Christmas", isSectional: false },
      { date: "2027-01-01", name: "New Year", isSectional: false },
      { date: "2027-01-26", name: "Republic Day", isSectional: false },
      { date: "2027-03-06", name: "Maha Shivratri", isSectional: false },
      { date: "2027-03-10", name: "Eid ul-Fitr (Ramzan)", isSectional: false },
      { date: "2027-03-22", name: "Holi", isSectional: false },
      { date: "2027-03-26", name: "Good Friday", isSectional: true },
    ],
    non_instructional_ranges: [
      { start: "2026-12-15", end: "2026-12-23", name: "CAT-1" },
      { start: "2027-01-11", end: "2027-01-15", name: "Pongal Break" },
      { start: "2027-02-05", end: "2027-02-13", name: "CAT-2" },
    ],
    day_order_overrides: [
      { date: "2026-11-21", follows: "Fri", reason: "Remote Learning" },
      { date: "2026-12-12", follows: "Fri", reason: "Remote Learning" },
      { date: "2027-03-05", follows: "Fri", reason: "Remote Learning" },
    ],
  };

  const subjects: Subject[] = [
    {
      id: "preset-csa3006",
      calendar_id: calendarId,
      code: "CSA3006",
      name: "DM",
      days: ["Mon", "Wed", "Fri"],
      late_start_offset: 2,
      already_missed: 0,
      target_percent: 75,
    },
    {
      id: "preset-csa4008",
      calendar_id: calendarId,
      code: "CSA4008",
      name: "AML",
      days: ["Mon", "Wed", "Fri"],
      late_start_offset: 0,
      already_missed: 0,
      target_percent: 75,
    },
    {
      id: "preset-csa4002",
      calendar_id: calendarId,
      code: "CSA4002",
      name: "ANN",
      days: ["Mon", "Wed", "Fri"],
      late_start_offset: 0,
      already_missed: 0,
      target_percent: 75,
    },
    {
      id: "preset-csa4028",
      calendar_id: calendarId,
      code: "CSA4028",
      name: "NLP",
      days: ["Mon", "Tue", "Thu"],
      late_start_offset: 0,
      already_missed: 0,
      target_percent: 75,
    },
    {
      id: "preset-csa3007",
      calendar_id: calendarId,
      code: "CSA3007",
      name: "DL",
      days: ["Tue", "Thu", "Fri"],
      late_start_offset: 0,
      already_missed: 0,
      target_percent: 75,
    },
    {
      id: "preset-cse3016",
      calendar_id: calendarId,
      code: "CSE3016",
      name: "AWS",
      days: ["Mon", "Tue", "Thu"],
      late_start_offset: 2,
      already_missed: 0,
      target_percent: 75,
    },
    {
      id: "preset-pla1006",
      calendar_id: calendarId,
      code: "PLA1006",
      name: "PLA",
      days: ["Tue"],
      late_start_offset: 0,
      already_missed: 0,
      target_percent: 75,
    },
  ];

  return { calendar, subjects, plannedLeaves: [] };
}
