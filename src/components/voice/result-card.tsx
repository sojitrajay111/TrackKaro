"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { CATEGORIES, shortDate } from "@/lib/finance";
import { fmtINR, inputCls } from "@/lib/form";
import { formatTaskTime } from "@/lib/task-time";
import { firstMissing, followUpKey } from "@/lib/voice-assistant";
import type { VoiceIntent, VoiceIntentSlots } from "@/store/api/assistantApi";
import type { ExpenseGroup } from "@/store/types";

const KIND_KEY: Partial<Record<VoiceIntent, string>> = {
  expense: "vaKindExpense",
  income: "vaKindIncome",
  khata: "vaKindKhata",
  groupExpense: "vaKindGroupExpense",
  task: "vaKindTask",
  bill: "vaKindBill",
  subscription: "vaKindSubscription",
};

const REPEAT_KEY = {
  "One-time": "vaRepeatOnce",
  Monthly: "vaRepeatMonthly",
  Quarterly: "vaRepeatQuarterly",
  Yearly: "vaRepeatYearly",
} as const;
type Repeat = keyof typeof REPEAT_KEY;

type Field = { key: keyof VoiceIntentSlots; label: string; type: "text" | "amount" | "date" | "time" | "select"; options?: [string, string][] };

/** The details shown (and editable) for each kind, in the app's order. */
function fieldsFor(intent: VoiceIntent, slots: VoiceIntentSlots, groups: ExpenseGroup[], t: (key: string) => string): Field[] {
  const amount: Field = { key: "amount", label: t("vaFieldAmount"), type: "amount" };
  const title: Field = { key: "title", label: t("vaFieldFor"), type: "text" };
  const date: Field = { key: "date", label: t("vaFieldDate"), type: "date" };
  const names: string[] = slots.category && !CATEGORIES.some((c) => c === slots.category) ? [slots.category, ...CATEGORIES] : CATEGORIES;
  const category: Field = { key: "category", label: t("vaFieldCategory"), type: "select", options: names.map((c) => [c, c]) };
  const repeats = (key: "frequency" | "billingCycle", values: Repeat[]): Field => ({
    key,
    label: t("vaFieldRepeats"),
    type: "select",
    options: values.map((v) => [v, t(REPEAT_KEY[v])]),
  });
  switch (intent) {
    case "khata":
      return [
        { key: "personName", label: t("vaFieldPerson"), type: "text" },
        { key: "khataType", label: t("vaKindKhata"), type: "select", options: [["gave", t("vaGave")], ["took", t("vaTook")]] },
        amount,
        date,
        { key: "notes", label: t("vaFieldFor"), type: "text" },
      ];
    case "groupExpense":
      return [title, amount, { key: "groupId", label: t("vaFieldGroup"), type: "select", options: groups.map((g) => [g.id, g.name]) }, date];
    case "task":
      return [title, { key: "dueDate", label: t("vaFieldDue"), type: "date" }, { key: "dueTime", label: t("vaFieldTime"), type: "time" }];
    case "bill":
      return [title, amount, category, { key: "dueDate", label: t("vaFieldDue"), type: "date" }, repeats("frequency", ["One-time", "Monthly", "Quarterly", "Yearly"])];
    case "subscription":
      return [title, amount, category, repeats("billingCycle", ["Monthly", "Quarterly", "Yearly"]), { key: "nextBillingDate", label: t("vaFieldNext"), type: "date" }];
    default:
      return [title, amount, category, date];
  }
}

function display(field: Field, value: string | number | undefined): string {
  if (value === undefined || value === "") return "";
  if (field.type === "amount") return fmtINR(Number(value));
  if (field.type === "date") return shortDate(String(value));
  if (field.type === "time") return formatTaskTime(String(value));
  return field.options?.find(([v]) => v === value)?.[1] ?? String(value);
}

const ghostBtn =
  "inline-flex h-11 flex-1 items-center justify-center rounded-[14px] border border-border bg-surface px-4 text-[15px] font-bold text-foreground transition hover:bg-surface-muted disabled:opacity-50";

/** What the assistant understood: check it, change it in place, then Save. Nothing is saved before that. */
export function ResultCard({
  intent,
  slots,
  groups,
  t,
  saving,
  onSave,
  onEditStart,
  onDiscard,
}: {
  intent: VoiceIntent;
  slots: VoiceIntentSlots;
  groups: ExpenseGroup[];
  t: (key: string) => string;
  saving: boolean;
  onSave: (slots: VoiceIntentSlots) => void;
  onEditStart: () => void;
  onDiscard: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const fields = fieldsFor(intent, slots, groups, t);

  const startEdit = () => {
    onEditStart();
    setDraft(Object.fromEntries(fields.map((f) => [f.key, String(slots[f.key] ?? "")])));
    setError(null);
    setEditing(true);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return onSave(slots);
    const next: Record<string, string | number | undefined> = { ...slots };
    for (const f of fields) {
      const raw = (draft[f.key] ?? "").trim();
      if (f.type === "amount") next[f.key] = Number(raw) > 0 ? Math.round(Number(raw) * 100) / 100 : undefined;
      else next[f.key] = raw || undefined;
    }
    const edited = next as VoiceIntentSlots;
    const missing = firstMissing(intent, edited);
    if (missing) return setError(t(followUpKey(intent, missing)));
    setError(null);
    onSave(edited);
  };

  const control = (f: Field): ReactNode => {
    const common = {
      value: draft[f.key] ?? "",
      onChange: (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [f.key]: e.target.value })),
      className: inputCls,
    };
    if (f.type === "select") {
      return (
        <select {...common}>
          {f.options?.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      );
    }
    if (f.type === "amount") return <input type="number" inputMode="decimal" min="0.01" step="0.01" {...common} />;
    return <input type={f.type} maxLength={f.type === "text" ? 100 : undefined} {...common} />;
  };

  return (
    <form onSubmit={submit} noValidate className="tk-pop rounded-[18px] border border-border bg-surface p-4 shadow-xs">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="rounded-full bg-[var(--primary-soft)] px-3 py-1 text-[13px] font-extrabold text-foreground">{t(KIND_KEY[intent] ?? "vaKindExpense")}</span>
        <button type="button" onClick={onDiscard} disabled={saving} aria-label={t("vaDismiss")} title={t("vaDismiss")} className="inline-grid h-9 w-9 place-items-center rounded-[10px] text-foreground-muted transition hover:bg-surface-muted hover:text-foreground disabled:opacity-50">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      {editing ? (
        <div className="grid gap-3">
          {fields.map((f) => (
            <label key={f.key} className="grid gap-1.5 text-[14px] font-bold text-foreground-muted">
              {f.label}
              {control(f)}
            </label>
          ))}
        </div>
      ) : (
        <div className="d-rows">
          {fields.map((f) => {
            const value = display(f, slots[f.key]);
            return value ? (
              <div key={f.key} className="d-row">
                <span>{f.label}</span>
                <span className="num break-words text-right">{value}</span>
              </div>
            ) : null;
          })}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[14px] font-semibold text-[var(--bad)]">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={editing ? () => setEditing(false) : startEdit} disabled={saving} className={ghostBtn}>
          {editing ? t("vaCancelEdit") : t("vaEdit")}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[14px] bg-[var(--primary)] px-4 text-[15px] font-bold text-[var(--on-primary)] shadow-xs transition hover:bg-[var(--primary-strong)] disabled:opacity-50"
        >
          {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
          {saving ? t("vaSaving") : t("vaSave")}
        </button>
      </div>
    </form>
  );
}
