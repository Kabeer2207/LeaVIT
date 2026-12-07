"use client";

import React, { useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import { WEEKDAYS, type CalendarConfig, type Subject, type Weekday } from "@/lib/types";

export interface ParsedCalendarDraft {
  name?: string;
  start_date?: string;
  cutoff_date?: string;
  exam_cutoffs?: { cat1?: string; cat2?: string; tee?: string };
  avail_sectional_holidays?: boolean;
  holidays: Array<{ date: string; name: string; isSectional: boolean }>;
  non_instructional_ranges: Array<{ start: string; end: string; name: string }>;
  day_order_overrides: Array<{ date: string; follows: Weekday; reason: string }>;
}

export interface ParsedTimetableDraft {
  subjects: Array<Omit<Subject, "id" | "calendar_id">>;
}

interface TimetableReviewModalProps {
  initial: ParsedTimetableDraft;
  onClose: () => void;
  onSave: (
    subjects: Array<Omit<Subject, "id" | "calendar_id">>,
    strategy: "replace" | "merge"
  ) => Promise<void>;
}

export function TimetableReviewModal({
  initial,
  onClose,
  onSave,
}: TimetableReviewModalProps) {
  const [rows, setRows] = useState(initial.subjects);
  const [strategy, setStrategy] = useState<"replace" | "merge">("replace");
  const [saving, setSaving] = useState(false);

  const toggleDay = (idx: number, day: Weekday) => {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const exists = row.days.includes(day);
        const days = exists
          ? row.days.filter((d) => d !== day)
          : [...row.days, day].sort(
              (a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b)
            );
        return { ...row, days };
      })
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Review Extracted Timetable
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verify course codes, names, and weekdays before saving.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          {rows.map((row, idx) => (
            <div
              key={`${row.code}-${idx}`}
              className="rounded-xl border border-slate-200 p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={row.code}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, code: e.target.value.toUpperCase() } : r
                      )
                    )
                  }
                  placeholder="Code"
                  className="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
                />
                <input
                  type="text"
                  value={row.name}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, name: e.target.value } : r
                      )
                    )
                  }
                  placeholder="Short name (e.g. DM)"
                  className="flex-1 min-w-[160px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {WEEKDAYS.map((day) => {
                    const active = row.days.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(idx, day)}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          active
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                {row.slots && row.slots.length > 0 && (
                  <div className="text-[11px] text-slate-500">
                    Slots:{" "}
                    {row.slots
                      .map(
                        (s) =>
                          `${s.day}${s.startTime ? ` ${s.startTime}` : ""}`
                      )
                      .join(", ")}
                  </div>
                )}
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() =>
              setRows((prev) => [
                ...prev,
                {
                  code: "NEW101",
                  name: "New Subject",
                  days: ["Mon", "Wed"],
                  late_start_offset: 0,
                  already_missed: 0,
                  target_percent: 75,
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Row
          </button>
        </div>

        <div className="border-t border-slate-100 px-5 py-3.5 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={strategy === "replace"}
                onChange={() => setStrategy("replace")}
              />
              Replace existing timetable
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={strategy === "merge"}
                onChange={() => setStrategy("merge")}
              />
              Merge by course code
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSave(rows, strategy);
                  onClose();
                } finally {
                  setSaving(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Save to Database
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface CalendarReviewModalProps {
  title: string;
  initial: ParsedCalendarDraft;
  currentCalendar: CalendarConfig;
  onClose: () => void;
  onSave: (draft: ParsedCalendarDraft, strategy: "replace" | "merge") => Promise<void>;
}

export function CalendarReviewModal({
  title,
  initial,
  currentCalendar,
  onClose,
  onSave,
}: CalendarReviewModalProps) {
  const [draft, setDraft] = useState<ParsedCalendarDraft>({
    name: initial.name || currentCalendar.name,
    start_date: initial.start_date || currentCalendar.start_date,
    cutoff_date: initial.cutoff_date || currentCalendar.cutoff_date,
    exam_cutoffs: initial.exam_cutoffs ?? currentCalendar.exam_cutoffs,
    avail_sectional_holidays:
      initial.avail_sectional_holidays ?? currentCalendar.avail_sectional_holidays,
    holidays: initial.holidays ?? [],
    non_instructional_ranges: initial.non_instructional_ranges ?? [],
    day_order_overrides: initial.day_order_overrides ?? [],
  });
  const [strategy, setStrategy] = useState<"replace" | "merge">("replace");
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Review extracted dates, holidays, exam breaks, and remote Saturdays before saving.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="font-semibold text-slate-700">Semester Name</span>
              <input
                type="text"
                value={draft.name ?? ""}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-700">Start Date</span>
              <input
                type="date"
                value={draft.start_date ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, start_date: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-700">Default Cutoff</span>
              <input
                type="date"
                value={draft.cutoff_date ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, cutoff_date: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
              />
            </label>
          </div>

          <div>
            <div className="font-bold text-slate-800 mb-2">
              Holidays ({draft.holidays.length})
            </div>
            <div className="space-y-1.5">
              {draft.holidays.map((h, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={h.date}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        holidays: draft.holidays.map((item, i) =>
                          i === idx ? { ...item, date: e.target.value } : item
                        ),
                      })
                    }
                    className="rounded border border-slate-200 px-2 py-1"
                  />
                  <input
                    type="text"
                    value={h.name}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        holidays: draft.holidays.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                        ),
                      })
                    }
                    className="flex-1 min-w-[140px] rounded border border-slate-200 px-2 py-1"
                  />
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={h.isSectional}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          holidays: draft.holidays.map((item, i) =>
                            i === idx
                              ? { ...item, isSectional: e.target.checked }
                              : item
                          ),
                        })
                      }
                    />
                    Sectional
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        holidays: draft.holidays.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-rose-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="font-bold text-slate-800 mb-2">
              Non-Instructional Ranges ({draft.non_instructional_ranges.length})
            </div>
            <div className="space-y-1.5">
              {draft.non_instructional_ranges.map((r, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={r.start}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        non_instructional_ranges:
                          draft.non_instructional_ranges.map((item, i) =>
                            i === idx ? { ...item, start: e.target.value } : item
                          ),
                      })
                    }
                    className="rounded border border-slate-200 px-2 py-1"
                  />
                  <span>to</span>
                  <input
                    type="date"
                    value={r.end}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        non_instructional_ranges:
                          draft.non_instructional_ranges.map((item, i) =>
                            i === idx ? { ...item, end: e.target.value } : item
                          ),
                      })
                    }
                    className="rounded border border-slate-200 px-2 py-1"
                  />
                  <input
                    type="text"
                    value={r.name}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        non_instructional_ranges:
                          draft.non_instructional_ranges.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          ),
                      })
                    }
                    className="flex-1 min-w-[140px] rounded border border-slate-200 px-2 py-1"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        non_instructional_ranges:
                          draft.non_instructional_ranges.filter(
                            (_, i) => i !== idx
                          ),
                      })
                    }
                    className="text-rose-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="font-bold text-slate-800 mb-2">
              Day-Order Overrides ({draft.day_order_overrides.length})
            </div>
            <div className="space-y-1.5">
              {draft.day_order_overrides.map((o, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={o.date}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        day_order_overrides: draft.day_order_overrides.map(
                          (item, i) =>
                            i === idx ? { ...item, date: e.target.value } : item
                        ),
                      })
                    }
                    className="rounded border border-slate-200 px-2 py-1"
                  />
                  <select
                    value={o.follows}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        day_order_overrides: draft.day_order_overrides.map(
                          (item, i) =>
                            i === idx
                              ? { ...item, follows: e.target.value as Weekday }
                              : item
                        ),
                      })
                    }
                    className="rounded border border-slate-200 px-2 py-1"
                  >
                    {WEEKDAYS.map((w) => (
                      <option key={w} value={w}>
                        Follows {w}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={o.reason}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        day_order_overrides: draft.day_order_overrides.map(
                          (item, i) =>
                            i === idx ? { ...item, reason: e.target.value } : item
                        ),
                      })
                    }
                    className="flex-1 min-w-[140px] rounded border border-slate-200 px-2 py-1"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        day_order_overrides: draft.day_order_overrides.filter(
                          (_, i) => i !== idx
                        ),
                      })
                    }
                    className="text-rose-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 px-5 py-3.5 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={strategy === "replace"}
                onChange={() => setStrategy("replace")}
              />
              Replace current calendar rules
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={strategy === "merge"}
                onChange={() => setStrategy("merge")}
              />
              Merge with current calendar
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSave(draft, strategy);
                  onClose();
                } finally {
                  setSaving(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Save to Database
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
