import type { Metadata } from "next";
import "./globals.css";
import { AppDataProvider } from "@/components/AppDataProvider";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "LeaVIT — College Attendance & Leave Planner",
  description:
    "Calculate exact attendance up to CAT-1, CAT-2, and TEE cutoffs, simulate planned leaves, and keep above 75%.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-slate-50 text-slate-900">
        <AppDataProvider>
          <AppShell>{children}</AppShell>
        </AppDataProvider>
      </body>
    </html>
  );
}
