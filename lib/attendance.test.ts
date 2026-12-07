import { describe, expect, it } from "vitest";
import {
  buildCalendarSummary,
  calculateAllSubjects,
  calculateSubjectAttendance,
  enumerateDateRange,
  getBadgeColor,
} from "./attendance";
import { createVitBhopalWinter2026Preset } from "./preset";
import type { PlannedLeave } from "./types";

describe("VIT Bhopal Winter 2026-27 attendance engine", () => {
  it("computes exact 46 working days (Mon:10, Tue:8, Wed:9, Thu:10, Fri:9) up to 2027-02-04", () => {
    const { calendar } = createVitBhopalWinter2026Preset();
    const summary = buildCalendarSummary(calendar, []);

    expect(summary.totalWorkingDays).toBe(46);
    expect(summary.countsByWeekday).toEqual({
      Mon: 10,
      Tue: 8,
      Wed: 9,
      Thu: 10,
      Fri: 9,
    });

    // Sectional holiday Guru Nanak Jayanti (2026-11-24, Tue) is a working day when avail_sectional_holidays = false
    expect(summary.dayMap["2026-11-24"].isWorking).toBe(true);
    expect(summary.dayMap["2026-11-24"].sectionalNote).toContain("Guru Nanak Jayanti");

    // Remote learning Saturdays follow Friday order
    expect(summary.dayMap["2026-11-21"].isWorking).toBe(true);
    expect(summary.dayMap["2026-11-21"].effectiveWeekday).toBe("Fri");
    expect(summary.dayMap["2026-12-12"].isWorking).toBe(true);
    expect(summary.dayMap["2026-12-12"].effectiveWeekday).toBe("Fri");
  });

  it("verifies planned leave 2027-01-09 to 2027-01-30 yields 9 missed working days, 76.92% CSA3006 and 87.50% PLA1006", () => {
    const { calendar, subjects } = createVitBhopalWinter2026Preset();
    const leaveDates = enumerateDateRange("2027-01-09", "2027-01-30");
    const plannedLeaves: PlannedLeave[] = leaveDates.map((d, idx) => ({
      id: `leave-${idx}`,
      calendar_id: calendar.id,
      leave_date: d,
    }));

    const { summary, results } = calculateAllSubjects(
      calendar,
      subjects,
      plannedLeaves
    );

    expect(summary.missedWorkingDays).toBe(9);
    expect(summary.missedByWeekday).toEqual({
      Mon: 2,
      Tue: 1,
      Wed: 2,
      Thu: 2,
      Fri: 2,
    });

    const dm = results.find((r) => r.code === "CSA3006");
    expect(dm).toBeDefined();
    expect(dm?.attended).toBe(20);
    expect(dm?.totalClasses).toBe(26);
    expect(dm?.exactPercent.toFixed(2)).toBe("76.92");
    expect(dm?.badgeColor).toBe("green");

    const pla = results.find((r) => r.code === "PLA1006");
    expect(pla).toBeDefined();
    expect(pla?.attended).toBe(7);
    expect(pla?.totalClasses).toBe(8);
    expect(pla?.exactPercent.toFixed(2)).toBe("87.50");
    expect(pla?.badgeColor).toBe("green");
  });

  it("respects avail_sectional_holidays toggle", () => {
    const { calendar } = createVitBhopalWinter2026Preset();
    calendar.avail_sectional_holidays = true;
    const summary = buildCalendarSummary(calendar, []);

    // Guru Nanak Jayanti (Tue) becomes non-working -> Tue drops from 8 to 7, total 45
    expect(summary.dayMap["2026-11-24"].isWorking).toBe(false);
    expect(summary.totalWorkingDays).toBe(45);
    expect(summary.countsByWeekday.Tue).toBe(7);
  });

  it("supports per-subject partial-day planned leaves (e.g. leaving at 3 PM)", () => {
    const { calendar, subjects } = createVitBhopalWinter2026Preset();
    // On 2026-11-16 (Mon), only skip CSA4028 (leave afternoon class)
    const plannedLeaves: PlannedLeave[] = [
      {
        id: "partial-1",
        calendar_id: calendar.id,
        leave_date: "2026-11-16",
        subject_codes: ["CSA4028"],
        note: "Leaving at 3 PM",
      },
    ];

    const { results } = calculateAllSubjects(calendar, subjects, plannedLeaves);
    const nlp = results.find((r) => r.code === "CSA4028");
    const aml = results.find((r) => r.code === "CSA4008");

    expect(nlp?.plannedMissed).toBe(1);
    expect(aml?.plannedMissed).toBe(0);
  });

  it("supports Hybrid Mid-Semester Anchor mode without double-counting past leaves", () => {
    const { calendar, subjects } = createVitBhopalWinter2026Preset();
    const summary = buildCalendarSummary(calendar, []);

    // Anchor CSA4008 as of 2026-12-08: prof held 8 classes (2 cancelled), attended 6
    const aml = {
      ...subjects.find((s) => s.code === "CSA4008")!,
      anchor_date: "2026-12-08",
      anchor_conducted: 8,
      anchor_attended: 6,
    };

    // Past leave on 2026-11-16 should NOT be double-counted; future leave on 2027-01-18 (Mon) SHOULD count
    const plannedLeaves: PlannedLeave[] = [
      { id: "past", calendar_id: calendar.id, leave_date: "2026-11-16" },
      { id: "future", calendar_id: calendar.id, leave_date: "2027-01-18" },
    ];

    const res = calculateSubjectAttendance(aml, summary, plannedLeaves);
    // Remaining Mon/Wed/Fri working days strictly after 2026-12-08 up to 2027-02-04:
    // Dec: Dec 9 (Wed), Dec 11 (Fri), Dec 12 (Sat->Fri), Dec 14 (Mon), Dec 24 (Thu - not MWF), Dec 28 (Mon), Dec 30 (Wed) => 6
    // Jan: Jan 4 (Mon), Jan 6 (Wed), Jan 8 (Fri), Jan 18 (Mon), Jan 20 (Wed), Jan 22 (Fri), Jan 25 (Mon), Jan 27 (Wed), Jan 29 (Fri) => 9
    // Feb: Feb 1 (Mon), Feb 3 (Wed) => 2
    // Total future = 17
    expect(res.totalClasses).toBe(8 + 17);
    expect(res.alreadyMissed).toBe(2);
    expect(res.plannedMissed).toBe(1);
    expect(res.attended).toBe(6 + 17 - 1);
  });

  it("uses 75+ green, 70-74.99 yellow, <70 red badge thresholds", () => {
    expect(getBadgeColor(75)).toBe("green");
    expect(getBadgeColor(74.99)).toBe("yellow");
    expect(getBadgeColor(70)).toBe("yellow");
    expect(getBadgeColor(69.99)).toBe("red");
  });
});
