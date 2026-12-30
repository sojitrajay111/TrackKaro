"use client";

import { useState, useSyncExternalStore } from "react";
import { inputCls } from "@/lib/form";
import { buildUpiPayLink, isValidUpiId, readSavedUpiId, saveUpiId } from "@/lib/upi";
import { useAppSelector } from "@/store";

const btn =
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[12px] bg-[var(--primary)] px-4 text-[15px] font-bold text-[var(--on-primary)] transition hover:bg-[var(--primary-strong)] disabled:opacity-50";

interface UpiPayBoxProps {
  payeeName: string;
  /** Identifies one person, so a typed UPI ID is never offered for somebody else. */
  payeeKey: string;
  amount: number;
  note?: string;
  /** From the payee's own profile. When set it can't be edited here. */
  profileUpiId?: string;
}

/**
 * Pay someone by UPI: opens their UPI app on a phone, copies the UPI ID on a computer. TrackKaro
 * can't see whether the payment went through, so recording it stays a separate step.
 */
export function UpiPayBox(props: UpiPayBoxProps) {
  // A different payee starts clean: the field must never carry over from the last person.
  return <PayBox key={props.payeeKey} {...props} />;
}

function PayBox({ payeeName, payeeKey, amount, note, profileUpiId }: UpiPayBoxProps) {
  const userId = useAppSelector((s) => s.auth.user?.id ?? "");
  const [typed, setTyped] = useState(() => readSavedUpiId(userId, payeeKey));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const isPhone = useSyncExternalStore(
    () => () => {},
    () => /Android|iPhone|iPod/i.test(navigator.userAgent),
    () => false
  );
  const upiId = (profileUpiId || typed).trim();

  /** Checks and remembers the ID; false when it can't be used. */
  const ready = () => {
    if (!isValidUpiId(upiId)) {
      setMessage({ ok: false, text: "Enter a valid UPI ID, for example name@okaxis." });
      return false;
    }
    if (!profileUpiId) saveUpiId(userId, payeeKey, upiId);
    setMessage(null);
    return true;
  };

  const copy = async () => {
    if (!ready()) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setMessage({ ok: true, text: "UPI ID copied. Paste it in your UPI app." });
    } catch {
      setMessage({ ok: false, text: "Couldn't copy. Select the UPI ID and copy it yourself." });
    }
  };

  const pay = () => {
    if (ready()) window.location.href = buildUpiPayLink({ upiId, payeeName, amount, note });
  };

  return (
    <div className="grid gap-2 rounded-[14px] border border-border bg-[var(--surface-2)] p-3">
      <span className="truncate text-[14px] font-bold text-foreground-muted">UPI ID of {payeeName}</span>
      <div className="flex flex-wrap items-center gap-2">
        {profileUpiId ? (
          <b className="min-w-0 flex-1 select-all break-all text-[15px] font-bold text-foreground">{profileUpiId}</b>
        ) : (
          <input
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setMessage(null);
            }}
            placeholder="name@bank"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label={`UPI ID of ${payeeName}`}
            className={`${inputCls} !w-auto min-w-[150px] flex-1`}
          />
        )}
        {isPhone ? (
          <button type="button" onClick={pay} disabled={!upiId || !(amount > 0)} className={btn}>
            Pay with UPI
          </button>
        ) : (
          <button type="button" onClick={() => void copy()} disabled={!upiId} className={btn}>
            Copy UPI ID
          </button>
        )}
      </div>
      {message && (
        <p role="status" className={`text-[14px] font-semibold ${message.ok ? "text-[var(--good)]" : "text-[var(--bad)]"}`}>
          {message.text}
        </p>
      )}
      <p className="text-[13px] leading-relaxed text-foreground-muted">
        Check the name shown in your UPI app before you pay. Paying doesn&apos;t record anything here; do that once the payment goes through.
      </p>
    </div>
  );
}
