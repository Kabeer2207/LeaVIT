"use client";

import React, { useState } from "react";
import {
  CalendarCheck2,
  RotateCcw,
  Sparkles,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { useAppData } from "@/components/AppDataProvider";
import { AttendanceScorecard } from "@/components/AttendanceScorecard";
import { InteractiveCalendar } from "@/components/InteractiveCalendar";
import type { ExamKey } from "@/lib/types";

export default function DashboardPage() {
  const {
    state,
    loading,
    summary,
    results,
    todayIso,
    targetOverride,
    setTargetThreshold,
    loadPreset,
    switchExam,
    toggleSectionalHolidays,
    toggleFullDayLeave,
    setPartialLeave,
    removeLeave,
    batchToggleLeaves,
    toggleUnplannedHoliday,
    updateSubjects,
  } = useAppData();

  const activeTarget = targetOverride ?? state.subjects[0]?.target_percent ?? 75;
  const [customInput, setCustomInput] = useState<string>(
    activeTarget !== 75 ? String(activeTarget) : "74"
  );
  const [customMode, setCustomMode] = useState<boolean>(activeTarget !== 75);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500">
        Loading your attendance planner...
      </div>
    );
  }

  if (!state.calendar || !summary) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs my-12">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
          <CalendarCheck2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Welcome to LeaVIT
        </h1>
        <p className="text-sm text-slate-600 mt-2">
          Load the pre-configured VIT Bhopal Winter 2026-27 academic calendar
          and sample timetable in one click, or configure your own in Calendar
          &amp; Timetable.
        </p>
        <button
          type="button"
          onClick={() => void loadPreset()}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          Load VIT Bhopal Winter 2026-27 Preset
        </button>
      </div>
    );
  }

  const cal = state.calendar;
  const cutoffs = cal.exam_cutoffs ?? {
    cat1: "2026-12-14",
    cat2: "2027-02-04",
    tee: "2027-03-09",
  };

  const examOptions: Array<{
    key: Exclude<ExamKey, "custom">;
    label: string;
    date: string;
  }> = [
    { key: "cat1", label: "CAT-1", date: cutoffs.cat1 },
    { key: "cat2", label: "CAT-2", date: cutoffs.cat2 },
    { key: "tee", label: "TEE", date: cutoffs.tee },
  ];

  const handleUpdateAnchor = async (
    subjectId: string,
    anchor: {
      anchor_date: string | null;
      anchor_conducted: number | null;
      anchor_attended: number | null;
    }
  ) => {
    const next = state.subjects.map((s) =>
      s.id === subjectId ? { ...s, ...anchor } : s
    );
    await updateSubjects(next);
  };

  return (
    <div className="space-y-5">
      {/* Top Control Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-bold text-slate-900">{cal.name}</h1>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
              {cal.start_date} → {cal.cutoff_date}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Switch exam cutoff, adjust target threshold, or click working days
            below to simulate leaves.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Exam Cutoff Segmented Toggle */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
            {examOptions.map((opt) => {
              const isSelected =
                cal.active_exam === opt.key ||
                (!cal.active_exam && cal.cutoff_date === opt.date);
              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={!opt.date}
                  onClick={() => void switchExam(opt.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                  title={`Cutoff: ${opt.date}`}
                >
                  {opt.label}{" "}
                  <span className="opacity-75 font-normal">
                    ({opt.date.slice(5)})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Target Threshold: 75% or Custom */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                setCustomMode(false);
                void setTargetThreshold(75);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                !customMode && activeTarget === 75
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              75% Target
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomMode(true);
                const val = Number(customInput);
                if (!Number.isNaN(val) && val >= 1 && val <= 100) {
                  void setTargetThreshold(val);
                }
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                customMode || activeTarget !== 75
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Custom
            </button>
            {(customMode || activeTarget !== 75) && (
              <div className="flex items-center gap-0.5 pr-1.5">
                <input
                  type="number"
                  min={1}
                  max={100}
                  step="0.5"
                  value={customInput}
                  onChange={(e) => {
                    setCustomInput(e.target.value);
                    const val = Number(e.target.value);
                    if (!Number.isNaN(val) && val >= 1 && val <= 100) {
                      void setTargetThreshold(val);
                    }
                  }}
                  aria-label="Custom target percentage"
                  className="w-14 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-900 tabular-nums"
                />
                <span className="text-xs font-semibold text-slate-500">%</span>
              </div>
            )}
          </div>

          {/* Avail Sectional Holidays Toggle */}
          <button
            type="button"
            onClick={() => void toggleSectionalHolidays()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              cal.avail_sectional_holidays
                ? "border-teal-300 bg-teal-50 text-teal-800"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
            title="Sectional holidays are NOT granted to everyone by default"
          >
            {cal.avail_sectional_holidays ? (
              <ToggleRight className="h-4 w-4 text-teal-600" />
            ) : (
              <ToggleLeft className="h-4 w-4 text-slate-400" />
            )}
            Sectional Holidays: {cal.avail_sectional_holidays ? "On" : "Off"}
          </button>

          {/* Load Preset */}
          <button
            type="button"
            onClick={() => void loadPreset()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            title="Reset to VIT Bhopal Winter 2026-27 preset"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Load Winter 2026-27 Preset
          </button>
        </div>
      </div>

      {/* Main Split View: Calendar + Scorecard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <InteractiveCalendar
            calendar={cal}
            summary={summary}
            subjects={state.subjects}
            plannedLeaves={state.plannedLeaves}
            todayIso={todayIso}
            onToggleFullDayLeave={toggleFullDayLeave}
            onSetPartialLeave={setPartialLeave}
            onRemoveLeave={removeLeave}
            onBatchToggleLeaves={batchToggleLeaves}
            onToggleUnplannedHoliday={toggleUnplannedHoliday}
          />
        </div>

        <div className="lg:col-span-5">
          <AttendanceScorecard
            summary={summary}
            results={results}
            subjects={state.subjects}
            todayIso={todayIso}
            onUpdateSubjectAnchor={handleUpdateAnchor}
          />
        </div>
      </div>
    </div>
  );
}
