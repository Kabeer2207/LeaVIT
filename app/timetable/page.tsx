"use client";

import React, { useState } from "react";
import {
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { useAppData } from "@/components/AppDataProvider";
import {
  TimetableReviewModal,
  type ParsedTimetableDraft,
} from "@/components/ParseReviewModal";
import { WEEKDAYS, type ClassSlot, type Subject, type Weekday } from "@/lib/types";

export default function TimetablePage() {
  const { state, loading, todayIso, updateSubjects, loadPreset } = useAppData();
  const [draftSubjects, setDraftSubjects] = useState<Subject[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [parsedModalData, setParsedModalData] =
    useState<ParsedTimetableDraft | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const subjects = draftSubjects ?? state.subjects;

  const setSubjectsLocal = (updater: (prev: Subject[]) => Subject[]) => {
    setSavedNotice(false);
    setDraftSubjects(updater(subjects));
  };

  const handleAddSubject = () => {
    setSubjectsLocal((prev) => [
      ...prev,
      {
        id: `subj-${Date.now()}`,
        calendar_id: state.calendar?.id ?? "",
        code: "NEW1001",
        name: "New Course",
        days: ["Mon", "Wed"],
        slots: [],
        late_start_offset: 0,
        already_missed: 0,
        target_percent: 75,
      },
    ]);
  };

  const handleToggleDay = (id: string, day: Weekday) => {
    setSubjectsLocal((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const exists = s.days.includes(day);
        const days = exists
          ? s.days.filter((d) => d !== day)
          : [...s.days, day].sort(
              (a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b)
            );
        return { ...s, days };
      })
    );
  };

  const handleSetSlotTime = (id: string, day: Weekday, startTime: string) => {
    setSubjectsLocal((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const existing = s.slots ?? [];
        const other = existing.filter((sl) => sl.day !== day);
        const nextSlots: ClassSlot[] = startTime
          ? [...other, { day, startTime }]
          : other;
        return { ...s, slots: nextSlots };
      })
    );
  };

  const handleSaveAll = async () => {
    await updateSubjects(subjects);
    setDraftSubjects(null);
    setSavedNotice(true);
  };

  const handleUploadScreenshot = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", "timetable");

      const res = await fetch("/api/parse-image", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to parse timetable screenshot.");
      }

      const rawSubjects = (json.data?.subjects ?? []) as Array<{
        code: string;
        name: string;
        days: string[];
        slots?: ClassSlot[];
      }>;

      setParsedModalData({
        subjects: rawSubjects.map((s) => ({
          code: s.code,
          name: s.name || s.code,
          days: (s.days ?? []).filter((d): d is Weekday =>
            WEEKDAYS.includes(d as Weekday)
          ),
          slots: s.slots ?? [],
          late_start_offset: 0,
          already_missed: 0,
          target_percent: 75,
        })),
      });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Upload failed."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleApplyReviewedTimetable = async (
    reviewed: Array<Omit<Subject, "id" | "calendar_id">>,
    strategy: "replace" | "merge"
  ) => {
    const calId = state.calendar?.id ?? "";
    const normalized: Subject[] = reviewed.map((r, i) => ({
      ...r,
      id: `parsed-${Date.now()}-${i}`,
      calendar_id: calId,
    }));

    let finalSubjects: Subject[];
    if (strategy === "replace") {
      finalSubjects = normalized;
    } else {
      const byCode = new Map<string, Subject>();
      for (const s of subjects) byCode.set(s.code, s);
      for (const s of normalized) {
        const existing = byCode.get(s.code);
        byCode.set(
          s.code,
          existing
            ? {
                ...existing,
                name: s.name || existing.name,
                days: s.days,
                slots: s.slots ?? existing.slots,
              }
            : s
        );
      }
      finalSubjects = Array.from(byCode.values());
    }

    await updateSubjects(finalSubjects);
    setDraftSubjects(null);
    setSavedNotice(true);
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-sm text-slate-500">
        Loading timetable...
      </div>
    );
  }

  if (!state.calendar) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600 mb-4">
          No active calendar found. Load the Winter 2026-27 preset first.
        </p>
        <button
          type="button"
          onClick={() => void loadPreset()}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          Load VIT Bhopal Winter 2026-27 Preset
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Timetable Editor</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Edit subjects, Mon–Fri days, start times (for partial-day leaves),
            late-start offsets, past absences, or upload a VTOP timetable
            screenshot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Parsing VTOP..." : "Upload VTOP Screenshot"}
            <input
              type="file"
              accept="image/*"
              onChange={handleUploadScreenshot}
              disabled={uploading}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleAddSubject}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Subject
          </button>

          <button
            type="button"
            onClick={() => void handleSaveAll()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            Save Timetable
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {uploadError}
        </div>
      )}

      {savedNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          Timetable saved! Calculations updated on Dashboard.
        </div>
      )}

      <div className="space-y-3">
        {subjects.length === 0 && (
          <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 p-8 text-center space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Your timetable is empty
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Add your courses one by one using <strong>Add Subject</strong>, or
              upload your VTOP weekly timetable screenshot to auto-fill them.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleAddSubject}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Your First Subject
              </button>
            </div>
          </div>
        )}
        {subjects.map((subj) => {
          const isAnchored =
            Boolean(subj.anchor_date) &&
            subj.anchor_conducted != null &&
            subj.anchor_attended != null;

          return (
            <div
              key={subj.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={subj.code}
                  onChange={(e) =>
                    setSubjectsLocal((prev) =>
                      prev.map((s) =>
                        s.id === subj.id
                          ? { ...s, code: e.target.value.toUpperCase() }
                          : s
                      )
                    )
                  }
                  placeholder="Code"
                  className="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-bold text-slate-900"
                />
                <input
                  type="text"
                  value={subj.name}
                  onChange={(e) =>
                    setSubjectsLocal((prev) =>
                      prev.map((s) =>
                        s.id === subj.id ? { ...s, name: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Short name"
                  className="flex-1 min-w-[160px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-800"
                />

                <div className="flex items-center gap-1">
                  {WEEKDAYS.map((day) => {
                    const active = subj.days.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => handleToggleDay(subj.id, day)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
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

                <button
                  type="button"
                  onClick={() =>
                    setSubjectsLocal((prev) =>
                      prev.filter((s) => s.id !== subj.id)
                    )
                  }
                  className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 cursor-pointer"
                  title="Delete subject"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Start-of-term offsets + Hybrid VTOP Anchor */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-slate-600">
                    Late start offset:
                    <input
                      type="number"
                      min={0}
                      value={subj.late_start_offset}
                      onChange={(e) =>
                        setSubjectsLocal((prev) =>
                          prev.map((s) =>
                            s.id === subj.id
                              ? {
                                  ...s,
                                  late_start_offset: Math.max(
                                    0,
                                    Number(e.target.value) || 0
                                  ),
                                }
                              : s
                          )
                        )
                      }
                      className="w-16 rounded border border-slate-200 px-2 py-1 text-slate-900"
                    />
                  </label>

                  <label className="flex items-center gap-1.5 text-slate-600">
                    Already missed:
                    <input
                      type="number"
                      min={0}
                      value={subj.already_missed}
                      onChange={(e) =>
                        setSubjectsLocal((prev) =>
                          prev.map((s) =>
                            s.id === subj.id
                              ? {
                                  ...s,
                                  already_missed: Math.max(
                                    0,
                                    Number(e.target.value) || 0
                                  ),
                                }
                              : s
                          )
                        )
                      }
                      className="w-16 rounded border border-slate-200 px-2 py-1 text-slate-900"
                    />
                  </label>

                  <label className="flex items-center gap-1.5 text-slate-600">
                    Target %:
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={subj.target_percent}
                      onChange={(e) =>
                        setSubjectsLocal((prev) =>
                          prev.map((s) =>
                            s.id === subj.id
                              ? {
                                  ...s,
                                  target_percent: Math.min(
                                    100,
                                    Math.max(1, Number(e.target.value) || 75)
                                  ),
                                }
                              : s
                          )
                        )
                      }
                      className="w-16 rounded border border-slate-200 px-2 py-1 text-slate-900"
                    />
                  </label>
                </div>

                {/* Mid-Semester VTOP Anchor */}
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 border border-slate-200/80">
                  <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                    <RefreshCw className="h-3 w-3 text-indigo-600" />
                    VTOP Sync:
                  </span>
                  <input
                    type="date"
                    value={subj.anchor_date ?? ""}
                    onChange={(e) =>
                      setSubjectsLocal((prev) =>
                        prev.map((s) =>
                          s.id === subj.id
                            ? {
                                ...s,
                                anchor_date: e.target.value || null,
                                anchor_conducted: s.anchor_conducted ?? 0,
                                anchor_attended: s.anchor_attended ?? 0,
                              }
                            : s
                        )
                      )
                    }
                    className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Attended"
                    value={subj.anchor_attended ?? ""}
                    onChange={(e) =>
                      setSubjectsLocal((prev) =>
                        prev.map((s) =>
                          s.id === subj.id
                            ? {
                                ...s,
                                anchor_date: s.anchor_date || todayIso,
                                anchor_attended:
                                  e.target.value === ""
                                    ? null
                                    : Math.max(0, Number(e.target.value)),
                              }
                            : s
                        )
                      )
                    }
                    className="w-20 rounded border border-slate-200 bg-white px-2 py-0.5 text-xs"
                  />
                  <span className="text-slate-400">/</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="Conducted"
                    value={subj.anchor_conducted ?? ""}
                    onChange={(e) =>
                      setSubjectsLocal((prev) =>
                        prev.map((s) =>
                          s.id === subj.id
                            ? {
                                ...s,
                                anchor_date: s.anchor_date || todayIso,
                                anchor_conducted:
                                  e.target.value === ""
                                    ? null
                                    : Math.max(0, Number(e.target.value)),
                              }
                            : s
                        )
                      )
                    }
                    className="w-20 rounded border border-slate-200 bg-white px-2 py-0.5 text-xs"
                  />
                  {isAnchored && (
                    <button
                      type="button"
                      onClick={() =>
                        setSubjectsLocal((prev) =>
                          prev.map((s) =>
                            s.id === subj.id
                              ? {
                                  ...s,
                                  anchor_date: null,
                                  anchor_conducted: null,
                                  anchor_attended: null,
                                }
                              : s
                          )
                        )
                      }
                      className="text-rose-600 font-medium hover:underline ml-auto cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Optional slot times per weekday for "leaving at 3 PM" */}
              {subj.days.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-500">
                  <span>Optional start times:</span>
                  {subj.days.map((day) => {
                    const slot = subj.slots?.find((sl) => sl.day === day);
                    return (
                      <label
                        key={day}
                        className="inline-flex items-center gap-1 rounded bg-slate-50 border border-slate-200 px-2 py-0.5"
                      >
                        <span className="font-semibold text-slate-700">{day}</span>
                        <input
                          type="time"
                          value={slot?.startTime ?? ""}
                          onChange={(e) =>
                            handleSetSlotTime(subj.id, day, e.target.value)
                          }
                          className="bg-transparent text-[11px] text-slate-700 focus:outline-none"
                        />
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {parsedModalData && (
        <TimetableReviewModal
          initial={parsedModalData}
          onClose={() => setParsedModalData(null)}
          onSave={handleApplyReviewedTimetable}
        />
      )}
    </div>
  );
}
