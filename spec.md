# Project Specification: College Attendance & Leave Planner

## 1. Goal
Build a full-stack web application that lets university students calculate exact attendance percentages up to any exam cutoff date (e.g., CAT-1, CAT-2, TEE), simulate taking specific dates off on an interactive calendar, edit their weekly timetable and academic calendar, and upload screenshots of academic calendars or VTOP timetables to auto-populate data via the Gemini API.

## 2. Tech Stack
- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Auth & Database:** Supabase (Supabase Auth with Google/Email login + PostgreSQL with Row Level Security so each user only accesses their own data)
- **Date Utilities:** `date-fns` and `react-day-picker`
- **AI Vision Parsing:** `@google/genai` SDK (`gemini-2.5-flash`) called exclusively from Next.js server-side Route Handlers (`/api/parse-image`) using Structured JSON Outputs (`responseSchema`).
- **Deployment Target:** Vercel

## 3. Core Database Schema (Supabase / PostgreSQL)
Each authenticated user owns their own persistent records:

1. **`calendars`**
   - `id` (uuid, PK), `user_id` (uuid, FK -> auth.users), `name` (text, e.g. "Winter 2026-27")
   - `start_date` (date, e.g. `2026-11-16`)
   - `cutoff_date` (date, e.g. `2027-02-04`)
   - `avail_sectional_holidays` (boolean, default `false`)
   - `holidays` (jsonb array: `{ date: "YYYY-MM-DD", name: string, isSectional: boolean }[]`)
   - `non_instructional_ranges` (jsonb array: `{ start: "YYYY-MM-DD", end: "YYYY-MM-DD", name: string }[]`)
   - `day_order_overrides` (jsonb array: `{ date: "YYYY-MM-DD", follows: "Mon"|"Tue"|"Wed"|"Thu"|"Fri", reason: string }[]`)

2. **`subjects`**
   - `id` (uuid, PK), `user_id` (uuid, FK), `calendar_id` (uuid, FK)
   - `code` (text, e.g. "CSA3006")
   - `name` (text, e.g. "DM")
   - `days` (text[], subset of `["Mon", "Tue", "Wed", "Thu", "Fri"]`)
   - `late_start_offset` (integer, default `0` — classes missed at term start because the course began later)
   - `already_missed` (integer, default `0` — past absences already recorded)
   - `target_percent` (numeric, default `75` — editable per user, e.g., 74% or 75%)

3. **`planned_leaves`**
   - `id` (uuid, PK), `user_id` (uuid, FK), `calendar_id` (uuid, FK)
   - `leave_date` (date, unique per user + calendar)
   - `note` (text, optional)

## 4. Deterministic Attendance Calculation Engine (`lib/attendance.ts`)
Must be a pure, unit-tested TypeScript module with zero UI dependencies.

### Day-Order Resolution Rules (for each date from `start_date` to `cutoff_date` inclusive):
1. Check `day_order_overrides`: if the date matches (e.g., a Remote Learning Saturday following Friday order), count it as that overridden weekday.
2. Else if the date is Saturday or Sunday -> **Non-working**.
3. Else if the date falls inside any `non_instructional_ranges` (e.g., CAT-1 exams, Pongal Break) -> **Non-working**.
4. Else if the date is in `holidays`:
   - If `isSectional === true` and `avail_sectional_holidays === false` -> **Working day** (normal weekday).
   - Otherwise -> **Non-working**.
5. Else -> **Working day** (normal weekday).

### Per-Subject Calculations:
- `scheduledClasses` = count of working days matching `subject.days`
- `totalClasses` = `Math.max(0, scheduledClasses - subject.late_start_offset)`
- `plannedMissed` = count of working days in `planned_leaves` matching `subject.days`
- `totalMissed` = `subject.already_missed + plannedMissed`
- `attended` = `Math.max(0, totalClasses - totalMissed)`
- `exactPercent` = `totalClasses > 0 ? (attended / totalClasses) * 100 : 100`
- `minRequiredToAttend` = `Math.ceil((targetPercent / 100) * totalClasses)`
- `maxTotalLeavesAllowed` = `totalClasses - minRequiredToAttend`
- `remainingSafeLeaves` = `maxTotalLeavesAllowed - totalMissed`

