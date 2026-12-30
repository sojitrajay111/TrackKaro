"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import { apiErrorMessage, fmtINR } from "@/lib/form";
import { shortDate } from "@/lib/finance";
import { isOfflineId } from "@/lib/offline-queue";
import { useGetDeletedGroupExpensesQuery, useGetGroupExpenseHistoryQuery, useRestoreGroupExpenseMutation } from "@/store/api/groupsApi";
import type { GroupExpenseChange, GroupExpenseHistoryEntry } from "@/store/types";

const KEEP_DAYS = 30;
const retryBtn = "inline-flex h-9 items-center rounded-[10px] border border-border bg-surface px-3 text-[14px] font-bold text-foreground transition hover:bg-surface-muted";

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

const ACTION: Record<GroupExpenseHistoryEntry["action"], string> = {
  created: "added it",
  edited: "changed it",
  deleted: "deleted it",
  restored: "restored it",
};

function describe(c: GroupExpenseChange): string {
  const label = { title: "Title", amount: "Amount", paidBy: "Paid by", date: "Date", splitType: "Split", notes: "Note", share: `${c.member ?? "Member"}'s share` }[c.field];
  const show = (v?: string) => {
    if (!v) return "";
    if (c.field === "amount" || c.field === "share") return fmtINR(Number(v));
    return c.field === "date" ? shortDate(v) : v;
  };
  const from = show(c.from);
  const to = show(c.to);
  if (from && to) return `${label}: ${from} → ${to}`;
  if (to) return `${label} added: ${to}`;
  return from ? `${label} removed (was ${from})` : `${label} changed`;
}

/** Who added an expense and every change since, newest first. */
export function ExpenseHistory({ groupId, expenseId }: { groupId: string; expenseId: string }) {
  const waiting = isOfflineId(expenseId);
  const { data, isLoading, isError, refetch } = useGetGroupExpenseHistoryQuery({ groupId, expenseId }, { skip: waiting });
  if (waiting) return null;
  return (
    <div>
      <p className="mb-1 font-extrabold text-foreground">History</p>
      {isLoading ? (
        <div className="space-y-2 py-1">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      ) : isError || !data ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[14px] text-foreground-muted">Couldn&apos;t load the history.</p>
          <button type="button" onClick={() => refetch()} className={retryBtn}>
            Try again
          </button>
        </div>
      ) : (
        <ol className="grid">
          {data.map((h, i) => (
            <li key={`${h.at}-${i}`} className="border-b border-border px-0.5 py-2.5 last:border-b-0">
              <p className="flex items-baseline justify-between gap-3 text-[15px]">
                <span className="min-w-0 break-words text-foreground">
                  <b className="font-bold">{h.by}</b> {ACTION[h.action]}
                </span>
                <small className="shrink-0 text-[13px] text-foreground-muted">{when(h.at)}</small>
              </p>
              {h.changes.map((c, j) => (
                <p key={j} className="break-words text-[14px] text-foreground-muted">
                  {describe(c)}
                </p>
              ))}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Expenses and settlements deleted in the last 30 days, with Restore. */
export function DeletedExpensesModal({ groupId, isOpen, onClose, onRestored }: { groupId: string; isOpen: boolean; onClose: () => void; onRestored: (title: string) => void }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Recently deleted" description={`Deleted entries are kept for ${KEEP_DAYS} days.`} maxWidth="lg">
      {isOpen && <DeletedList groupId={groupId} onRestored={onRestored} />}
    </Modal>
  );
}

function DeletedList({ groupId, onRestored }: { groupId: string; onRestored: (title: string) => void }) {
  const { data, isLoading, isError, refetch } = useGetDeletedGroupExpensesQuery(groupId);
  const [restore, { isLoading: restoring, originalArgs }] = useRestoreGroupExpenseMutation();
  const [error, setError] = useState<string | null>(null);

  const doRestore = async (expenseId: string, title: string) => {
    setError(null);
    try {
      await restore({ groupId, expenseId }).unwrap();
      onRestored(title);
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't restore it. Try again."));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 rounded-[12px]" />
        ))}
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <p className="text-[15px] text-foreground-muted">Couldn&apos;t load deleted entries.</p>
        <button type="button" onClick={() => refetch()} className={retryBtn}>
          Try again
        </button>
      </div>
    );
  }
  if (data.length === 0) return <p className="py-8 text-center text-[15px] text-foreground-muted">Nothing deleted in the last {KEEP_DAYS} days.</p>;

  return (
    <>
      {error && (
        <p role="alert" className="text-[15px] font-[650] text-[var(--bad)]">
          {error}
        </p>
      )}
      <ul className="grid">
        {data.map((e) => (
          <li key={e.id} className="flex items-center gap-3 border-b border-border px-0.5 py-3 last:border-b-0">
            <span className="min-w-0 flex-1">
              <b className="block truncate font-bold text-foreground">{e.title}</b>
              <small className="block text-[14px] text-foreground-muted">
                <span className="num">{fmtINR(e.totalAmount)}</span> · deleted by {e.deletedBy || "a member"}, {when(e.deletedAt)}
              </small>
              {e.canEdit === false && <small className="block text-[13px] text-foreground-muted">Only the group owner or the person who added it can restore it.</small>}
            </span>
            {e.canEdit !== false && (
              <button type="button" onClick={() => void doRestore(e.id, e.title)} disabled={restoring} className={`${retryBtn} shrink-0 disabled:opacity-50`}>
                {restoring && originalArgs?.expenseId === e.id ? "Restoring…" : "Restore"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
