"use client";

import React, { useMemo, useState } from "react";
import {
  Ban,
  CalendarCheck,
  Clock,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { getSubjectsForWeekday } from "@/lib/attendance";
import type {
  PlannedLeave,
  ResolvedDay,
  Subject,
} from "@/lib/types";

interface DayInspectorModalProps {
  date: string;
  resolved: ResolvedDay;
  subjects: Subject[];
  existingLeave?: PlannedLeave;
  onClose: () => void;
  onToggleFullDay: () => Promise<void>;
  onSavePartialLeave: (
    subjectCodes: string[],
    note?: string
  ) => Promise<void>;
  onClearLeave: () => Promise<void>;
  onToggleUnplannedHoliday: (name?: string) => Promise<void>;
}

export function DayInspectorModal({
  date,
  resolved,
  subjects,
  existingLeave,
  onClose,
  onToggleFullDay,
  onSavePartialLeave,
  onClearLeave,
  onToggleUnplannedHoliday,
}: DayInspectorModalProps) {
  const scheduledSubjects = useMemo(
    () => getSubjectsForWeekday(subjects, resolved.effectiveWeekday),
    [subjects, resolved.effectiveWeekday]
  );

  const initialSelected = useMemo(() => {
    if (!existingLeave) return new Set<string>();
    if (!existingLeave.subject_codes || existingLeave.subject_codes.length === 0) {
      return new Set(scheduledSubjects.map((s) => s.code));
    }
    return new Set(existingLeave.subject_codes);
  }, [existingLeave, scheduledSubjects]);

  const [selectedCodes, setSelectedCodes] =
    useState<Set<string>>(initialSelected);
  const [leaveNote, setLeaveNote] = useState(existingLeave?.note ?? "");
  const [leaveAfterTime, setLeaveAfterTime] = useState("15:00");
  const [holidayName, setHolidayName] = useState(
    resolved.status === "holiday" ? resolved.label ?? "Unplanned Holiday" : "Unplanned Govt Holiday"
  );

  const hasSlotsWithTime = useMemo(
    () =>
      scheduledSubjects.some((s) =>
        s.slots?.some(
          (sl) => sl.day === resolved.effectiveWeekday && Boolean(sl.startTime)
        )
      ),
    [scheduledSubjects, resolved.effectiveWeekday]
  );

  const getSlotForDay = (subject: Subject) =>
    subject.slots?.find((sl) => sl.day === resolved.effectiveWeekday);

  const handleToggleSubject = (code: string) => {
    const next = new Set(selectedCodes);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    setSelectedCodes(next);
  };

  const handleSelectAfterTime = () => {
    const next = new Set<string>();
    for (const subj of scheduledSubjects) {
      const slot = getSlotForDay(subj);
      if (slot?.startTime && slot.startTime >= leaveAfterTime) {
        next.add(subj.code);
      }
    }
    setSelectedCodes(next);
    if (!leaveNote) {
      setLeaveNote(`Leaving at ${leaveAfterTime}`);
    }
  };

  const handleApplyPartial = async () => {
    if (selectedCodes.size === 0) {
      await onClearLeave();
    } else if (selectedCodes.size === scheduledSubjects.length) {
      await onToggleFullDay();
    } else {
      await onSavePartialLeave(Array.from(selectedCodes), leaveNote.trim() || undefined);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">{date}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {resolved.calendarWeekday} •{" "}
              {resolved.isWorking
                ? resolved.status === "override"
                  ? `Remote Learning (${resolved.effectiveWeekday} order)`
                  : `Working Day (${resolved.effectiveWeekday} schedule)`
                : resolved.label || "Non-working day"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {resolved.isWorking ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onToggleFullDay();
                    onClose();
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    existingLeave &&
                    (!existingLeave.subject_codes ||
                      existingLeave.subject_codes.length === 0)
                      ? "bg-rose-600 text-white hover:bg-rose-700"
                      : "bg-indigo-600 text-white hover:bg-indigo-700"
                  }`}
                >
                  <CalendarCheck className="h-3.5 w-3.5" />
                  {existingLeave &&
                  (!existingLeave.subject_codes ||
                    existingLeave.subject_codes.length === 0)
                    ? "Remove Full-Day Leave"
                    : "Mark Full-Day Leave"}
                </button>

                {existingLeave && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearLeave();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Leave
                  </button>
                )}
              </div>

              {/* Leave after time helper */}
              {hasSlotsWithTime && (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-indigo-900">
                    <Clock className="h-4 w-4 text-indigo-600" />
                    <span className="font-medium">Leaving early? Skip classes starting ≥</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={leaveAfterTime}
                      onChange={(e) => setLeaveAfterTime(e.target.value)}
                      className="rounded-md border border-indigo-200 bg-white px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSelectAfterTime}
                      className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <Sparkles className="h-3 w-3" />
                      Select
                    </button>
                  </div>
                </div>
              )}

              {/* Per-subject checkboxes */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                  Partial-Day / Individual Subjects ({scheduledSubjects.length})
                </div>
                {scheduledSubjects.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No subjects scheduled on {resolved.effectiveWeekday}.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {scheduledSubjects.map((subj) => {
                      const slot = getSlotForDay(subj);
                      const checked = selectedCodes.has(subj.code);
                      return (
                        <label
                          key={subj.id}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm cursor-pointer transition-colors ${
                            checked
                              ? "border-amber-300 bg-amber-50/80"
                              : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleSubject(subj.code)}
                              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                            />
                            <div>
                              <span className="font-semibold text-slate-900">
                                {subj.code}
                              </span>{" "}
                              <span className="text-slate-600">
                                {subj.name !== subj.code ? `· ${subj.name}` : ""}
                              </span>
                            </div>
                          </div>
                          {slot?.startTime && (
                            <span className="text-xs font-medium text-slate-500 tabular-nums">
                              {slot.startTime}
                              {slot.endTime ? `–${slot.endTime}` : ""}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}

                {scheduledSubjects.length > 0 && (
                  <div className="mt-3 space-y-2.5">
                    <input
                      type="text"
                      value={leaveNote}
                      onChange={(e) => setLeaveNote(e.target.value)}
                      placeholder="Optional note (e.g. Leaving at 3 PM)"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleApplyPartial()}
                      className="w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      Save Subject Leave Selection ({selectedCodes.size}/
                      {scheduledSubjects.length})
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
              This date is currently <strong>non-working</strong> ({resolved.label || resolved.status}). Planned leaves on non-working days do not count as missed classes.
            </div>
          )}

          {/* Unplanned Holiday / Non-Working Day Toggle */}
          {resolved.status !== "weekend" &&
            resolved.status !== "non_instructional" && (
              <div className="border-t border-slate-100 pt-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                  Unplanned Holiday / Non-Working Override
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {resolved.status !== "holiday" && (
                    <input
                      type="text"
                      value={holidayName}
                      onChange={(e) => setHolidayName(e.target.value)}
                      placeholder="Holiday reason (e.g. Govt Holiday)"
                      className="flex-1 min-w-[180px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                    />
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await onToggleUnplannedHoliday(holidayName);
                      onClose();
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      resolved.status === "holiday"
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    }`}
                  >
                    <Ban className="h-3.5 w-3.5" />
                    {resolved.status === "holiday"
                      ? "Restore as Working Day"
                      : "Mark Day as Non-Working"}
                  </button>
                </div>
              </div>
            )}
        </div>
      </div>
    </div>
  );
}
