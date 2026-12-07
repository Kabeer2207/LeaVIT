"use client";

import React, { useEffect, useMemo, useState } from "react";
import { DayPicker, type DayButtonProps } from "react-day-picker";
import {
  Calendar as CalendarIcon,
  MousePointerClick,
  SlidersHorizontal,
} from "lucide-react";
import {
  enumerateDateRange,
  parseIsoDateUtc,
  toLocalIsoDate,
} from "@/lib/attendance";
import type {
  CalendarConfig,
  CalendarSummary,
  PlannedLeave,
  Subject,
} from "@/lib/types";
import { DayInspectorModal } from "./DayInspectorModal";

interface InteractiveCalendarProps {
  calendar: CalendarConfig;
  summary: CalendarSummary;
  subjects: Subject[];
  plannedLeaves: PlannedLeave[];
  todayIso: string;
  onToggleFullDayLeave: (date: string) => Promise<void>;
  onSetPartialLeave: (
    date: string,
    subjectCodes: string[] | null,
    note?: string | null
  ) => Promise<void>;
  onRemoveLeave: (date: string) => Promise<void>;
  onBatchToggleLeaves: (
    dates: string[],
    action: "add" | "remove"
  ) => Promise<void>;
  onToggleUnplannedHoliday: (date: string, name?: string) => Promise<void>;
}

function getMonthRange(startIso: string, cutoffIso: string) {
  const start = parseIsoDateUtc(startIso);
  const end = parseIsoDateUtc(cutoffIso);
  const startMonth = new Date(start.getUTCFullYear(), start.getUTCMonth(), 1);
  const endMonth = new Date(end.getUTCFullYear(), end.getUTCMonth(), 1);
  const monthsCount =
    (endMonth.getFullYear() - startMonth.getFullYear()) * 12 +
    (endMonth.getMonth() - startMonth.getMonth()) +
    1;
  return {
    startMonth,
    endMonth,
    numberOfMonths: Math.max(1, Math.min(6, monthsCount)),
  };
}

