"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useGetNotificationsQuery } from "@/store/api/notificationsApi";
import { NotificationsPopover } from "./notifications-popover";
import { ThemeToggle } from "@/components/theme-toggle";
import { RecordExpenseModal } from "@/components/ui/record-expense-modal";
import { NewMenu } from "./new-menu";
import { MobileNav } from "./mobile-nav";
import { openVoiceAssistant } from "@/components/voice/open-voice";
import { SearchPalette } from "./search-palette";
import { useGetBudgetsQuery } from "@/store/api/budgetsApi";
import { useGetTransactionsQuery } from "@/store/api/transactionsApi";
import { fmtINR } from "@/lib/form";

export function DashboardHeader() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  const { data: apiNotifications = [] } = useGetNotificationsQuery();
  const unreadCount = apiNotifications.filter((n) => !n.read).length;

  const todayText = useMemo(() => {
    const d = new Date();
    const options: Intl.DateTimeFormatOptions = {
      weekday: "short",
      month: "short",
      day: "numeric",
    };
    return d.toLocaleDateString("en-US", options);
  }, []);

  // "This month" context line: budget left, or spent when no budgets are set.
  const { data: budgets = [] } = useGetBudgetsQuery();
  const { data: transactions = [] } = useGetTransactionsQuery();
  const monthLine = useMemo(() => {
    const d = new Date();
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const spent = transactions
      .filter((t) => t.type === "expense" && t.date?.startsWith(ym))
      .reduce((sum, t) => sum + t.amount, 0);
    const limit = budgets.reduce((sum, b) => sum + (b.limit > 0 ? b.limit : 0), 0);
    if (limit > 0) {
      const left = limit - spent;
      return left >= 0
        ? { text: `${fmtINR(Math.round(left))} left this month`, tone: "good" as const }
        : { text: `${fmtINR(Math.round(-left))} over budget`, tone: "bad" as const };
    }
    return spent > 0 ? { text: `${fmtINR(Math.round(spent))} spent this month`, tone: "muted" as const } : null;
  }, [budgets, transactions]);

  // Listen for ⌘K or Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setShowSearch(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <header className="shrink-0 z-30 w-full pt-3 pb-3 transition-all">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-8">
          {/* Left: Mobile Brand Mark + Finder Button */}
          <div className="flex min-w-0 items-center gap-3 flex-1 max-w-xl">
            {/* Phone menu (the sidebar is hidden below lg) */}
            <MobileNav />
            {/* Mobile Brand Mark */}
            <Link
              href="/dashboard"
              className="lg:hidden flex items-center justify-center w-9 h-9 overflow-hidden rounded-[11px] shrink-0 shadow-xs"
              aria-label="TrackKaro Overview"
            >
              <Image src="/logo.png" alt="" width={80} height={80} className="h-full w-full scale-[1.12] object-contain" unoptimized />
            </Link>

            {/* Kesta Finder Button (⌘K) */}
            <button
              type="button"
              onClick={() => setShowSearch(true)}
              className="min-w-0 flex-1 max-w-md h-[42px] px-3 sm:px-3.5 rounded-[12px] bg-surface hover:bg-surface-muted border border-border text-foreground-muted hover:text-foreground text-[15px] flex items-center justify-between transition-all shadow-xs"
              aria-label="Search (⌘K)"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0 text-foreground-muted"
                >
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="m16 16 4 4" />
                </svg>
                <span className="truncate max-sm:hidden">Search transactions, khata, budgets…</span>
                <span className="truncate sm:hidden">Search</span>
              </div>
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded-md text-[12px] font-bold num bg-surface-muted border border-border text-foreground-sub shadow-2xs">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Right Tools: Today pill, Theme switcher, Notifications, "+ New" */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Today Live Date */}
            <div className="hidden md:inline-flex items-center gap-2 h-11 px-3.5 rounded-[14px] bg-surface border border-border text-[15px] font-bold text-foreground shadow-xs">
              <span className="w-2 h-2 rounded-full bg-[#1f8366] inline-block animate-pulse" />
              <span>{todayText || "Tue, Oct 20"}</span>
            </div>

            {/* This month at a glance */}
            {monthLine && (
              <div
                className="hidden xl:inline-flex items-center gap-2 h-11 px-3.5 rounded-full bg-surface border border-border text-[14px] font-bold shadow-xs num"
                title="This month"
              >
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ background: monthLine.tone === "bad" ? "var(--bad)" : monthLine.tone === "good" ? "var(--good)" : "var(--faint)" }}
                />
                <span className={monthLine.tone === "bad" ? "text-[var(--bad)]" : "text-foreground"}>{monthLine.text}</span>
              </div>
            )}

            {/* Voice assistant (on phones it is in the "+ New" menu, where there is room) */}
            <button
              type="button"
              onClick={openVoiceAssistant}
              aria-label="Voice assistant"
              title="Voice assistant"
              className="hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-[14px] border border-border bg-surface text-foreground-sub shadow-xs transition hover:text-foreground hover:bg-surface-muted"
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
              </svg>
            </button>

            {/* Theme Toggle Button */}
            <ThemeToggle className="inline-flex h-11 w-11 items-center justify-center rounded-[14px] border border-border bg-surface text-foreground-sub shadow-xs transition hover:text-foreground hover:bg-surface-muted" />

            {/* Notification Bell with Badge */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications((prev) => !prev)}
                className={`relative inline-flex h-11 w-11 items-center justify-center rounded-[14px] border border-border transition shadow-xs ${
                  showNotifications
                    ? "bg-foreground text-background"
                    : "bg-surface hover:bg-surface-muted text-foreground-sub hover:text-foreground"
                }`}
                title="Notifications"
                aria-label="Toggle notifications"
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z" />
                  <path d="M10 20.5a2 2 0 0 0 4 0" />
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#e2683f] ring-2 ring-background animate-pulse" />
                )}
              </button>

              <NotificationsPopover
                isOpen={showNotifications}
                onClose={() => setShowNotifications(false)}
              />
            </div>

            {/* Kesta "+ New" quick-add menu */}
            <NewMenu />
          </div>
        </div>
      </header>

      <SearchPalette open={showSearch} onClose={() => setShowSearch(false)} />

      {/* Record Expense / Income Modal */}
      <RecordExpenseModal
        isOpen={showRecordModal}
        onClose={() => setShowRecordModal(false)}
      />
    </>
  );
}
