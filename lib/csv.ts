import type {
  CalendarConfig,
  DayOrderOverride,
  HolidayEntry,
  NonInstructionalRange,
  Weekday,
} from "./types";
import { WEEKDAYS } from "./types";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function escapeCsvField(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export interface CsvParseResult {
  calendar: Partial<CalendarConfig>;
  warnings: string[];
  errors: string[];
}

/**
 * Parses an academic calendar CSV with columns:
 * `type,start_date,end_date,name,details`
 *
 * Supported types:
 * - `meta`: start_date, end_date (cutoff), name (semester title), details (`cat1=YYYY-MM-DD;cat2=YYYY-MM-DD;tee=YYYY-MM-DD;avail_sectional=false`)
 * - `holiday`: start_date, _, name, details (`sectional` or `public`)
 * - `range`: start_date, end_date, name, details (`non_instructional`)
 * - `override`: start_date, _, name (reason), details (`Mon` | `Tue` | `Wed` | `Thu` | `Fri`)
 */
export function parseCalendarCsv(csvText: string): CsvParseResult {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));

  const warnings: string[] = [];
  const errors: string[] = [];

  const holidays: HolidayEntry[] = [];
  const non_instructional_ranges: NonInstructionalRange[] = [];
  const day_order_overrides: DayOrderOverride[] = [];

  const partial: Partial<CalendarConfig> = {
    holidays,
    non_instructional_ranges,
    day_order_overrides,
  };

  if (lines.length === 0) {
    errors.push("CSV is empty.");
    return { calendar: partial, warnings, errors };
  }

  for (let idx = 0; idx < lines.length; idx++) {
    const rowNum = idx + 1;
    const cols = parseCsvLine(lines[idx]);
    const rowType = (cols[0] ?? "").toLowerCase();

    if (idx === 0 && (rowType === "type" || rowType === "kind")) {
      continue;
    }

    const startDate = cols[1] ?? "";
    const endDate = cols[2] ?? "";
    const name = cols[3] ?? "";
    const details = cols[4] ?? "";

    if (rowType === "meta") {
      if (ISO_DATE_RE.test(startDate)) partial.start_date = startDate;
      else warnings.push(`Row ${rowNum}: invalid meta start_date "${startDate}"`);

      if (ISO_DATE_RE.test(endDate)) partial.cutoff_date = endDate;
      else if (endDate) warnings.push(`Row ${rowNum}: invalid meta end_date "${endDate}"`);

      if (name) partial.name = name;

      if (details) {
        const pairs = details.split(";").map((p) => p.trim()).filter(Boolean);
        const cutoffs: { cat1?: string; cat2?: string; tee?: string } = {};
        for (const pair of pairs) {
          const [k, v] = pair.split("=").map((s) => s.trim());
          if (!k || !v) continue;
          const kl = k.toLowerCase();
          if (kl === "cat1" && ISO_DATE_RE.test(v)) cutoffs.cat1 = v;
          if (kl === "cat2" && ISO_DATE_RE.test(v)) cutoffs.cat2 = v;
          if (kl === "tee" && ISO_DATE_RE.test(v)) cutoffs.tee = v;
          if (kl === "avail_sectional") {
            partial.avail_sectional_holidays = v.toLowerCase() === "true";
          }
        }
        if (cutoffs.cat1 || cutoffs.cat2 || cutoffs.tee) {
          partial.exam_cutoffs = {
            cat1: cutoffs.cat1 ?? "",
            cat2: cutoffs.cat2 ?? partial.cutoff_date ?? "",
            tee: cutoffs.tee ?? partial.cutoff_date ?? "",
          };
        }
      }
      continue;
    }

    if (rowType === "holiday") {
      if (!ISO_DATE_RE.test(startDate)) {
        errors.push(`Row ${rowNum}: holiday requires YYYY-MM-DD date, got "${startDate}"`);
        continue;
      }
      const isSectional = details.toLowerCase().includes("sectional");
      holidays.push({
        date: startDate,
        name: name || "Holiday",
        isSectional,
      });
      continue;
    }

    if (rowType === "range") {
      if (!ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(endDate)) {
        errors.push(`Row ${rowNum}: range requires YYYY-MM-DD start and end dates`);
        continue;
      }
      non_instructional_ranges.push({
        start: startDate,
        end: endDate,
        name: name || "Non-Instructional Period",
      });
      continue;
    }

    if (rowType === "override") {
      if (!ISO_DATE_RE.test(startDate)) {
        errors.push(`Row ${rowNum}: override requires YYYY-MM-DD date`);
        continue;
      }
      const normalizedDay = WEEKDAYS.find(
        (w) => w.toLowerCase() === details.toLowerCase().slice(0, 3)
      ) as Weekday | undefined;
      if (!normalizedDay) {
        errors.push(
          `Row ${rowNum}: override details must be Mon|Tue|Wed|Thu|Fri, got "${details}"`
        );
        continue;
      }
      day_order_overrides.push({
        date: startDate,
        follows: normalizedDay,
        reason: name || "Day Order Override",
      });
      continue;
    }

    warnings.push(`Row ${rowNum}: unrecognized row type "${cols[0]}" (skipped)`);
  }

  return { calendar: partial, warnings, errors };
}