export function InteractiveCalendar({
  calendar,
  summary,
  subjects,
  plannedLeaves,
  todayIso,
  onToggleFullDayLeave,
  onSetPartialLeave,
  onRemoveLeave,
  onBatchToggleLeaves,
  onToggleUnplannedHoliday,
}: InteractiveCalendarProps) {
  const [clickMode, setClickMode] = useState<"quick" | "inspect">("quick");
  const [inspectedDate, setInspectedDate] = useState<string | null>(null);

  // Drag range state
  const [dragStart, setDragStart] = useState<string | null>(null);
  const [dragCurrent, setDragCurrent] = useState<string | null>(null);
  const [dragAction, setDragAction] = useState<"add" | "remove">("add");

  const leaveMap = useMemo(() => {
    const map = new Map<string, PlannedLeave>();
    for (const l of plannedLeaves) map.set(l.leave_date, l);
    return map;
  }, [plannedLeaves]);

  const dragPreviewSet = useMemo(() => {
    if (!dragStart || !dragCurrent) return new Set<string>();
    const [a, b] =
      dragStart <= dragCurrent
        ? [dragStart, dragCurrent]
        : [dragCurrent, dragStart];
    return new Set(enumerateDateRange(a, b));
  }, [dragStart, dragCurrent]);

  useEffect(() => {
    if (!dragStart) return;

    const handleMouseUp = () => {
      if (dragStart && dragCurrent) {
        const [a, b] =
          dragStart <= dragCurrent
            ? [dragStart, dragCurrent]
            : [dragCurrent, dragStart];

        if (a === b) {
          const resolved = summary.dayMap[a];
          if (clickMode === "inspect" || !resolved?.isWorking) {
            if (resolved) setInspectedDate(a);
          } else {
            void onToggleFullDayLeave(a);
          }
        } else {
          const range = enumerateDateRange(a, b).filter(
            (d) => summary.dayMap[d]?.isWorking
          );
          if (range.length > 0) {
            void onBatchToggleLeaves(range, dragAction);
          }
        }
      }
      setDragStart(null);
      setDragCurrent(null);
    };

    window.addEventListener("mouseup", handleMouseUp);
    return () => window.removeEventListener("mouseup", handleMouseUp);
  }, [
    dragStart,
    dragCurrent,
    dragAction,
    clickMode,
    summary.dayMap,
    onToggleFullDayLeave,
    onBatchToggleLeaves,
  ]);

  const { startMonth, endMonth, numberOfMonths } = useMemo(
    () => getMonthRange(calendar.start_date, calendar.cutoff_date),
    [calendar.start_date, calendar.cutoff_date]
  );

  const CustomDayButton = (props: DayButtonProps) => {
    const { day } = props;
    const dateIso = toLocalIsoDate(day.date);
    const dayNum = day.date.getDate();
    const resolved = summary.dayMap[dateIso];
    const leave = leaveMap.get(dateIso);
    const isToday = dateIso === todayIso;
    const inDragPreview = dragPreviewSet.has(dateIso);

    if (!resolved) {
      return (
        <div className="h-12 w-full rounded-lg p-1 text-center text-xs text-slate-300 select-none flex flex-col items-center justify-center">
          <span>{dayNum}</span>
        </div>
      );
    }

    const isPartialLeave =
      leave && leave.subject_codes && leave.subject_codes.length > 0;
    const isFullLeave = leave && !isPartialLeave;

    let cellClasses =
      "bg-white border-slate-200 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40";
    let tagText: string | null = null;

    if (resolved.status === "weekend") {
      cellClasses = "bg-slate-100/70 border-transparent text-slate-400";
    } else if (resolved.status === "non_instructional") {
      cellClasses =
        "bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100/70";
      tagText = resolved.label ?? "Break";
    } else if (resolved.status === "holiday") {
      cellClasses =
        "bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100/70";
      tagText = resolved.label ?? "Holiday";
    } else if (resolved.status === "override") {
      cellClasses =
        "bg-violet-50 border-violet-200 text-violet-900 hover:border-violet-400";
      tagText = `→ ${resolved.effectiveWeekday}`;
    } else if (resolved.sectionalNote) {
      cellClasses =
        "bg-amber-50/40 border-dashed border-amber-300 text-slate-800 hover:border-indigo-400";
      tagText = "Sectional";
    }

    if (isFullLeave && resolved.isWorking) {
      cellClasses =
        "bg-rose-600 border-rose-700 text-white hover:bg-rose-700 shadow-xs";
      tagText = "Leave";
    } else if (isPartialLeave && resolved.isWorking) {
      cellClasses =
        "bg-amber-500 border-amber-600 text-white hover:bg-amber-600 shadow-xs";
      tagText = `${leave.subject_codes?.length} subj`;
    }

    if (inDragPreview && resolved.isWorking) {
      cellClasses =
        dragAction === "add"
          ? "bg-indigo-600 border-indigo-700 text-white"
          : "bg-slate-200 border-slate-400 text-slate-700";
    }

    const tooltip = [
      dateIso,
      resolved.isWorking
        ? `Working (${resolved.effectiveWeekday} order)`
        : resolved.label || resolved.status,
      resolved.sectionalNote,
      leave
        ? isPartialLeave
          ? `Partial leave: ${leave.subject_codes?.join(", ")}`
          : "Full-day planned leave"
        : null,
    ]
      .filter(Boolean)
      .join(" · ");

    return (
      <button
        type="button"
        title={tooltip}
        onMouseDown={(e) => {
          e.preventDefault();
          setDragStart(dateIso);
          setDragCurrent(dateIso);
          setDragAction(leave ? "remove" : "add");
        }}
        onMouseEnter={() => {
          if (dragStart) {
            setDragCurrent(dateIso);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setInspectedDate(dateIso);
        }}
        className={`relative h-12 w-full rounded-lg border px-1 py-1 text-left transition-all select-none cursor-pointer flex flex-col justify-between ${cellClasses} ${
          isToday ? "ring-2 ring-indigo-600 ring-offset-1" : ""
        }`}
      >
        <div className="flex items-center justify-between w-full">
          <span className="text-xs font-semibold leading-none tabular-nums">
            {dayNum}
          </span>
          {isToday && (
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
          )}
        </div>
        {tagText && (
          <span className="text-[9px] leading-tight font-medium truncate w-full opacity-95">
            {tagText}
          </span>
        )}
      </button>
    );
  };

  const inspectedResolved = inspectedDate
    ? summary.dayMap[inspectedDate]
    : undefined;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-indigo-600" />
            Interactive Leave Simulator
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {clickMode === "quick"
              ? "Click or drag across working days to toggle Planned Leaves. Right-click any day for partial leave or holiday override."
              : "Click any date to open Day Inspector (per-subject leaves, after-3 PM leave, or unplanned holiday)."}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => setClickMode("quick")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              clickMode === "quick"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <MousePointerClick className="h-3.5 w-3.5" />
            Quick Toggle
          </button>
          <button
            type="button"
            onClick={() => setClickMode("inspect")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              clickMode === "inspect"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Inspect / Partial
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 mb-4 pb-3 border-b border-slate-100">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-rose-600 inline-block" /> Full Leave
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-500 inline-block" /> Partial Leave
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-violet-100 border border-violet-300 inline-block" /> Remote / Override
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-sky-100 border border-sky-300 inline-block" /> Exam / Break
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-teal-100 border border-teal-300 inline-block" /> Holiday
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-white ring-2 ring-indigo-600 inline-block" /> Today
        </span>
      </div>

      <DayPicker
        mode="single"
        defaultMonth={startMonth}
        startMonth={startMonth}
        endMonth={endMonth}
        numberOfMonths={numberOfMonths}
        hideNavigation
        weekStartsOn={1}
        components={{
          DayButton: CustomDayButton,
        }}
        classNames={{
          root: "w-full",
          months: "grid grid-cols-1 md:grid-cols-2 gap-6",
          month: "w-full",
          month_caption: "text-sm font-bold text-slate-800 mb-2 text-center",
          month_grid: "w-full border-collapse",
          weekdays: "grid grid-cols-7 gap-1 mb-1",
          weekday:
            "text-center text-[11px] font-semibold text-slate-400 uppercase py-1",
          weeks: "space-y-1",
          week: "grid grid-cols-7 gap-1",
          day: "p-0",
        }}
      />

      {inspectedDate && inspectedResolved && (
        <DayInspectorModal
          date={inspectedDate}
          resolved={inspectedResolved}
          subjects={subjects}
          existingLeave={leaveMap.get(inspectedDate)}
          onClose={() => setInspectedDate(null)}
          onToggleFullDay={() => onToggleFullDayLeave(inspectedDate)}
          onSavePartialLeave={(codes, note) =>
            onSetPartialLeave(inspectedDate, codes, note)
          }
          onClearLeave={() => onRemoveLeave(inspectedDate)}
          onToggleUnplannedHoliday={(name) =>
            onToggleUnplannedHoliday(inspectedDate, name)
          }
        />
      )}
    </div>
  );
}
