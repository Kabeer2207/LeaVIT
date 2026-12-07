"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Clock,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  TableProperties,
} from "lucide-react";
import { useAppData } from "./AppDataProvider";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/timetable", label: "Timetable", icon: TableProperties },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, now, todayIso, summary, saving, error, clearError, signOut } =
    useAppData();

  const todayResolved = summary?.dayMap[todayIso];
  const formattedTime = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const formattedDate = now.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const todayBadgeText = todayResolved
    ? todayResolved.isWorking
      ? todayResolved.status === "override"
        ? `Remote (${todayResolved.effectiveWeekday} order)`
        : `Working (${todayResolved.effectiveWeekday})`
      : todayResolved.label || "Non-working"
    : "Outside term range";

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <div className="font-bold text-slate-900 leading-none tracking-tight">
                  LeaVIT
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  75% Attendance &amp; Leave Planner
                </div>
              </div>
            </Link>

            <nav className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Live Date & Time Tracker */}
            <div
              className="hidden md:flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
              title={`Today: ${todayIso}`}
            >
              <Clock className="h-3.5 w-3.5 text-indigo-600" />
              <span className="font-medium">{formattedDate}</span>
              <span className="text-slate-400">•</span>
              <span className="tabular-nums">{formattedTime}</span>
              <span className="text-slate-400">•</span>
              <span
                className={`font-medium ${
                  todayResolved?.isWorking
                    ? "text-emerald-700"
                    : "text-slate-500"
                }`}
              >
                {todayBadgeText}
              </span>
            </div>

            {saving && (
              <span className="text-xs font-medium text-indigo-600 animate-pulse">
                Saving...
              </span>
            )}

            {state.mode === "supabase" && state.userEmail ? (
              <div className="flex items-center gap-2">
                <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full font-medium">
                  {state.userEmail}
                </span>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Guest Mode
                <span className="text-slate-300">|</span>
                <LogIn className="h-3.5 w-3.5 text-indigo-600" />
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      {error && (
        <div className="mx-auto max-w-7xl w-full px-4 sm:px-6 pt-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 mx-auto max-w-7xl w-full px-4 sm:px-6 py-6">
        {children}
      </main>
    </div>
  );
}
