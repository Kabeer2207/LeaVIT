"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  TableProperties,
  X,
} from "lucide-react";
import type {
  AttendanceBadgeColor,
  CalendarSummary,
  Subject,
  SubjectAttendanceResult,
} from "@/lib/types";

interface AttendanceScorecardProps {
  summary: CalendarSummary;
  results: SubjectAttendanceResult[];
  subjects: Subject[];
  todayIso: string;
  onUpdateSubjectAnchor: (
    subjectId: string,
    anchor: {
      anchor_date: string | null;
      anchor_conducted: number | null;
      anchor_attended: number | null;
    }
  ) => Promise<void>;
}

const BADGE_STYLES: Record<AttendanceBadgeColor, string> = {
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  yellow: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-rose-50 text-rose-700 border-rose-200",
};

export function AttendanceScorecard({
  summary,
  results,
  subjects,
  todayIso,
  onUpdateSubjectAnchor,
}: AttendanceScorecardProps) {
  const [editingAnchorId, setEditingAnchorId] = useState<string | null>(null);
  const [anchorDate, setAnchorDate] = useState(todayIso);
  const [conductedInput, setConductedInput] = useState("");
  const [attendedInput, setAttendedInput] = useState("");

  const openAnchorEditor = (subject: Subject, res: SubjectAttendanceResult) => {
    setEditingAnchorId(subject.id);
    setAnchorDate(subject.anchor_date || todayIso);
    setConductedInput(
      subject.anchor_conducted != null
        ? String(subject.anchor_conducted)
        : String(res.totalClasses)
    );
    setAttendedInput(
      subject.anchor_attended != null
        ? String(subject.anchor_attended)
        : String(res.attended)
    );
  };

  const safeCount = results.filter((r) => r.exactPercent >= 75).length;
  const warningCount = results.filter(
    (r) => r.exactPercent >= 70 && r.exactPercent < 75
  ).length;
  const dangerCount = results.filter((r) => r.exactPercent < 70).length;

  return (
    <div className="space-y-4">
      {/* Term Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="text-[11px] font-medium text-slate-500">
            Working Days
          </div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
            {summary.totalWorkingDays}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            M:{summary.countsByWeekday.Mon} T:{summary.countsByWeekday.Tue} W:
            {summary.countsByWeekday.Wed} Th:{summary.countsByWeekday.Thu} F:
            {summary.countsByWeekday.Fri}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="text-[11px] font-medium text-slate-500">
            Leaves Missed
          </div>
          <div className="text-xl font-bold text-rose-600 tabular-nums mt-0.5">
            {summary.missedWorkingDays}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            working days off
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="text-[11px] font-medium text-slate-500">
            Subjects Status
          </div>
          <div className="flex items-center gap-2 mt-1 text-xs font-bold tabular-nums">
            <span className="text-emerald-600">{safeCount} OK</span>
            {warningCount > 0 && (
              <span className="text-amber-600">{warningCount} Warn</span>
            )}
            {dangerCount > 0 && (
              <span className="text-rose-600">{dangerCount} Low</span>
            )}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            ≥75% · 70–74% · &lt;70%
          </div>
        </div>
      </div>

      {/* Subject Cards */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Subject Attendance Scorecard
          </h2>
          <span className="text-xs text-slate-500">
            {results.length} {results.length === 1 ? "course" : "courses"}
          </span>
        </div>

        {results.length === 0 ? (
          <div className="rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 p-6 text-center space-y-3">
            <div className="mx-auto h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <TableProperties className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Enter Your Timetable to Get Started
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Your academic calendar is ready. Add your courses manually or
                upload a VTOP timetable screenshot to calculate your 75%
                attendance &amp; safe leaves.
              </p>
            </div>
            <Link
              href="/timetable"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs"
            >
              Add Your Timetable
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {results.map((res) => {
              const subject = subjects.find((s) => s.id === res.subjectId);
              const isEditing = editingAnchorId === res.subjectId;

              return (
                <div
                  key={res.subjectId}
                  className="rounded-xl border border-slate-200 p-3.5 hover:border-slate-300 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900">
                          {res.code}
                        </span>
                        {res.name !== res.code && (
                          <span className="text-xs font-medium text-slate-600">
                            {res.name}
                          </span>
                        )}
                        {res.isAnchored && (
                          <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                            Synced {res.anchorDate}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {subject?.days.join(", ") || "No days"} • Attended{" "}
                        <strong className="text-slate-800 tabular-nums">
                          {res.attended}/{res.totalClasses}
                        </strong>{" "}
                        • Planned Missed:{" "}
                        <strong className="text-slate-800 tabular-nums">
                          {res.plannedMissed}
                        </strong>
                        {res.alreadyMissed > 0 && (
                          <>
                            {" "}
                            • Past Missed:{" "}
                            <strong className="text-slate-800 tabular-nums">
                              {res.alreadyMissed}
                            </strong>
                          </>
                        )}
                      </div>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-sm font-bold tabular-nums shrink-0 ${
                        BADGE_STYLES[res.badgeColor]
                      }`}
                    >
                      {res.badgeColor === "green" && (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {res.badgeColor === "yellow" && (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {res.badgeColor === "red" && (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      )}
                      {res.exactPercent.toFixed(2)}%
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        res.remainingSafeLeaves >= 0
                          ? "text-emerald-700"
                          : "text-rose-600"
                      }`}
                    >
                      {res.remainingSafeLeaves >= 0
                        ? `${res.remainingSafeLeaves} safe ${
                            res.remainingSafeLeaves === 1 ? "leave" : "leaves"
                          } left (target ${res.targetPercent}%)`
                        : `${Math.abs(res.remainingSafeLeaves)} classes short of ${
                            res.targetPercent
                          }%`}
                    </span>

                    {subject && !isEditing && (
                      <button
                        type="button"
                        onClick={() => openAnchorEditor(subject, res)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Sync Today&apos;s VTOP
                      </button>
                    )}
                  </div>

                  {/* Inline Today's VTOP Anchor Editor */}
                  {subject && isEditing && (
                    <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-700">
                          Sync Current Attendance (Hybrid Mode A)
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingAnchorId(null)}
                          className="text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <label className="block">
                          <span className="text-[10px] text-slate-500">
                            As of Date
                          </span>
                          <input
                            type="date"
                            value={anchorDate}
                            onChange={(e) => setAnchorDate(e.target.value)}
                            className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-slate-500">
                            Attended
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={attendedInput}
                            onChange={(e) => setAttendedInput(e.target.value)}
                            className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-slate-500">
                            Conducted
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={conductedInput}
                            onChange={(e) => setConductedInput(e.target.value)}
                            className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                          />
                        </label>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        {subject.anchor_date && (
                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateSubjectAnchor(subject.id, {
                                anchor_date: null,
                                anchor_conducted: null,
                                anchor_attended: null,
                              });
                              setEditingAnchorId(null);
                            }}
                            className="text-[11px] font-medium text-rose-600 hover:underline cursor-pointer"
                          >
                            Clear Sync
                          </button>
                        )}
                        <div className="flex items-center gap-2 ml-auto">
                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateSubjectAnchor(subject.id, {
                                anchor_date: anchorDate,
                                anchor_conducted: Math.max(
                                  0,
                                  Number(conductedInput) || 0
                                ),
                                anchor_attended: Math.max(
                                  0,
                                  Number(attendedInput) || 0
                                ),
                              });
                              setEditingAnchorId(null);
                            }}
                            className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                          >
                            Save Sync
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
