import { describe, expect, it } from "vitest";
import { exportCalendarToCsv, parseCalendarCsv } from "./csv";
import { createVitBhopalWinter2026Preset } from "./preset";

describe("Academic calendar CSV round-trip", () => {
  it("exports and parses back the Winter 2026-27 preset accurately", () => {
    const { calendar } = createVitBhopalWinter2026Preset();
    const csv = exportCalendarToCsv(calendar);
    const parsed = parseCalendarCsv(csv);

    expect(parsed.errors).toEqual([]);
    expect(parsed.calendar.name).toBe(calendar.name);
    expect(parsed.calendar.start_date).toBe(calendar.start_date);
    expect(parsed.calendar.cutoff_date).toBe(calendar.cutoff_date);
    expect(parsed.calendar.exam_cutoffs).toEqual(calendar.exam_cutoffs);
    expect(parsed.calendar.holidays).toEqual(calendar.holidays);
    expect(parsed.calendar.non_instructional_ranges).toEqual(
      calendar.non_instructional_ranges
    );
    expect(parsed.calendar.day_order_overrides).toEqual(
      calendar.day_order_overrides
    );
  });
});
