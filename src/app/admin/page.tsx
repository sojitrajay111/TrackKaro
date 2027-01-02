"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Illustration } from "@/components/ui/illustration";
import { PageHeader, StatTile, btnPrimary } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { avatarTint, initialsOf } from "@/lib/avatar";
import { inputCls } from "@/lib/form";
import { useGetAdminOverviewQuery, useGetAdminUsersQuery } from "@/store/api/adminApi";

const USAGE = [
  ["expenses", "Expenses", "Added at least one"],
  ["khata", "Khata", "Added at least one entry"],
  ["groups", "Groups", "Made or joined a group"],
  ["deals", "Deals", "Opened a deal or set an alert"],
] as const;

const joined = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function lastActive(iso: string | null): string {
  if (!iso) return "Over 30 days ago";
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(new Date()) - midnight(new Date(iso))) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

/** Full-page message instead of the admin page. */
function Notice({ title, body, href, action, onClick }: { title: string; body: string; href?: string; action: string; onClick?: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-5 text-center">
      <Illustration name="person-lost-map" height={130} />
      <h1 className="text-[24px] font-extrabold tracking-[-0.03em] text-foreground">{title}</h1>
      <p className="max-w-md text-[16px] text-foreground-muted">{body}</p>
      {href ? (
        <Link href={href} className={btnPrimary}>
          {action}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={btnPrimary}>
          {action}
        </button>
      )}
    </main>
  );
}

const pagerBtn =
  "inline-flex h-10 items-center rounded-[12px] border border-border bg-surface px-4 text-[15px] font-bold text-foreground transition hover:bg-surface-muted disabled:opacity-40";

