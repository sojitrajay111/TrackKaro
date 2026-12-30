"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "@/components/theme-provider";
import { Drawer } from "@/components/ui/drawer";
import { useI18n } from "@/i18n";
import { inputCls, todayKey } from "@/lib/form";
import { speak, stopSpeaking } from "@/lib/speak";
import { useLiveSpeech, type LiveSpeechError } from "@/lib/use-live-speech";
import {
  boldSegments,
  defaultSpeechLang,
  doneMessage,
  equalSplits,
  followUpKey,
  smallTalkKey,
  themeCommand,
  voiceT,
  type SpeechLanguage,
} from "@/lib/voice-assistant";
import { useAppSelector } from "@/store";
import { useVoiceIntentMutation, type VoiceIntent, type VoiceIntentResult, type VoiceIntentSlots } from "@/store/api/assistantApi";
import { useAddGroupExpenseMutation, useGetGroupsQuery } from "@/store/api/groupsApi";
import { useAddKhataEntryMutation } from "@/store/api/khataApi";
import { useAddReminderMutation } from "@/store/api/remindersApi";
import { useAddSubscriptionMutation } from "@/store/api/subscriptionsApi";
import { useAddTaskMutation } from "@/store/api/tasksApi";
import { useAddTransactionMutation } from "@/store/api/transactionsApi";
import type { BillingCycle, CategoryName } from "@/store/types";
import { OPEN_VOICE_EVENT } from "./open-voice";
import { ResultCard } from "./result-card";

type Tone = "error" | "success" | "info";
type Turn = {
  id: number;
  role: "user" | "assistant";
  text: string;
  /** `info`: a quiet side note (e.g. no voice for the language). */
  tone?: Tone;
  /** "View" link on a success line. */
  view?: string;
};

const LANGS: { id: SpeechLanguage; label: string }[] = [
  { id: "en-IN", label: "English" },
  { id: "hi-IN", label: "हिंदी" },
  { id: "gu-IN", label: "ગુજરાતી" },
];

const EXAMPLE_KEYS = ["vaEx1", "vaEx2", "vaEx3", "vaEx4", "vaEx5", "vaEx6", "vaEx7"];

const ERROR_KEY: Record<LiveSpeechError, string> = {
  noSpeech: "vaNoSpeech",
  permission: "vaPermission",
  network: "vaNetwork",
  failed: "vaFailed",
};

const MUTE_KEY = "tk.voice-muted";
const readMuted = () => {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
};

/** Where the "View" link after a save goes, per kind. */
function viewTarget(intent: VoiceIntent, slots: VoiceIntentSlots): string {
  switch (intent) {
    case "khata":
      return `/dashboard/khata?person=${encodeURIComponent(slots.personName ?? "")}`;
    case "groupExpense":
      return slots.groupId ? `/dashboard/groups/${slots.groupId}` : "/dashboard/groups";
    case "task":
      return "/dashboard/tasks";
    case "bill":
      return "/dashboard/reminders";
    case "subscription":
      return "/dashboard/subscriptions";
    default:
      return "/dashboard/expenses";
  }
}

/** Mounted once in the dashboard; each opening starts a fresh conversation. */
export function VoiceAssistantHost() {
  const [session, setSession] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOpen = () => {
      setSession((n) => n + 1);
      setOpen(true);
    };
    window.addEventListener(OPEN_VOICE_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_VOICE_EVENT, onOpen);
  }, []);
  if (session === 0) return null;
  return <VoiceAssistant key={session} open={open} onClose={() => setOpen(false)} />;
}

/**
 * The app's voice assistant in the browser: one mic for expenses, income, khata, group splits,
 * tasks, bills, subscriptions, deal searches and money questions. It asks for anything missing,
 * shows what it understood, and saves only when the user presses Save. Typing does the same.
 */
