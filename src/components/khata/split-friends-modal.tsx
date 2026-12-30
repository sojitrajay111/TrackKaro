"use client";

import { useState, type FormEvent } from "react";
import { ContactPickerButton } from "@/components/ui/contact-picker-button";
import { Modal, ModalField, ModalFooter } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { CATEGORIES } from "@/lib/finance";
import { apiErrorMessage, fmtINR, inputCls, todayKey } from "@/lib/form";
import { equalFriendShares, exactFriendShares } from "@/lib/friend-split";
import { useSplitWithFriendsMutation } from "@/store/api/khataApi";

type Friend = { personName: string; phone?: string };
const ME = "";
const MAX_FRIENDS = 20;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Split one expense with khata contacts, no group needed (POST /khata/split). */
export function SplitFriendsModal({ isOpen, onClose, people, onSaved }: { isOpen: boolean; onClose: () => void; people: Friend[]; onSaved: (message: string) => void }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Split with friends" description="One bill, no group needed. Each share goes into your khata." maxWidth="xl">
      {isOpen && <SplitForm onClose={onClose} people={people} onSaved={onSaved} />}
    </Modal>
  );
}

function SplitForm({ onClose, people, onSaved }: { onClose: () => void; people: Friend[]; onSaved: (message: string) => void }) {
  const [split, { isLoading }] = useSplitWithFriendsMutation();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayKey);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [draftName, setDraftName] = useState("");
  const [draftPhone, setDraftPhone] = useState("");
  const [paidBy, setPaidBy] = useState(ME);
  const [mode, setMode] = useState<"equal" | "exact">("equal");
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [addSpending, setAddSpending] = useState(true);
  const [category, setCategory] = useState<string>("Food");
  const [error, setError] = useState<string | null>(null);

  const total = Math.round((parseFloat(amount) || 0) * 100) / 100;
  const names = friends.map((f) => f.personName);
  const shares = mode === "equal" ? equalFriendShares(total, names) : exactFriendShares(total, names, typed);
  const suggestions = people.filter((p) => !names.some((n) => same(n, p.personName))).slice(0, 12);

  const addFriend = (name: string, phone?: string) => {
    const personName = name.trim();
    if (!personName) return;
    if (names.some((n) => same(n, personName))) return setError(`"${personName}" is already in this split.`);
    if (friends.length >= MAX_FRIENDS) return setError(`You can split with up to ${MAX_FRIENDS} friends.`);
    setError(null);
    setFriends((list) => [...list, { personName, phone: phone?.trim() || undefined }]);
  };
  const addDraft = () => {
    // Reuse the khata name and phone when this person is already there.
    const known = people.find((p) => same(p.personName, draftName));
    addFriend(known?.personName ?? draftName, draftPhone || known?.phone);
    setDraftName("");
    setDraftPhone("");
  };
  const removeFriend = (name: string) => {
    setFriends((list) => list.filter((f) => f.personName !== name));
    if (paidBy === name) setPaidBy(ME);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError("Say what the bill was for.");
    if (!(total > 0)) return setError("Enter the total bill.");
    if (friends.length === 0) return setError("Add at least one friend.");
    if (shares.myShare < 0) return setError("Your friends' shares add up to more than the total.");
    const empty = shares.friends.find((f) => !(f.amount > 0));
    if (empty) return setError(`Enter ${empty.personName}'s share.`);
    if (paidBy !== ME && shares.myShare === 0) return setError("Your share is zero, so there is nothing to record.");
    setError(null);
    try {
      await split({
        title: title.trim(),
        totalAmount: total,
        date,
        friends: shares.friends.map((f, i) => ({ ...f, phone: friends[i].phone })),
        paidBy: paidBy || undefined,
        spendingCategory: addSpending && shares.myShare > 0 ? category : undefined,
      }).unwrap();
      onSaved(paidBy === ME ? "Split added to your khata" : `Added: you owe ${paidBy} ${fmtINR(shares.myShare)}`);
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't save the split. Check your connection and try again."));
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <ModalField label="What was it for?">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="e.g. Dinner, cab, movie tickets" className={inputCls} />
      </ModalField>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ModalField label="Total bill (₹)">
          <input type="number" min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 1200" className={inputCls} />
        </ModalField>
        <ModalField label="Date">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value || todayKey())} className={inputCls} />
        </ModalField>
      </div>

      <ModalField label="Friends">
        {suggestions.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {suggestions.map((p) => (
              <button
                key={p.personName}
                type="button"
                onClick={() => addFriend(p.personName, p.phone)}
                className="inline-flex h-9 shrink-0 items-center rounded-full border border-border bg-surface px-3.5 text-[14px] font-bold text-foreground transition hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]"
              >
                + {p.personName}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <input
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addDraft();
              }
            }}
            maxLength={100}
            placeholder="Friend's name"
            aria-label="Friend's name"
            className={`${inputCls} !w-auto min-w-[140px] flex-[2]`}
          />
          <input type="tel" value={draftPhone} onChange={(e) => setDraftPhone(e.target.value)} maxLength={20} placeholder="Phone (optional)" aria-label="Phone (optional)" className={`${inputCls} !w-auto min-w-[120px] flex-1`} />
          <button type="button" onClick={addDraft} disabled={!draftName.trim()} className="inline-flex h-11 shrink-0 items-center rounded-[12px] border border-border bg-surface px-4 text-[15px] font-bold text-foreground transition hover:bg-surface-muted disabled:opacity-50">
            Add
          </button>
        </div>
        <ContactPickerButton onPick={addFriend} />
      </ModalField>

      {friends.length > 0 && (
        <>
          <ModalField label="Who paid?">
            <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className={inputCls}>
              <option value={ME}>You</option>
              {names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </ModalField>
          <Segmented
            label="How to split"
            value={mode}
            onChange={setMode}
            options={[
              { value: "equal", label: "Equally" },
              { value: "exact", label: "Exact amounts" },
            ]}
          />
          <ul className="space-y-1.5">
            {shares.friends.map((f) => (
              <li key={f.personName} className="flex items-center gap-2.5 rounded-[12px] border border-border bg-[var(--surface-2)] px-3 py-2 text-[15px]">
                <span className="min-w-0 flex-1 truncate font-bold text-foreground">{f.personName}</span>
                {mode === "exact" ? (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={typed[f.personName] ?? ""}
                    onChange={(e) => setTyped((s) => ({ ...s, [f.personName]: e.target.value }))}
                    placeholder="₹0"
                    aria-label={`${f.personName}'s share`}
                    className={`${inputCls.replace("h-11", "h-9").replace("w-full", "w-28")} tk-compact text-right`}
                  />
                ) : (
                  <b className="font-extrabold text-foreground num">{fmtINR(f.amount)}</b>
                )}
                <button
                  type="button"
                  onClick={() => removeFriend(f.personName)}
                  aria-label={`Remove ${f.personName}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-foreground-muted hover:bg-[color-mix(in_srgb,var(--rose)_14%,transparent)] hover:text-[var(--bad)]"
                >
                  ✕
                </button>
              </li>
            ))}
            <li className="flex items-center gap-2.5 rounded-[12px] border border-border px-3 py-2.5 text-[15px]">
              <span className="flex-1 font-bold text-foreground">You</span>
              <b className={`font-extrabold num ${shares.myShare < 0 ? "text-[var(--bad)]" : "text-foreground"}`}>{shares.myShare < 0 ? `${fmtINR(shares.myShare)} over` : fmtINR(shares.myShare)}</b>
            </li>
          </ul>
          {paidBy !== ME && (
            <p className="text-[14px] text-foreground-muted">
              Only what you owe {paidBy} goes into your khata. What the others owe {paidBy} isn&apos;t yours to track.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-border px-3 py-2.5">
            <label className="flex min-w-[200px] flex-1 cursor-pointer items-center gap-2.5 text-[15px] font-bold text-foreground">
              <input type="checkbox" checked={addSpending} onChange={(e) => setAddSpending(e.target.checked)} />
              Add my share to my spending
            </label>
            {addSpending && (
              <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Spending category" className={inputCls.replace("w-full", "w-auto")}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="text-[15px] font-[650] text-[var(--bad)]">
          {error}
        </p>
      )}
      <ModalFooter onCancel={onClose} confirmLabel="Save split" isSubmitting={isLoading} />
    </form>
  );
}