export default function AdminPage() {
  const overview = useGetAdminOverviewQuery();
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState({ search: "", page: 1 });
  const list = useGetAdminUsersQuery(query, { skip: !overview.data });

  // Search once the typing stops, from the first page.
  useEffect(() => {
    const timer = setTimeout(() => {
      const search = typed.trim();
      setQuery((q) => (q.search === search ? q : { search, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

  if (overview.isError && !overview.data) {
    const err = overview.error as { status?: unknown; data?: unknown };
    if (err.status === 403) {
      return JSON.stringify(err.data ?? "").includes("ADMIN_EMAIL_UNPROVEN") ? (
        <Notice
          title="Confirm this email is yours"
          body="Reset your password once using the code we email you. Then log in again and open this page."
          href="/auth/forgot-password"
          action="Reset password"
        />
      ) : (
        <Notice title="Page not found" body="There's nothing here for your account." href="/dashboard" action="Go to dashboard" />
      );
    }
    return <Notice title="Couldn't load this page" body="Check your connection and try again." action="Try again" onClick={() => overview.refetch()} />;
  }

  const users = overview.data?.users;
  const total = users?.total ?? 0;
  const page = list.currentData;
  const pages = page ? Math.max(1, Math.ceil(page.total / page.limit)) : 1;

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-8 sm:py-10">
        <PageHeader
          section="TrackKaro"
          title="Admin"
          summary="Who uses TrackKaro. Nobody's money details are shown here."
          actions={
            <Link href="/dashboard" className={pagerBtn}>
              My dashboard
            </Link>
          }
        />

        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile index={0} label="All users" value={users ? users.total : "…"} note={users ? `${users.activeLast7Days} active in 7 days` : undefined} />
          <StatTile index={1} label="New today" value={users ? users.newToday : "…"} />
          <StatTile index={2} label="New this week" value={users ? users.newThisWeek : "…"} note="Since Monday" />
          <StatTile index={3} label="New this month" value={users ? users.newThisMonth : "…"} />
        </dl>

        <section className="rounded-[22px] border border-border bg-surface p-4 shadow-xs sm:p-5">
          <h2 className="px-1 text-[17px] font-extrabold tracking-[-0.015em] text-foreground">What people use</h2>
          <p className="mb-3 px-1 text-[14px] font-medium text-foreground-muted">Number of people, out of all users</p>
          <ul className="grid gap-x-8 gap-y-4 px-1 sm:grid-cols-2">
            {USAGE.map(([key, label, note]) => {
              const n = overview.data?.usage[key] ?? 0;
              const pct = total ? Math.min(100, Math.round((n / total) * 100)) : 0;
              return (
                <li key={key}>
                  <div className="flex items-baseline justify-between gap-2">
                    <b className="text-[16px] font-bold text-foreground">{label}</b>
                    <span className="text-[15px] font-extrabold text-foreground num">
                      {overview.data ? n : "…"} <span className="font-semibold text-foreground-muted">· {pct}%</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]" aria-hidden="true">
                    <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${pct}%` }} />
                  </div>
                  <small className="mt-1 block text-[13px] text-foreground-muted">{note}</small>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-[22px] border border-border bg-surface p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[17px] font-extrabold tracking-[-0.015em] text-foreground">Users</h2>
              <p className="text-[14px] font-medium text-foreground-muted">{page ? `${page.total} ${query.search ? "found" : "in total"}, newest first` : "Newest first"}</p>
            </div>
            <input
              type="search"
              value={typed}
              maxLength={100}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Search name or email"
              aria-label="Search name or email"
              className={`${inputCls} sm:max-w-[280px]`}
            />
          </div>

          {list.isError && !page ? (
            <div className="flex flex-col items-center gap-3 rounded-[16px] bg-[var(--surface-2)] px-4 py-8 text-center">
              <p className="text-[15px] text-foreground-muted">Couldn&apos;t load the users.</p>
              <button type="button" onClick={() => list.refetch()} className={pagerBtn}>
                Try again
              </button>
            </div>
          ) : !page ? (
            <Skeleton className="h-64 rounded-[16px]" />
          ) : page.items.length === 0 ? (
            <p className="rounded-[16px] bg-[var(--surface-2)] px-4 py-8 text-center text-[15px] text-foreground-muted">
              {query.search ? `Nobody matches “${query.search}”.` : "No users yet."}
            </p>
          ) : (
            <table className="w-full table-fixed border-separate border-spacing-0 text-[15px]">
              <thead>
                <tr className="text-left text-[13px] font-bold text-foreground-muted">
                  <th scope="col" className="border-b border-border px-1 py-2.5 sm:px-3">User</th>
                  <th scope="col" className="hidden w-[140px] border-b border-border px-3 py-2.5 sm:table-cell">Joined</th>
                  <th scope="col" className="w-[104px] border-b border-border px-1 py-2.5 text-right sm:w-[160px] sm:px-3">Last active</th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((u) => (
                  <tr key={u.id}>
                    <td className="border-b border-border px-1 py-3 sm:px-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[14px] font-extrabold text-[#1e1724]"
                          style={{ background: avatarTint(u.name) }}
                          aria-hidden="true"
                        >
                          {initialsOf(u.name)}
                        </span>
                        <span className="min-w-0">
                          <b className="block truncate font-bold text-foreground">{u.name}</b>
                          <small className="block break-words text-[13px] text-foreground-muted">{u.email}</small>
                          <small className="block text-[13px] text-foreground-muted sm:hidden">Joined {joined(u.joinedAt)}</small>
                        </span>
                      </div>
                    </td>
                    <td className="hidden border-b border-border px-3 py-3 text-foreground-muted sm:table-cell">{joined(u.joinedAt)}</td>
                    <td className="border-b border-border px-1 py-3 text-right text-foreground-muted sm:px-3">{lastActive(u.lastActiveAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {page && pages > 1 && (
            <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 px-1">
              <button type="button" disabled={query.page <= 1} onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))} className={pagerBtn}>
                Previous
              </button>
              <span className="text-[14px] font-semibold text-foreground-muted num">
                Page {page.page} of {pages}
              </span>
              <button type="button" disabled={query.page >= pages} onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))} className={pagerBtn}>
                Next
              </button>
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}