## 5. Screenshot-to-Data API (`/api/parse-image`)
- Accepts `multipart/form-data` with an image file and `mode: "calendar" | "timetable"`.
- Requires an authenticated Supabase session.
- Sends the image to `gemini-2.5-flash` with a strict `responseSchema`:
  - **`calendar` mode:** Extracts `start_date`, `cutoff_date`, `holidays` (flagging sectional holidays), `non_instructional_ranges`, and `day_order_overrides` (like Remote Learning Saturdays).
  - **`timetable` mode:** Extracts an array of subjects with `code`, `name`, and `days` (`["Mon", "Wed", "Fri"]`, etc.).
- **Mandatory Human-in-the-Loop Review Modal:** Never write AI-parsed data straight to the database. Display the extracted entries in an editable preview modal so the user can fix any misread dates/slots before clicking **Save to Database**.

## 6. Default Seed / Preset Data (for Testing & Onboarding)
Provide a one-click **"Load VIT Bhopal Winter 2026-27 Preset"** button for new users with:
- **Range:** `2026-11-16` to `2027-02-04`, `avail_sectional_holidays: false`
- **Holidays:** `2026-11-24` (Guru Nanak Jayanti, sectional), `2026-12-25` (Christmas), `2027-01-01` (New Year), `2027-01-26` (Republic Day)
- **Non-Instructional Ranges:** `2026-12-15` to `2026-12-23` (CAT-1), `2027-01-11` to `2027-01-15` (Pongal Break)
- **Day Order Overrides:** `2026-11-21` -> `Fri` (Remote Learning), `2026-12-12` -> `Fri` (Remote Learning)
- **Sample Timetable:**
  - `CSA3006 (DM)`: Mon, Wed, Fri (`late_start_offset: 2`)
  - `CSA4008 (AML)`: Mon, Wed, Fri (`late_start_offset: 0`)
  - `CSA4002 (ANN)`: Mon, Wed, Fri (`late_start_offset: 0`)
  - `CSA4028 (NLP)`: Mon, Tue, Thu (`late_start_offset: 0`)
  - `CSA3007 (DL)`: Tue, Thu, Fri (`late_start_offset: 0`)
  - `CSE3016 (AWS)`: Mon, Tue, Thu (`late_start_offset: 2`)
  - `PLA1006 (PLA)`: Tue (`late_start_offset: 0`)

## 7. Required UI Screens
1. **Auth Page (`/login`):** Clean email/password + Google OAuth sign-in via Supabase.
2. **Main Dashboard (`/`):**
   - Interactive multi-month calendar where holidays, exam windows, and remote Saturdays are color-coded/badged.
   - Click individual dates or drag a date range to toggle **Planned Leaves** (auto-saved to Supabase).
   - Live attendance scorecard beside the calendar showing each subject's `Attended / Total`, `Exact %`, `Planned Missed`, and `Safe Leaves Left` with color badges (Green >= 75%, Amber 74–74.99%, Red < 74%).
   - Quick toggle for target threshold (`74%` vs `75%`) and `Avail Sectional Holidays`.
3. **Timetable Editor (`/timetable`):** Add, edit, or delete subjects, toggle Mon–Fri days, adjust `late_start_offset` and `already_missed`, or upload a VTOP timetable screenshot.
4. **Calendar Manager (`/calendar`):** Edit start/cutoff dates, toggle/add ad-hoc holidays (e.g., marking a specific Friday as non-working), manage remote Saturday overrides, or upload an academic calendar screenshot.

## 8. Constraints & Verification Criteria
- Never expose `GEMINI_API_KEY` or Supabase service role keys to the client bundle.
- Use timezone-safe `YYYY-MM-DD` string comparisons (never rely on local browser `Date` timezone offsets for day math).
- **Automated Verification:** Write Vitest unit tests for `lib/attendance.ts` verifying the Winter 2026-27 preset produces:
  - Total working days = 46 (Mon: 10, Tue: 8, Wed: 9, Thu: 10, Fri: 9).
  - Planned leave from `2027-01-09` to `2027-01-30` misses exactly 9 working days (Mon: 2, Tue: 1, Wed: 2, Thu: 2, Fri: 2) and yields `76.92%` (20/26) for `CSA3006 (DM)` and `87.50%` (7/8) for `PLA1006 (PLA)`.
- Run `npm test` and `npm run build` before finishing.