"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Database, Lock, Mail } from "lucide-react";
import { useAppData } from "@/components/AppDataProvider";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAppData();
  const supabaseReady = isSupabaseConfigured();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseReady) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = createClient();
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (err) throw err;
        await refresh();
        router.push("/");
      } else {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (err) throw err;
        setMessage(
          "Account created! Check your email for a confirmation link (or sign in if email confirmation is disabled)."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!supabaseReady) return;
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {mode === "signin" ? "Sign in to LeaVIT" : "Create your account"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Sync your timetable, calendar, and planned leaves across devices via
            Supabase, or continue instantly in Guest Mode.
          </p>
        </div>

        {!supabaseReady ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2 text-xs text-amber-900">
            <div className="font-bold flex items-center gap-1.5">
              <Database className="h-4 w-4" />
              Supabase not configured yet — Guest Mode active
            </div>
            <p className="leading-relaxed">
              Your data is currently saved locally in your browser. To enable
              cloud login &amp; Postgres sync later:
            </p>
            <ol className="list-decimal ml-4 space-y-1">
              <li>
                Run <code className="font-mono">supabase/schema.sql</code> in
                your Supabase SQL Editor.
              </li>
              <li>
                Add{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                to <code className="font-mono">.env.local</code>.
              </li>
            </ol>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Continue with Google
            </button>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-[11px] uppercase tracking-wider text-slate-400">
                or
              </span>
              <div className="border-t border-slate-200 w-full" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              <label className="block text-xs">
                <span className="font-semibold text-slate-700">Email</span>
                <div className="relative mt-1">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@vitbhopal.ac.in"
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-slate-700">Password</span>
                <div className="relative mt-1">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </label>

              {error && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
                  {error}
                </div>
              )}
              {message && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-700">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? "Please wait..."
                  : mode === "signin"
                  ? "Sign In"
                  : "Sign Up"}
              </button>
            </form>

            <div className="text-center text-xs text-slate-500">
              {mode === "signin" ? (
                <>
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    className="font-semibold text-indigo-600 hover:underline cursor-pointer"
                  >
                    Sign up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("signin")}
                    className="font-semibold text-indigo-600 hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </>
        )}

        <div className="pt-3 border-t border-slate-100">
          <Link
            href="/"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-200"
          >
            Continue in Guest Mode (Local Browser Storage)
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