export function exportCalendarToCsv(calendar: CalendarConfig): string {
  const rows: string[] = ["type,start_date,end_date,name,details"];

  const metaDetails: string[] = [];
  if (calendar.exam_cutoffs?.cat1) metaDetails.push(`cat1=${calendar.exam_cutoffs.cat1}`);
  if (calendar.exam_cutoffs?.cat2) metaDetails.push(`cat2=${calendar.exam_cutoffs.cat2}`);
  if (calendar.exam_cutoffs?.tee) metaDetails.push(`tee=${calendar.exam_cutoffs.tee}`);
  metaDetails.push(`avail_sectional=${calendar.avail_sectional_holidays}`);

  rows.push(
    [
      "meta",
      calendar.start_date,
      calendar.cutoff_date,
      escapeCsvField(calendar.name),
      escapeCsvField(metaDetails.join(";")),
    ].join(",")
  );

  for (const h of calendar.holidays) {
    rows.push(
      [
        "holiday",
        h.date,
        "",
        escapeCsvField(h.name),
        h.isSectional ? "sectional" : "public",
      ].join(",")
    );
  }

  for (const r of calendar.non_instructional_ranges) {
    rows.push(
      [
        "range",
        r.start,
        r.end,
        escapeCsvField(r.name),
        "non_instructional",
      ].join(",")
    );
  }

  for (const o of calendar.day_order_overrides) {
    rows.push(
      [
        "override",
        o.date,
        "",
        escapeCsvField(o.reason),
        o.follows,
      ].join(",")
    );
  }

  return rows.join("\n");
}

export const LLM_CSV_PROMPT = `Convert the attached university academic calendar into a CSV with these exact 5 columns:
type,start_date,end_date,name,details

Rules:
1. Dates MUST be YYYY-MM-DD.
2. Include exactly one "meta" row:
   - start_date = First Instructional Day
   - end_date = Default exam cutoff (CAT-2 cutoff or Last Instructional Day)
   - name = Semester name (e.g. "VIT Bhopal Fall 2027-28")
   - details = "cat1=YYYY-MM-DD;cat2=YYYY-MM-DD;tee=YYYY-MM-DD;avail_sectional=false" (where cat1/cat2 cutoff is the day BEFORE each exam starts, and tee is Last Instructional Day).
3. Include one "holiday" row per holiday:
   - start_date = holiday date, end_date = empty
   - details = "sectional" if marked Sectional Holiday, else "public"
4. Include one "range" row per multi-day exam window or break (e.g. CAT-1, CAT-2, Pongal/Diwali Break):
   - start_date = range start, end_date = range end
   - details = "non_instructional"
5. Include one "override" row for every Remote Learning / compensatory working Saturday or day-order swap:
   - start_date = date, end_date = empty, name = reason (e.g. "Remote Learning")
   - details = Mon | Tue | Wed | Thu | Fri (exact 3-letter weekday order followed)

Output ONLY the raw CSV inside a code block with no commentary.`;