function VoiceAssistant({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { lang } = useI18n();
  const { setTheme } = useTheme();
  const userName = useAppSelector((s) => s.auth.user?.name);

  // The language chip sets the whole conversation: what we listen for, the examples, the
  // questions and the spoken replies.
  const [speechLang, setSpeechLang] = useState<SpeechLanguage>(() => defaultSpeechLang(lang));
  const t = useMemo(() => voiceT(speechLang), [speechLang]);
  const [muted, setMuted] = useState(readMuted);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState<VoiceIntentResult | null>(null);
  const [askedFor, setAskedFor] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "thinking" | "saving">("idle");
  const [typed, setTyped] = useState("");

  const closed = useRef(false);
  const mutedRef = useRef(muted);
  const micBlocked = useRef(false);
  const noVoiceNoted = useRef(new Set<SpeechLanguage>());
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const [voiceIntent] = useVoiceIntentMutation();
  const [addTransaction] = useAddTransactionMutation();
  const [addKhataEntry] = useAddKhataEntryMutation();
  const [addGroupExpense] = useAddGroupExpenseMutation();
  const [addTask] = useAddTaskMutation();
  const [addReminder] = useAddReminderMutation();
  const [addSubscription] = useAddSubscriptionMutation();
  const { data: allGroups = [] } = useGetGroupsQuery();
  const groups = allGroups.filter((g) => !g.archived || g.id === pending?.slots.groupId);

  const pushTurn = (turn: Omit<Turn, "id">) => setTurns((prev) => [...prev, { ...turn, id: prev.length + 1 }]);

  // `processText` is defined further down; the ref always holds the latest one.
  const heardRef = useRef<(text: string) => void>(() => {});
  const speech = useLiveSpeech(
    (text) => heardRef.current(text),
    (error) => {
      if (closed.current) return;
      if (error === "permission") micBlocked.current = true;
      pushTurn({ role: "assistant", text: t(ERROR_KEY[error]), tone: "error" });
    }
  );

  const listen = (language: SpeechLanguage = speechLang) => {
    stopSpeaking();
    speech.start(language);
  };

  /** Re-open the mic for an answer; where the mic can't be used, get the text box ready instead. */
  const listenForAnswer = () => {
    if (closed.current) return;
    if (!speech.supported || micBlocked.current) inputRef.current?.focus();
    else listen();
  };

  /** Show (and, unless muted, speak) a reply. `listenAfter` re-opens the mic for the answer. */
  const say = async (text: string, opts: { tone?: Tone; view?: string; listenAfter?: boolean } = {}) => {
    if (closed.current) return;
    pushTurn({ role: "assistant", text, tone: opts.tone, view: opts.view });
    if (!mutedRef.current) {
      const how = await speak(text, speechLang);
      if (how === "stopped" || closed.current) return;
      if (how === "noVoice" && !noVoiceNoted.current.has(speechLang)) {
        // No voice for this language in the browser: text only, and say so once.
        noVoiceNoted.current.add(speechLang);
        const label = LANGS.find((l) => l.id === speechLang)?.label ?? speechLang;
        pushTurn({ role: "assistant", text: t("vaNoVoice").replaceAll("{lang}", label), tone: "info" });
      }
    }
    if (opts.listenAfter) listenForAnswer();
  };

  const discard = () => {
    setPending(null);
    setAskedFor(null);
  };

  const handleResult = (r: VoiceIntentResult) => {
    if (r.intent === "unknown" || r.intent === "question") {
      discard();
      const answer = r.intent === "question" ? r.answer?.trim() : undefined;
      void say(answer || t("vaNotUnderstood"), { tone: answer ? undefined : "error" });
      return;
    }
    if (r.intent === "dealSearch" && r.slots.query && r.missing.length === 0) {
      const q = r.slots.query;
      discard();
      void say(t("vaSearching").replace("{query}", q));
      setTimeout(() => {
        if (closed.current) return;
        onClose();
        router.push(`/dashboard/deals?q=${encodeURIComponent(q)}`);
      }, 900);
      return;
    }
    setPending(r);
    const next = r.missing[0];
    setAskedFor(next ?? null);
    if (next) void say(t(followUpKey(r.intent, next)), { listenAfter: true });
    else void say(t("vaReady"));
  };

  const processText = async (raw: string) => {
    const text = raw.trim();
    if (!text || closed.current || status !== "idle") return;
    speech.cancel();
    stopSpeaking();
    pushTurn({ role: "user", text });
    // Theme changes, greetings and thanks are answered right here, no trip to the server.
    const theme = themeCommand(text);
    if (theme) {
      setTheme(theme);
      void say(t(theme === "dark" ? "vaThemeDark" : theme === "light" ? "vaThemeLight" : "vaThemeSystem"), { tone: "success" });
      return;
    }
    const small = smallTalkKey(text);
    if (small) {
      const firstName = userName?.trim().split(/\s+/)[0];
      void say(small === "vaGreeting" && firstName ? t("vaGreetingName").replace("{name}", firstName) : t(small));
      return;
    }
    setStatus("thinking");
    try {
      const previous = pending && askedFor ? { intent: pending.intent, slots: pending.slots, askedFor } : undefined;
      const result = await voiceIntent({ text, previous }).unwrap();
      if (!closed.current) handleResult(result);
    } catch (err) {
      const offline = (err as { status?: unknown })?.status === "FETCH_ERROR";
      void say(t(offline ? "vaNetwork" : "vaFailed"), { tone: "error" });
    } finally {
      setStatus("idle");
    }
  };

  useEffect(() => {
    heardRef.current = (text) => void processText(text);
  });

  const save = async (intent: VoiceIntent, slots: VoiceIntentSlots) => {
    const today = todayKey();
    const title = slots.title ?? "";
    const amount = slots.amount ?? 0;
    const group = groups.find((g) => g.id === slots.groupId);
    speech.cancel();
    stopSpeaking();
    setStatus("saving");
    try {
      switch (intent) {
        case "expense":
        case "income":
          await addTransaction({
            title,
            merchant: title,
            amount,
            type: intent,
            category: (slots.category as CategoryName | undefined) ?? "Other",
            date: slots.date ?? today,
            paymentMethod: slots.paymentMethod ?? "UPI",
            scope: "Personal",
            notes: slots.notes,
          }).unwrap();
          break;
        case "khata":
          await addKhataEntry({
            personName: slots.personName ?? "",
            amount,
            type: slots.khataType ?? "gave",
            date: slots.date ?? today,
            notes: slots.notes,
          }).unwrap();
          break;
        case "groupExpense": {
          if (!group) throw new Error("group not found");
          const names = group.members.filter((m) => !m.hasLeft).map((m) => m.name);
          const paidBy =
            group.currentMemberName ??
            group.members.find((m) => m.isCurrentUser)?.name ??
            names.find((n) => n.toLowerCase() === "you") ??
            names[0];
          await addGroupExpense({
            groupId: group.id,
            title,
            totalAmount: amount,
            date: slots.date ?? today,
            paidBy,
            splitType: "equal",
            splits: equalSplits(amount, names),
            notes: slots.notes,
          }).unwrap();
          break;
        }
        case "task": {
          const task = {
            title,
            dueDate: slots.dueDate ?? today,
            dueTime: slots.dueTime,
            priority: slots.priority ?? ("medium" as const),
            scope: "personal",
            notes: slots.notes,
          };
          await addTask(task).unwrap();
          break;
        }
        case "bill": {
          const frequency = slots.frequency ?? "One-time";
          const dueDate = slots.dueDate ?? today;
          const bill = {
            title,
            amount,
            category: (slots.category as CategoryName | undefined) ?? ("Bills" as const),
            dueDate,
            reminderDate: dueDate,
            frequency,
            status: "pending" as const,
            scope: "Personal",
            localAlert: true,
            autoRoll: frequency !== "One-time",
          };
          await addReminder(bill).unwrap();
          break;
        }
        case "subscription": {
          const sub = {
            name: title,
            amount,
            category: (slots.category as CategoryName | undefined) ?? ("Subscriptions" as const),
            // The backend also takes Quarterly, which the website's own form doesn't offer.
            billingCycle: (slots.billingCycle ?? "Monthly") as BillingCycle,
            nextBillingDate: slots.nextBillingDate ?? today,
            icon: "repeat",
            remindBeforeDays: 3,
          };
          await addSubscription(sub).unwrap();
          break;
        }
        default:
          return;
      }
      discard();
      void say(doneMessage(intent, slots, t, group?.name), { tone: "success", view: viewTarget(intent, slots) });
    } catch {
      void say(t("vaSaveFailed"), { tone: "error" });
    } finally {
      setStatus("idle");
    }
  };

  // Listen straight away on opening, like tapping a smart speaker; go quiet on closing.
  const autoStart = useRef(listenForAnswer);
  const cancelSpeech = speech.cancel;
  useEffect(() => {
    closed.current = !open;
    if (!open) return;
    const id = setTimeout(() => autoStart.current(), 450);
    return () => {
      clearTimeout(id);
      closed.current = true;
      cancelSpeech();
      stopSpeaking();
    };
  }, [open, cancelSpeech]);

  useEffect(() => {
    if (turns.length) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, pending, status]);

  const changeLang = (next: SpeechLanguage) => {
    if (next === speechLang) return;
    setSpeechLang(next);
    stopSpeaking();
    if (speech.listening) listen(next);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    mutedRef.current = next;
    if (next) stopSpeaking();
    try {
      localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      // storage blocked: keep it for this conversation
    }
  };

  const toggleMic = () => {
    if (speech.listening) speech.stop();
    else {
      micBlocked.current = false;
      listen();
    }
  };

  const submitTyped = (e: FormEvent) => {
    e.preventDefault();
    if (busy || !typed.trim()) return;
    const text = typed;
    setTyped("");
    void processText(text);
  };

  const busy = status !== "idle";
  const complete = pending && pending.missing.length === 0 ? pending : null;
  const statusLine = speech.listening
    ? speech.partial || t("vaListening")
    : status === "thinking"
      ? t("vaThinking")
      : status === "saving"
        ? t("vaSaving")
        : speech.supported
          ? t("vaTapToSpeak")
          : t("vaUnsupported");
  const choices: { label: string; send: string }[] =
    pending && askedFor === "groupId"
      ? groups.map((g) => ({ label: g.name, send: g.name }))
      : pending && askedFor === "khataType"
        ? [
            { label: t("vaGave"), send: "gave" },
            { label: t("vaTook"), send: "took" },
          ]
        : [];

  const footer = (
    <div className="grid w-full gap-2.5">
      <div className="flex items-center gap-3">
        {speech.supported && (
          <button
            type="button"
            onClick={toggleMic}
            disabled={busy}
            aria-pressed={speech.listening}
            aria-label={speech.listening ? t("vaTapToStop") : t("vaTapToSpeak")}
            title={speech.listening ? t("vaTapToStop") : t("vaTapToSpeak")}
            className="relative inline-grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[var(--primary)] text-[var(--on-primary)] shadow-xs transition hover:bg-[var(--primary-strong)] disabled:opacity-60"
          >
            {speech.listening && <span className="absolute inset-0 animate-ping rounded-full bg-[var(--primary)] opacity-30" aria-hidden="true" />}
            {busy ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <svg className="relative" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {speech.listening ? <path d="M7 7h10v10H7z" fill="currentColor" /> : <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />}
              </svg>
            )}
          </button>
        )}
        <p aria-live="polite" className={`line-clamp-3 min-w-0 flex-1 text-[15px] font-semibold ${speech.listening && speech.partial ? "text-foreground" : "text-foreground-muted"}`}>
          {statusLine}
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={!muted}
          onClick={toggleMute}
          aria-label={muted ? t("vaUnmute") : t("vaMute")}
          title={muted ? t("vaUnmute") : t("vaMute")}
          className="inline-grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border border-border bg-surface text-foreground transition hover:bg-surface-muted"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={muted ? "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" : "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"} />
          </svg>
        </button>
      </div>
      <form onSubmit={submitTyped} className="flex items-center gap-2">
        <input ref={inputRef} value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={500} placeholder={t("vaTypeHere")} aria-label={t("vaTypeHere")} className={`${inputCls} min-w-0 flex-1`} />
        <button
          type="submit"
          disabled={busy || !typed.trim()}
          className="inline-flex h-11 shrink-0 items-center rounded-[14px] bg-[var(--primary)] px-4 text-[15px] font-bold text-[var(--on-primary)] transition hover:bg-[var(--primary-strong)] disabled:opacity-50"
        >
          {t("vaSend")}
        </button>
      </form>
    </div>
  );

  return (
    <Drawer open={open} onClose={onClose} label={t("vaTitle")} footer={footer}>
      <div className="pr-12">
        <h2 className="text-[22px] font-extrabold leading-tight tracking-[-0.025em] text-foreground">{t("vaTitle")}</h2>
        <p className="mt-1 text-[15px] text-foreground-muted">{speech.supported ? t("vaSubtitle") : t("vaUnsupported")}</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Language">
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => changeLang(l.id)}
            aria-pressed={l.id === speechLang}
            className={`inline-flex h-9 items-center rounded-full px-3.5 text-[14px] font-bold transition ${
              l.id === speechLang ? "bg-[var(--primary)] text-[var(--on-primary)] shadow-xs" : "border border-border bg-surface text-foreground-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      {turns.length === 0 ? (
        <div className="grid gap-2">
          <p className="text-[14px] font-bold text-foreground-muted">{t("vaExamplesTitle")}</p>
          {EXAMPLE_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => void processText(t(k))}
              className="rounded-[14px] border border-border bg-surface px-4 py-2.5 text-left text-[15px] font-semibold text-foreground transition hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]"
            >
              “{t(k)}”
            </button>
          ))}
        </div>
      ) : (
        <div className="grid gap-3" role="log">
          {turns.map((turn) => (
            <div key={turn.id} className={`tk-pop flex ${turn.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[88%] whitespace-pre-wrap break-words rounded-[18px] px-4 py-2.5 text-[15px] leading-relaxed ${
                  turn.role === "user"
                    ? "rounded-br-[6px] bg-[var(--primary)] text-[var(--on-primary)]"
                    : `rounded-bl-[6px] border border-border ${
                        turn.tone === "error"
                          ? "bg-[color-mix(in_srgb,var(--bad)_8%,transparent)] text-[var(--bad)]"
                          : turn.tone === "success"
                            ? "bg-[var(--primary-soft)] text-foreground"
                            : turn.tone === "info"
                              ? "bg-[var(--surface-2)] text-foreground-muted"
                              : "bg-[var(--surface-2)] text-foreground"
                      }`
                }`}
              >
                {turn.role === "user" ? turn.text : boldSegments(turn.text).map((s, i) => (s.bold ? <strong key={i}>{s.text}</strong> : <span key={i}>{s.text}</span>))}
                {turn.view && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push(turn.view!);
                    }}
                    className="mt-2 flex h-9 items-center rounded-[10px] border border-border bg-surface px-3 text-[14px] font-bold text-foreground transition hover:bg-surface-muted"
                  >
                    {t("vaView")}
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Quick answers for the follow-up question */}
          {choices.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {choices.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={busy}
                  onClick={() => void processText(c.send)}
                  className="inline-flex min-h-9 items-center rounded-full border border-[var(--primary)] px-3.5 py-1 text-[14px] font-bold text-foreground transition hover:bg-[var(--primary-soft)] disabled:opacity-50"
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {complete && (
            <ResultCard
              key={turns.findLast((turn) => turn.role === "user")?.id}
              intent={complete.intent}
              slots={complete.slots}
              groups={groups}
              t={t}
              saving={status === "saving"}
              onSave={(slots) => void save(complete.intent, slots)}
              onEditStart={() => {
                speech.cancel();
                stopSpeaking();
              }}
              onDiscard={discard}
            />
          )}
        </div>
      )}
      {/* The scroll margin keeps the end clear of the pinned mic bar. */}
      <div ref={endRef} className="scroll-mb-44" />
    </Drawer>
  );
}
