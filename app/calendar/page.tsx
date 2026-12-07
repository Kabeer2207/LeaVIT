"use client";

import React, { useState } from "react";
import {
  Copy,
  Download,
  FileSpreadsheet,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { useAppData } from "@/components/AppDataProvider";
import {
  CalendarReviewModal,
  type ParsedCalendarDraft,
} from "@/components/ParseReviewModal";
import {
  exportCalendarToCsv,
  LLM_CSV_PROMPT,
  parseCalendarCsv,
} from "@/lib/csv";
import { WEEKDAYS, type CalendarConfig, type Weekday } from "@/lib/types";

export default function CalendarManagerPage() {
  const { state, loading, updateCalendar, loadPreset } = useAppData();
  const [draft, setDraft] = useState<CalendarConfig | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // AI / CSV import states
  const [uploading, setUploading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [csvText, setCsvText] = useState("");
  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [reviewModal, setReviewModal] = useState<{
    title: string;
    draft: ParsedCalendarDraft;
  } | null>(null);

  const cal = draft ?? state.calendar;

  const setCal = (updater: (prev: CalendarConfig) => CalendarConfig) => {
    if (!cal) return;
    setSavedNotice(false);
    setDraft(updater(cal));
  };

  const handleSave = async () => {
    if (!cal) return;
    await updateCalendar(cal);
    setDraft(null);
    setSavedNotice(true);
  };

  const handleUploadCalendarFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    setImportError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", "calendar");

      const res = await fetch("/api/parse-image", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to parse academic calendar.");
      }

      setReviewModal({
        title: "Review AI-Parsed Academic Calendar",
        draft: json.data as ParsedCalendarDraft,
      });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleCsvFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    handleParseCsv(text);
  };

  const handleParseCsv = (input = csvText) => {
    setImportError(null);
    const parsed = parseCalendarCsv(input);
    if (parsed.errors.length > 0) {
      setImportError(parsed.errors.join(" | "));
      return;
    }

    setReviewModal({
      title: "Review CSV Academic Calendar",
      draft: {
        name: parsed.calendar.name,
        start_date: parsed.calendar.start_date,
        cutoff_date: parsed.calendar.cutoff_date,
        exam_cutoffs: parsed.calendar.exam_cutoffs,
        avail_sectional_holidays: parsed.calendar.avail_sectional_holidays,
        holidays: parsed.calendar.holidays ?? [],
        non_instructional_ranges:
          parsed.calendar.non_instructional_ranges ?? [],
        day_order_overrides: parsed.calendar.day_order_overrides ?? [],
      },
    });
  };

  const handleApplyReviewedCalendar = async (
    reviewed: ParsedCalendarDraft,
    strategy: "replace" | "merge"
  ) => {
    if (!cal) return;
    const nextCal: CalendarConfig = {
      ...cal,
      name: reviewed.name || cal.name,
      start_date: reviewed.start_date || cal.start_date,
      cutoff_date: reviewed.cutoff_date || cal.cutoff_date,
      exam_cutoffs: {
        cat1: reviewed.exam_cutoffs?.cat1 || cal.exam_cutoffs?.cat1 || "",
        cat2:
          reviewed.exam_cutoffs?.cat2 ||
          cal.exam_cutoffs?.cat2 ||
          reviewed.cutoff_date ||
          cal.cutoff_date,
        tee:
          reviewed.exam_cutoffs?.tee ||
          cal.exam_cutoffs?.tee ||
          reviewed.cutoff_date ||
          cal.cutoff_date,
      },
      avail_sectional_holidays:
        reviewed.avail_sectional_holidays ?? cal.avail_sectional_holidays,
      holidays:
        strategy === "replace"
          ? reviewed.holidays
          : [...cal.holidays, ...reviewed.holidays],
      non_instructional_ranges:
        strategy === "replace"
          ? reviewed.non_instructional_ranges
          : [...cal.non_instructional_ranges, ...reviewed.non_instructional_ranges],
      day_order_overrides:
        strategy === "replace"
          ? reviewed.day_order_overrides
          : [...cal.day_order_overrides, ...reviewed.day_order_overrides],
    };

    await updateCalendar(nextCal);
    setDraft(null);
    setSavedNotice(true);
  };

  const handleDownloadCsv = () => {
    if (!cal) return;
    const csv = exportCalendarToCsv(cal);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${cal.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(LLM_CSV_PROMPT);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-sm text-slate-500">
        Loading calendar...
      </div>
    );
  }

  if (!cal) {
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
          <h1 className="text-lg font-bold text-slate-900">Calendar Manager</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage term dates, CAT-1/CAT-2/TEE cutoffs, ad-hoc holidays, remote
            Saturdays, CSV import/export, or Gemini calendar parsing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCsvPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            CSV Import / Export
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Parsing..." : "Upload Calendar Image/PDF"}
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={handleUploadCalendarFile}
              disabled={uploading}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            Save Calendar
          </button>
        </div>
      </div>

      {importError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {importError}
        </div>
      )}

      {savedNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          Calendar saved! Dashboard updated.
        </div>
      )}

      {/* CSV Import / Export Drawer */}
      {showCsvPanel && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Swap Semesters Instantly via CSV
              </h2>
              <p className="text-xs text-slate-600">
                Generate a 5-column CSV from any future academic calendar PDF
                using an LLM, then drop or paste it here.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyPrompt()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedPrompt ? "Copied LLM Prompt!" : "Copy LLM Prompt"}
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export Current CSV
              </button>
              <label className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                Drop / Choose .csv
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={`type,start_date,end_date,name,details\nmeta,2026-11-16,2027-02-04,VIT Bhopal Winter 2026-27,cat1=2026-12-14;cat2=2027-02-04;tee=2027-03-09;avail_sectional=false\nholiday,2026-12-25,,Christmas,public`}
            className="w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs"
          />

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!csvText.trim()}
              onClick={() => handleParseCsv()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              Preview &amp; Import Pasted CSV
            </button>
          </div>
        </div>
      )}

      {/* Term & Exam Cutoffs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          Term Range &amp; Exam Cutoffs
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="block">
            <span className="font-semibold text-slate-700">Calendar Name</span>
            <input
              type="text"
              value={cal.name}
              onChange={(e) => setCal((c) => ({ ...c, name: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-slate-700">Start Date</span>
            <input
              type="date"
              value={cal.start_date}
              onChange={(e) =>
                setCal((c) => ({ ...c, start_date: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-slate-700">
              Active Cutoff Date
            </span>
            <input
              type="date"
              value={cal.cutoff_date}
              onChange={(e) =>
                setCal((c) => ({
                  ...c,
                  cutoff_date: e.target.value,
                  active_exam: "custom",
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="font-semibold text-slate-700">CAT-1 Cutoff</span>
            <input
              type="date"
              value={cal.exam_cutoffs?.cat1 ?? ""}
              onChange={(e) =>
                setCal((c) => ({
                  ...c,
                  exam_cutoffs: {
                    cat1: e.target.value,
                    cat2: c.exam_cutoffs?.cat2 ?? c.cutoff_date,
                    tee: c.exam_cutoffs?.tee ?? c.cutoff_date,
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-slate-700">CAT-2 Cutoff</span>
            <input
              type="date"
              value={cal.exam_cutoffs?.cat2 ?? ""}
              onChange={(e) =>
                setCal((c) => ({
                  ...c,
                  exam_cutoffs: {
                    cat1: c.exam_cutoffs?.cat1 ?? "",
                    cat2: e.target.value,
                    tee: c.exam_cutoffs?.tee ?? c.cutoff_date,
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-slate-700">
              TEE Cutoff (Last Instructional Day)
            </span>
            <input
              type="date"
              value={cal.exam_cutoffs?.tee ?? ""}
              onChange={(e) =>
                setCal((c) => ({
                  ...c,
                  exam_cutoffs: {
                    cat1: c.exam_cutoffs?.cat1 ?? "",
                    cat2: c.exam_cutoffs?.cat2 ?? c.cutoff_date,
                    tee: e.target.value,
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
        </div>
      </div>

      {/* Holidays */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Holidays &amp; Ad-Hoc Non-Working Days
            </h2>
            <p className="text-xs text-slate-500">
              Sectional holidays only become non-working when &ldquo;Avail Sectional
              Holidays&rdquo; is toggled On.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setCal((c) => ({
                ...c,
                holidays: [
                  ...c.holidays,
                  {
                    date: c.start_date,
                    name: "Unplanned Holiday",
                    isSectional: false,
                  },
                ],
              }))
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Holiday
          </button>
        </div>

        <div className="space-y-2 text-xs">
          {cal.holidays.map((h, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={h.date}
                onChange={(e) =>
                  setCal((c) => ({
                    ...c,
                    holidays: c.holidays.map((item, i) =>
                      i === idx ? { ...item, date: e.target.value } : item
                    ),
                  }))
                }
                className="rounded-lg border border-slate-200 px-2.5 py-1.5"
              />
              <input
                type="text"
                value={h.name}
                onChange={(e) =>
                  setCal((c) => ({
                    ...c,
                    holidays: c.holidays.map((item, i) =>
                      i === idx ? { ...item, name: e.target.value } : item
                    ),
                  }))
                }
                className="flex-1 min-w-[180px] rounded-lg border border-slate-200 px-2.5 py-1.5"
              />
              <label className="inline-flex items-center gap-1.5 px-2">
                <input
                  type="checkbox"
                  checked={h.isSectional}
                  onChange={(e) =>
                    setCal((c) => ({
                      ...c,
                      holidays: c.holidays.map((item, i) =>
                        i === idx
                          ? { ...item, isSectional: e.target.checked }
                          : item
                      ),
                    }))
                  }
                />
                Sectional
              </label>
              <button
                type="button"
                onClick={() =>
                  setCal((c) => ({
                    ...c,
                    holidays: c.holidays.filter((_, i) => i !== idx),
                  }))
                }
                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Non-Instructional Ranges & Day-Order Overrides */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Non-Instructional Ranges
            </h2>
            <button
              type="button"
              onClick={() =>
                setCal((c) => ({
                  ...c,
                  non_instructional_ranges: [
                    ...c.non_instructional_ranges,
                    { start: c.start_date, end: c.start_date, name: "Break" },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Range
            </button>
          </div>

          <div className="space-y-2 text-xs">
            {cal.non_instructional_ranges.map((r, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={r.start}
                  onChange={(e) =>
                    setCal((c) => ({
                      ...c,
                      non_instructional_ranges: c.non_instructional_ranges.map(
                        (item, i) =>
                          i === idx ? { ...item, start: e.target.value } : item
                      ),
                    }))
                  }
                  className="rounded-lg border border-slate-200 px-2 py-1.5"
                />
                <input
                  type="date"
                  value={r.end}
                  onChange={(e) =>
                    setCal((c) => ({
                      ...c,
                      non_instructional_ranges: c.non_instructional_ranges.map(
                        (item, i) =>
                          i === idx ? { ...item, end: e.target.value } : item
                      ),
                    }))
                  }
                  className="rounded-lg border border-slate-200 px-2 py-1.5"
                />
                <input
                  type="text"
                  value={r.name}
                  onChange={(e) =>
                    setCal((c) => ({
                      ...c,
                      non_instructional_ranges: c.non_instructional_ranges.map(
                        (item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                      ),
                    }))
                  }
                  className="flex-1 min-w-[110px] rounded-lg border border-slate-200 px-2 py-1.5"
                />
                <button
                  type="button"
                  onClick={() =>
                    setCal((c) => ({
                      ...c,
                      non_instructional_ranges:
                        c.non_instructional_ranges.filter((_, i) => i !== idx),
                    }))
                  }
                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Remote Learning / Day-Order Overrides
            </h2>
            <button
              type="button"
              onClick={() =>
                setCal((c) => ({
                  ...c,
                  day_order_overrides: [
                    ...c.day_order_overrides,
                    {
                      date: c.start_date,
                      follows: "Fri",
                      reason: "Remote Learning",
                    },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Override
            </button>
          </div>

          <div className="space-y-2 text-xs">
            {cal.day_order_overrides.map((o, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={o.date}
                  onChange={(e) =>
                    setCal((c) => ({
                      ...c,
                      day_order_overrides: c.day_order_overrides.map(
                        (item, i) =>
                          i === idx ? { ...item, date: e.target.value } : item
                      ),
                    }))
                  }
                  className="rounded-lg border border-slate-200 px-2 py-1.5"
                />
                <select
                  value={o.follows}
                  onChange={(e) =>
                    setCal((c) => ({
                      ...c,
                      day_order_overrides: c.day_order_overrides.map(
                        (item, i) =>
                          i === idx
                            ? { ...item, follows: e.target.value as Weekday }
                            : item
                      ),
                    }))
                  }
                  className="rounded-lg border border-slate-200 px-2 py-1.5"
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
                    setCal((c) => ({
                      ...c,
                      day_order_overrides: c.day_order_overrides.map(
                        (item, i) =>
                          i === idx ? { ...item, reason: e.target.value } : item
                      ),
                    }))
                  }
                  className="flex-1 min-w-[120px] rounded-lg border border-slate-200 px-2 py-1.5"
                />
                <button
                  type="button"
                  onClick={() =>
                    setCal((c) => ({
                      ...c,
                      day_order_overrides: c.day_order_overrides.filter(
                        (_, i) => i !== idx
                      ),
                    }))
                  }
                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {reviewModal && (
        <CalendarReviewModal
          title={reviewModal.title}
          initial={reviewModal.draft}
          currentCalendar={cal}
          onClose={() => setReviewModal(null)}
          onSave={handleApplyReviewedCalendar}
        />
      )}
    </div>
  );
}
