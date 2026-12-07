# LeaVIT — College Attendance & Leave Planner

A full-stack web app for university students to calculate exact attendance percentages up to any exam cutoff (**CAT-1**, **CAT-2**, **TEE**), simulate planned leaves on an interactive calendar, and stay above the 75% attendance threshold.

## Features

- **Interactive Leave Simulator:** Click or drag across working days on a multi-month calendar to toggle full-day planned leaves, or right-click / switch to **Inspect / Partial** to skip individual subjects, select classes after a specific time (e.g., leaving at 3:00 PM), or mark unplanned holidays.
- **Exam Cutoff Toggles:** Switch between **CAT-1**, **CAT-2**, and **TEE** cutoffs on a single active calendar.
- **Hybrid Attendance Tracking:** Supports both start-of-term calculation (`late_start_offset` + `already_missed`) and mid-semester **Sync Today's VTOP** anchoring (`Attended / Conducted` as of a date).
- **Color-Coded Scorecard:** Green (`≥ 75%`), Yellow (`70%–74.99%`), Red (`< 70%`), with a `74%` / `75%` target toggle for safe leaves remaining.
- **VIT Bhopal Winter 2026-27 Preset:** One-click preset with Remote Learning Saturdays, sectional holiday handling, and exam/break windows.
- **CSV Import / Export & Gemini Vision Parser:** Swap semesters via a 5-column CSV (with a built-in LLM prompt) or upload VTOP timetable / academic calendar screenshots via `/api/parse-image`.
- **Guest Mode + Supabase Sync:** Works immediately in **Guest Mode** (`localStorage`) with zero setup, or syncs across devices with Supabase Auth + PostgreSQL.

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Run locally (Guest Mode):**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

3. **Optional — Enable Supabase & Gemini Vision:**
   - Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `GEMINI_API_KEY`.
   - Run `supabase/schema.sql` in your Supabase SQL Editor.

## Scripts

- `npm run dev` — Start development server
- `npm test` — Run Vitest unit tests
- `npm run build` — Build for production
