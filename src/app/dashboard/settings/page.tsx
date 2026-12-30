"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTheme } from "@/components/theme-provider";
import { avatarTint } from "@/lib/avatar";
import { Segmented } from "@/components/ui/segmented";
import { useI18n } from "@/i18n";
import type { Lang } from "@/i18n/translations";
import type { Theme } from "@/components/theme-provider";
import { useAppDispatch, useAppSelector } from "@/store";
import { isValidUpiId } from "@/lib/upi";
import { useDeleteAccountMutation, useDeleteAllDataMutation, useLogoutAllMutation, useSignOut, useUpdateProfileMutation } from "@/store/api/authApi";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { openPdfReport } from "@/lib/report";
import { SITE } from "@/lib/site";
import { DESKTOP_ALERTS_KEY, desktopAlertsOn } from "@/components/dashboard/desktop-notifications";
import { tasksApi } from "@/store/api/tasksApi";
import { subscriptionsApi } from "@/store/api/subscriptionsApi";
import { transactionsApi } from "@/store/api/transactionsApi";
import { khataApi } from "@/store/api/khataApi";
import { budgetsApi } from "@/store/api/budgetsApi";
import { remindersApi } from "@/store/api/remindersApi";
import { groupsApi } from "@/store/api/groupsApi";
import { todayKey } from "@/lib/form";
import { replaceQueue } from "@/lib/offline-queue";
import { apiSlice } from "@/store/api/apiSlice";
import { logOut } from "@/store/slices/authSlice";

type SectionId = "profile" | "appearance" | "notifications" | "data";
type Gender = "male" | "female" | "other" | "unspecified";
type Hue = "emerald" | "blue" | "indigo" | "purple" | "pink" | "orange" | "teal" | "danger";

/* -------------------------------------------------------------------------- */
/* Icons (24px grid, stroked)                                                 */
/* -------------------------------------------------------------------------- */

function Icon({ d, size = 18, children }: { d?: string; size?: number; children?: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d ? <path d={d} /> : children}
    </svg>
  );
}

const ICONS = {
  user: (
    <Icon>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6" />
    </Icon>
  ),
  mail: (
    <Icon>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </Icon>
  ),
  upi: <Icon d="M4 8.5h14M14.5 5 18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19" />,
  phone: <Icon d="M5 4.5h3l1.5 4-2 1.3a10 10 0 0 0 6.7 6.7l1.3-2 4 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 6.5a2 2 0 0 1 2-2Z" />,
  bell: (
    <Icon>
      <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </Icon>
  ),
  palette: (
    <Icon>
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.4-1.3-1.6-1.3-2.8 0-.9.7-1.5 1.6-1.5h2.2a4.2 4.2 0 0 0 4.2-4.2c0-3.8-3.8-6.8-8.5-6.8Z" />
      <circle cx="7.8" cy="11" r="1.1" />
      <circle cx="10.5" cy="7.4" r="1.1" />
      <circle cx="15" cy="7.8" r="1.1" />
    </Icon>
  ),
  layers: (
    <Icon>
      <path d="m12 4 8.5 4.5L12 13 3.5 8.5z" />
      <path d="m3.5 12.5 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5" />
    </Icon>
  ),
  moon: <Icon d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" size={16} />,
  sun: (
    <Icon size={16}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </Icon>
  ),
  auto: (
    <Icon size={16}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="currentColor" stroke="none" />
    </Icon>
  ),
  globe: (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5s1.2-6.1 3.5-8.5Z" />
    </Icon>
  ),
  flag: <Icon d="M5.5 21V4.5M5.5 4.5h11l-2 4 2 4h-11" />,
  calendar: (
    <Icon>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </Icon>
  ),
  inbox: (
    <Icon>
      <path d="M4 13.5 6.3 6a2 2 0 0 1 1.9-1.5h7.6A2 2 0 0 1 17.7 6l2.3 7.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <path d="M4 13.5h4.5l1.5 2.5h4l1.5-2.5H20" />
    </Icon>
  ),
  download: <Icon d="M12 4v11.5M7 10.5l5 5 5-5M5 20h14" />,
  shield: <Icon d="M12 3.5 19 6v5.5c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6z" />,
  doc: (
    <Icon>
      <path d="M7 3.5h7l4.5 4.5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13.5a2 2 0 0 1 2-2Z" />
      <path d="M14 3.5V8h4.5M8.5 13h7M8.5 16.5h5" />
    </Icon>
  ),
  logout: <Icon d="M14.5 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3M10 16.5 5.5 12 10 7.5M5.5 12h10" />,
  devices: <Icon d="M4 5.5h12v9H4zM8 18.5h4M10 14.5v4M17.5 9.5H20v9h-4.5v-2" />,
  trash: <Icon d="M5 7h14M10 11v6M14 11v6M6.5 7l1 12.5h9l1-12.5M9.5 7V4.5h5V7" />,
  person: <Icon d="M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20a7 7 0 0 1 14 0" />,
  replay: <Icon d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4" />,
  chevron: <Icon d="m9.5 6 6 6-6 6" size={16} />,
};

/* -------------------------------------------------------------------------- */
/* Building blocks                                                            */
/* -------------------------------------------------------------------------- */

function PIcon({ hue, children }: { hue: Hue; children: ReactNode }) {
  return (
    <span className={`picon hue--${hue}`} aria-hidden="true">
      {children}
    </span>
  );
}

function SettingsGroup({
  id,
  title,
  subtitle,
  children,
}: {
  id: SectionId;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section
      id={`set-${id}`}
      aria-labelledby={`set-${id}-t`}
      className="rounded-[22px] border border-border bg-surface p-5 shadow-xs scroll-mt-24"
    >
      <header className="mb-3 px-1">
        <h2 id={`set-${id}-t`} className="text-[17px] font-extrabold tracking-[-0.015em] text-foreground">
          {title}
        </h2>
        <p className="mt-0.5 text-[14px] font-medium text-foreground-muted">{subtitle}</p>
      </header>
      {children}
    </section>
  );
}

/** One row: tinted icon, label + hint, control on the right. */
function Cell({
  hue,
  icon,
  label,
  hint,
  htmlFor,
  block,
  children,
}: {
  hue: Hue;
  icon: ReactNode;
  label: string;
  hint?: ReactNode;
  htmlFor?: string;
  block?: boolean;
  children?: ReactNode;
}) {
  const Text = htmlFor ? "label" : "span";
  return (
    <li className="flex items-start gap-3.5 py-[13px] px-0.5">
      <PIcon hue={hue}>{icon}</PIcon>
      <div
        className={`flex-1 min-w-0 flex gap-3 ${
          block ? "flex-col" : "flex-col sm:flex-row sm:items-center sm:justify-between"
        } min-h-[2.125rem] justify-center`}
      >
        <Text htmlFor={htmlFor} className="min-w-0">
          <b className="block text-[16px] font-[750] text-foreground">{label}</b>
          {hint && <small className="block text-[14px] text-foreground-muted mt-0.5">{hint}</small>}
        </Text>
        {children && <div className="min-w-0 max-w-full">{children}</div>}
      </div>
    </li>
  );
}

/** Tappable row that acts as a button or link, with a trailing chevron. */
function LinkCell({
  hue,
  icon,
  label,
  hint,
  onClick,
  href,
  danger,
  disabled,
}: {
  hue: Hue;
  icon: ReactNode;
  label: string;
  hint?: ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  const inner = (
    <>
      <PIcon hue={hue}>{icon}</PIcon>
      <span className="flex-1 min-w-0 text-left">
        <b className={`block text-[16px] font-[750] ${danger ? "text-[var(--bad)]" : "text-foreground"}`}>
          {label}
        </b>
        {hint && <small className="block text-[14px] text-foreground-muted mt-0.5">{hint}</small>}
      </span>
      <span className="text-foreground-muted">{ICONS.chevron}</span>
    </>
  );
  const cls =
    "w-full flex items-center gap-3.5 py-[13px] px-1.5 rounded-[14px] transition hover:bg-[var(--surface-2)] disabled:opacity-60";
  return (
    <li>
      {href ? (
        <Link href={href} className={cls}>
          {inner}
        </Link>
      ) : (
        <button type="button" onClick={onClick} disabled={disabled} className={cls}>
          {inner}
        </button>
      )}
    </li>
  );
}

const inputCls =
  "h-11 w-full sm:w-64 rounded-[12px] border border-[var(--line-2)] bg-surface px-[13px] text-[15px] font-medium text-foreground placeholder:text-[var(--faint)] focus:outline-none focus:border-[var(--primary)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_16%,transparent)] transition";

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

interface NotifPrefs {
  budgetAlerts: boolean;
  billReminders: boolean;
  dailyDigest: boolean;
}

const NOTIF_PREFS_KEY = "trackkaro_notification_prefs";
const DEFAULT_NOTIF_PREFS: NotifPrefs = { budgetAlerts: true, billReminders: true, dailyDigest: false };

function loadNotifPrefs(): NotifPrefs {
  try {
    const raw = localStorage.getItem(NOTIF_PREFS_KEY);
    return raw ? { ...DEFAULT_NOTIF_PREFS, ...(JSON.parse(raw) as Partial<NotifPrefs>) } : DEFAULT_NOTIF_PREFS;
  } catch {
    return DEFAULT_NOTIF_PREFS;
  }
}

const SECTIONS: { id: SectionId; label: string; hue: Hue; icon: ReactNode }[] = [
  { id: "profile", label: "Profile", hue: "blue", icon: ICONS.user },
  { id: "appearance", label: "Appearance", hue: "purple", icon: ICONS.palette },
  { id: "notifications", label: "Notifications", hue: "pink", icon: ICONS.bell },
  { id: "data", label: "Data & privacy", hue: "teal", icon: ICONS.layers },
];

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { lang, setLang } = useI18n();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const { signOut, isSigningOut } = useSignOut();
  const [updateProfile, { isLoading: isSavingProfile }] = useUpdateProfileMutation();

  // Profile (saved to the server with PATCH /users/me)
  const [profileName, setProfileName] = useState(user?.name ?? "");
  const [profilePhone, setProfilePhone] = useState(user?.phone ?? "");
  // Gender tunes deal suggestions (same as the app); "unspecified" = prefer not to say.
  const [profileGender, setProfileGender] = useState<Gender>(user?.gender ?? "unspecified");
  const [profileUpi, setProfileUpi] = useState(user?.upiId ?? "");
  const upiInvalid = profileUpi.trim() !== "" && !isValidUpiId(profileUpi);
  const [profileStatus, setProfileStatus] = useState<"idle" | "saved" | "error">("idle");
  const profileDirty =
    profileName.trim() !== (user?.name ?? "") ||
    profilePhone.trim() !== (user?.phone ?? "") ||
    profileUpi.trim() !== (user?.upiId ?? "") ||
    profileGender !== (user?.gender ?? "unspecified");

  // Notification toggles, remembered on this browser
  const [prefs, setPrefs] = useState<NotifPrefs>(loadNotifPrefs);
  const setPref = (key: keyof NotifPrefs, value: boolean) => {
    setPrefs((p) => {
      const next = { ...p, [key]: value };
      try {
        localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(next));
      } catch {
        // storage blocked (private mode) — the toggle still works for this visit
      }
      return next;
    });
  };

  // Desktop alerts (browser notifications while TrackKaro is open)
  const [desktopOn, setDesktopOn] = useState(() => (typeof window === "undefined" ? false : desktopAlertsOn()));
  const [desktopMsg, setDesktopMsg] = useState<string | null>(null);
  const toggleDesktop = async (on: boolean) => {
    setDesktopMsg(null);
    if (on) {
      if (typeof Notification === "undefined") {
        setDesktopMsg("This browser doesn't support notifications.");
        return;
      }
      const perm = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      if (perm !== "granted") {
        setDesktopMsg("Notifications are blocked for this site in your browser settings.");
        return;
      }
    }
    try {
      localStorage.setItem(DESKTOP_ALERTS_KEY, on ? "1" : "0");
    } catch {
      // ignore
    }
    setDesktopOn(on);
  };

  // Sign out everywhere / wipe data
  const [logoutAll, { isLoading: isLoggingOutAll }] = useLogoutAllMutation();
  const [deleteAllData, { isLoading: isWiping }] = useDeleteAllDataMutation();
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeText, setWipeText] = useState("");
  const [wipeError, setWipeError] = useState<string | null>(null);
  const [wipeDone, setWipeDone] = useState(false);
  const handleWipe = async () => {
    setWipeError(null);
    try {
      await deleteAllData().unwrap();
      setWipeOpen(false);
      setWipeText("");
      setWipeDone(true);
    } catch {
      setWipeError("Couldn't clear your data. Check your connection and try again.");
    }
  };

  // Delete the account itself (asks for the password again)
  const [deleteAccount, { isLoading: isDeletingAccount }] = useDeleteAccountMutation();
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountPassword, setAccountPassword] = useState("");
  const [accountError, setAccountError] = useState<string | null>(null);
  const handleDeleteAccount = async () => {
    if (!accountPassword) {
      setAccountError("Enter your password to confirm.");
      return;
    }
    setAccountError(null);
    try {
      await deleteAccount({ password: accountPassword }).unwrap();
    } catch (err) {
      const status = (err as { status?: number | string })?.status;
      setAccountError(
        status === 403
          ? "That password is not correct."
          : status === 429
            ? "Too many attempts. Wait a minute and try again."
            : "Couldn't delete your account. Check your connection and try again."
      );
      return;
    }
    // The server already ended every session; unsent offline changes have no account to go to.
    replaceQueue([]);
    dispatch(logOut());
    dispatch(apiSlice.util.resetApiState());
  };

  // PDF report for a date range (defaults to this month so far)
  const [repFrom, setRepFrom] = useState(() => new Date().toISOString().slice(0, 8) + "01");
  const [repTo, setRepTo] = useState(() => todayKey());
  const [repStatus, setRepStatus] = useState<string | null>(null);
  const handlePdfReport = async () => {
    setRepStatus(null);
    const sub = dispatch(transactionsApi.endpoints.getTransactions.initiate());
    try {
      const txs = await sub.unwrap();
      if (!openPdfReport({ from: repFrom, to: repTo, name: user?.name, transactions: txs })) setRepStatus("Allow pop-ups to save the PDF.");
    } catch {
      setRepStatus("Couldn't load your transactions. Try again.");
    } finally {
      sub.unsubscribe();
    }
  };

  // Export Feedback
  const [exportStatus, setExportStatus] = useState<"idle" | "working" | "done" | "error">("idle");

  // Section nav highlights whichever group is in view
  const [active, setActive] = useState<SectionId>("profile");

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(`set-${s.id}`)).filter(
      (el): el is HTMLElement => el !== null
    );
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id.replace("set-", "") as SectionId);
      },
      { rootMargin: "-20% 0px -60% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const goTo = (id: SectionId) => {
    setActive(id);
    document.getElementById(`set-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSaveProfile = async () => {
    if (!profileName.trim() || upiInvalid) return;
    setProfileStatus("idle");
    try {
      await updateProfile({
        name: profileName.trim(),
        phone: profilePhone.trim() || undefined,
        gender: profileGender,
        // Sent only when changed; an empty value removes it.
        upiId: profileUpi.trim() !== (user?.upiId ?? "") ? profileUpi.trim() : undefined,
      }).unwrap();
      setProfileStatus("saved");
    } catch {
      setProfileStatus("error");
    }
  };

  const handleExportData = async () => {
    setExportStatus("working");
    // Fetch (or reuse cached) data from every domain, then release the subscriptions.
    const subs = [
      dispatch(transactionsApi.endpoints.getTransactions.initiate()),
      dispatch(khataApi.endpoints.getKhataEntries.initiate()),
      dispatch(budgetsApi.endpoints.getBudgets.initiate()),
      dispatch(remindersApi.endpoints.getReminders.initiate()),
      dispatch(groupsApi.endpoints.getGroups.initiate()),
      dispatch(subscriptionsApi.endpoints.getSubscriptions.initiate()),
      dispatch(tasksApi.endpoints.getTasks.initiate({ from: "2000-01-01", to: "2100-12-31" })),
    ] as const;
    try {
      const [transactions, khata, budgets, billReminders, groups, subscriptions, tasks] = await Promise.all(
        subs.map((s) => s.unwrap())
      );
      const backup = {
        exportedAt: new Date().toISOString(),
        app: "TrackKaro Web",
        user: { name: user?.name, email: user?.email, phone: user?.phone },
        transactions,
        khata,
        budgets,
        billReminders,
        groups,
        subscriptions,
        tasks,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TrackKaro-backup-${todayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportStatus("done");
      setTimeout(() => setExportStatus("idle"), 3000);
    } catch {
      setExportStatus("error");
    } finally {
      subs.forEach((s) => s.unsubscribe());
    }
  };

  const initials = (profileName || user?.name || "")
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const email = user?.email ?? "";

  const themeOptions: { value: Theme; label: string; icon: ReactNode }[] = [
    { value: "light", label: "Light", icon: ICONS.sun },
    { value: "dark", label: "Dark", icon: ICONS.moon },
    { value: "system", label: "Auto", icon: ICONS.auto },
  ];

  const languageOptions: { value: Lang; label: string }[] = [
    { value: "en", label: "English" },
    { value: "hi", label: "हिंदी" },
    { value: "gu", label: "ગુજરાતી" },
  ];

  const avatar = (size: "md" | "xl") => (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-full font-extrabold tracking-[0.02em] text-[#1e1724] ${
        size === "xl" ? "tk-pop h-[84px] w-[84px] text-[30px]" : "h-11 w-11 text-[15px]"
      }`}
      style={{ background: avatarTint(profileName || email || "?") }}
      aria-hidden="true"
    >
      {initials || "?"}
    </span>
  );

  return (
    <div className="pb-16">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-1.5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[14px] font-[650] text-foreground-muted">
          <span>Account</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9.5 6 6 6-6 6" />
          </svg>
          <span className="text-foreground">Settings</span>
        </nav>
        <h1 className="text-[30px] lg:text-[clamp(1.875rem,2.5vw,2.375rem)] font-extrabold tracking-[-0.04em] leading-[1.08] text-foreground">
          Settings
        </h1>
        <p className="text-[16px] font-medium text-foreground-muted">Your profile, how TrackKaro looks, and when it nudges you.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[272px_minmax(0,1fr)] gap-5 items-start">
        {/* Section nav */}
        <nav
          aria-label="Settings sections"
          className="rounded-[22px] border border-border bg-surface p-3 shadow-xs lg:sticky lg:top-0 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto no-scrollbar"
        >
          <button
            type="button"
            onClick={() => goTo("profile")}
            className="mb-2 flex w-full items-center gap-3 rounded-[16px] p-2 text-left transition hover:bg-[var(--surface-2)]"
          >
            {avatar("md")}
            <span className="min-w-0">
              <b className="block truncate text-[15px] font-bold text-foreground">{profileName || "Your profile"}</b>
              <small className="block truncate text-[13px] text-foreground-muted">{email}</small>
            </span>
          </button>

          <div className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
            {SECTIONS.map((s) => {
              const isActive = active === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goTo(s.id)}
                  aria-current={isActive ? "true" : undefined}
                  className={`shrink-0 flex h-11 items-center gap-3 rounded-[14px] px-2.5 text-left text-[16px] font-[650] transition active:brightness-[0.93] ${
                    isActive ? "bg-[var(--primary)] text-[var(--on-primary)]" : "text-foreground hover:bg-[var(--surface-2)]"
                  }`}
                >
                  <PIcon hue={s.hue}>{s.icon}</PIcon>
                  <span className="flex-1 pr-1">{s.label}</span>
                  <span className={`hidden lg:inline ${isActive ? "opacity-70" : "text-foreground-muted"}`}>{ICONS.chevron}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="space-y-6 min-w-0">
          {/* Profile */}
          <SettingsGroup id="profile" title="Profile" subtitle="How your ledgers and groups see you">
            <div className="mb-2 flex items-center gap-4 rounded-[18px] border border-border bg-[var(--surface-2)] p-4">
              {avatar("xl")}
              <div className="min-w-0">
                <b className="block truncate text-[20px] font-extrabold tracking-[-0.02em] text-foreground">{profileName || "Add your name"}</b>
                <span className="block text-[15px] text-foreground-sub">{profilePhone || "No phone saved"}</span>
                <small className="block truncate text-[14px] text-foreground-muted">{email}</small>
              </div>
            </div>

            <ul className="cells">
              <Cell hue="blue" icon={ICONS.user} label="Name" htmlFor="set-name">
                <input
                  id="set-name"
                  type="text"
                  autoComplete="name"
                  spellCheck={false}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className={inputCls}
                />
              </Cell>
              <Cell hue="indigo" icon={ICONS.mail} label="Email" hint="Used to sign in">
                <span className="text-[15px] font-semibold text-foreground-sub">{email}</span>
              </Cell>
              <Cell hue="emerald" icon={ICONS.phone} label="Phone" htmlFor="set-phone">
                <input
                  id="set-phone"
                  type="tel"
                  autoComplete="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className={inputCls}
                />
              </Cell>
              <Cell hue="teal" icon={ICONS.upi} label="UPI ID" hint="People in your groups can see it, so they can pay you" htmlFor="set-upi">
                <input
                  id="set-upi"
                  type="text"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={100}
                  placeholder="name@bank"
                  aria-invalid={upiInvalid}
                  value={profileUpi}
                  onChange={(e) => setProfileUpi(e.target.value)}
                  className={inputCls}
                />
              </Cell>
              <Cell hue="purple" icon={ICONS.person} label="Gender" hint="Used to suggest relevant deals">
                <Segmented
                  label="Gender"
                  options={[
                    { value: "male", label: "Male" },
                    { value: "female", label: "Female" },
                    { value: "other", label: "Other" },
                    { value: "unspecified", label: "Skip" },
                  ]}
                  value={profileGender}
                  onChange={setProfileGender}
                />
              </Cell>
            </ul>
            <div className="mt-2 flex flex-wrap items-center justify-end gap-3 px-1" aria-live="polite">
              {profileStatus === "saved" && !profileDirty && (
                <span className="text-[14px] font-bold text-[var(--good)]">Profile saved</span>
              )}
              {profileStatus === "error" && (
                <span className="text-[14px] font-bold text-[var(--bad)]">
                  Couldn&apos;t save. Check your connection and try again.
                </span>
              )}
              {upiInvalid && <span className="text-[14px] font-bold text-[var(--bad)]">Enter a valid UPI ID, for example name@okaxis</span>}
              {!profileName.trim() && (
                <span className="text-[14px] font-bold text-[var(--bad)]">Name can&apos;t be empty</span>
              )}
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={!profileDirty || !profileName.trim() || upiInvalid || isSavingProfile}
                className="inline-flex h-11 items-center rounded-[14px] bg-[var(--primary)] px-[18px] text-[16px] font-bold text-[var(--on-primary)] shadow-xs transition hover:bg-[var(--primary-strong)] active:brightness-[0.93] disabled:opacity-40"
              >
                {isSavingProfile ? "Saving…" : "Save changes"}
              </button>
            </div>
          </SettingsGroup>

          {/* Appearance */}
          <SettingsGroup
            id="appearance"
            title="Appearance"
            subtitle="Pick a theme. Auto follows your device."
          >
            <div className="mb-2 grid grid-cols-2 sm:grid-cols-3 gap-3" role="group" aria-label="Theme">
              {themeOptions.map((o) => {
                const on = theme === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={on}
                    onClick={(e) => setTheme(o.value, e.currentTarget)}
                    className={`grid gap-2.5 rounded-[18px] border-[1.5px] p-2.5 text-left font-[750] text-foreground transition ${
                      on
                        ? "border-[var(--primary)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                        : "border-border hover:border-[var(--line-2)]"
                    }`}
                  >
                    <span className={`tk-theme-pic tk-theme-pic--${o.value}`} aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="flex items-center gap-2 px-1 pb-1 text-[15px]">
                      {o.icon}
                      {o.label}
                      {on && (
                        <svg className="ml-auto" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="m5 12.5 4.5 4.5L19 7.5" />
                        </svg>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <ul className="cells">
              <Cell
                hue="blue"
                icon={ICONS.globe}
                label="Language"
                hint="Ledgers, alerts and voice log"
              >
                <Segmented label="Language" options={languageOptions} value={lang} onChange={setLang} />
              </Cell>
            </ul>
          </SettingsGroup>

          {/* Notifications */}
          <SettingsGroup
            id="notifications"
            title="Notifications"
            subtitle="What TrackKaro taps you on the shoulder for. Saved on this browser."
          >
            <ul className="cells">
              <Cell
                hue="orange"
                icon={ICONS.flag}
                label="Budget warnings"
                hint="When a category reaches 75% and 100% of its limit"
                htmlFor="set-n-budget"
              >
                <input
                  id="set-n-budget"
                  type="checkbox"
                  role="switch"
                  className="switch"
                  checked={prefs.budgetAlerts}
                  onChange={(e) => setPref("budgetAlerts", e.target.checked)}
                />
              </Cell>
              <Cell
                hue="pink"
                icon={ICONS.calendar}
                label="Bill reminders"
                hint="3 days before rent, utilities and subscriptions"
                htmlFor="set-n-bills"
              >
                <input
                  id="set-n-bills"
                  type="checkbox"
                  role="switch"
                  className="switch"
                  checked={prefs.billReminders}
                  onChange={(e) => setPref("billReminders", e.target.checked)}
                />
              </Cell>
              <Cell
                hue="teal"
                icon={ICONS.inbox}
                label="Evening digest"
                hint="Day's spending and net udhar change at 8:00 PM"
                htmlFor="set-n-digest"
              >
                <input
                  id="set-n-digest"
                  type="checkbox"
                  role="switch"
                  className="switch"
                  checked={prefs.dailyDigest}
                  onChange={(e) => setPref("dailyDigest", e.target.checked)}
                />
              </Cell>
              <Cell
                hue="emerald"
                icon={ICONS.bell}
                label="Desktop alerts"
                hint={desktopMsg ?? "Pop up new alerts on this computer while TrackKaro is open"}
                htmlFor="set-n-desktop"
              >
                <input
                  id="set-n-desktop"
                  type="checkbox"
                  role="switch"
                  className="switch"
                  checked={desktopOn}
                  onChange={(e) => void toggleDesktop(e.target.checked)}
                />
              </Cell>
            </ul>
          </SettingsGroup>

          {/* Data & privacy */}
          <SettingsGroup
            id="data"
            title="Data & privacy"
            subtitle="Your records are private. We never sell user data."
          >
            <ul className="cells">
              <LinkCell
                hue="emerald"
                icon={ICONS.download}
                label={
                  exportStatus === "working"
                    ? "Preparing backup…"
                    : exportStatus === "done"
                      ? "Downloaded"
                      : exportStatus === "error"
                        ? "Export failed. Try again"
                        : "Export backup as JSON"
                }
                hint="Transactions, khata, budgets, bills, subscriptions, tasks and groups"
                onClick={handleExportData}
                disabled={exportStatus === "working"}
              />
              <Cell hue="indigo" icon={ICONS.doc} label="PDF report" hint={repStatus ?? "Totals, spending by category and every transaction"} block>
                <span className="flex flex-wrap items-center gap-1.5">
                  <input type="date" value={repFrom} max={repTo} onChange={(e) => setRepFrom(e.target.value)} aria-label="From" className={`${inputCls} !h-9 !min-h-0 min-w-0 flex-1 basis-[140px] !text-[14px]`} />
                  <input type="date" value={repTo} min={repFrom} onChange={(e) => setRepTo(e.target.value)} aria-label="To" className={`${inputCls} !h-9 !min-h-0 min-w-0 flex-1 basis-[140px] !text-[14px]`} />
                  <button
                    type="button"
                    onClick={() => void handlePdfReport()}
                    className="inline-flex h-9 items-center rounded-[10px] bg-[var(--primary)] px-3 text-[14px] font-bold text-[var(--on-primary)] transition hover:bg-[var(--primary-strong)]"
                  >
                    Create PDF
                  </button>
                </span>
              </Cell>
              <LinkCell
                hue="blue"
                icon={ICONS.replay}
                label="Replay the welcome tour"
                hint="A quick walk through the main screens"
                onClick={() => window.dispatchEvent(new Event("tk:replay-tour"))}
              />
              <LinkCell
                hue="teal"
                icon={ICONS.mail}
                label="Contact support"
                hint={SITE.supportEmail}
                href={`mailto:${SITE.supportEmail}?subject=${encodeURIComponent("TrackKaro help (web)")}`}
              />
              <LinkCell hue="indigo" icon={ICONS.doc} label="Privacy policy" href="/privacy" />
              <LinkCell hue="purple" icon={ICONS.doc} label="Terms of service" href="/terms" />
              <LinkCell
                hue="danger"
                icon={ICONS.logout}
                label={isSigningOut ? "Signing out…" : "Sign out"}
                hint="Ends this session on the server too"
                onClick={() => void signOut()}
                disabled={isSigningOut}
                danger
              />
              <LinkCell
                hue="danger"
                icon={ICONS.devices}
                label={isLoggingOutAll ? "Signing out everywhere…" : "Sign out of all devices"}
                hint="Ends every session, including the phone app"
                onClick={() => void logoutAll()}
                disabled={isLoggingOutAll}
                danger
              />
              <LinkCell
                hue="danger"
                icon={ICONS.trash}
                label={wipeDone ? "All data cleared" : "Clear all data"}
                hint="Deletes every transaction, ledger, group, bill, subscription and task. Your account stays."
                onClick={() => {
                  setWipeError(null);
                  setWipeOpen(true);
                }}
                disabled={isWiping}
                danger
              />
              <LinkCell
                hue="danger"
                icon={ICONS.trash}
                label="Delete account"
                hint="Deletes your account, all your records and groups you own, for good."
                onClick={() => {
                  setAccountPassword("");
                  setAccountError(null);
                  setAccountOpen(true);
                }}
                disabled={isDeletingAccount}
                danger
              />
            </ul>
            <ConfirmDialog
              isOpen={accountOpen}
              onCancel={() => {
                setAccountOpen(false);
                setAccountPassword("");
              }}
              onConfirm={() => void handleDeleteAccount()}
              title="Delete your account?"
              description="Your account, all your records, groups you own and every login will be deleted for good. In groups owned by others, your name stays but is no longer linked to you. This can't be undone."
              confirmLabel="Delete my account"
              isWorking={isDeletingAccount}
              error={accountError}
            >
              <label className="grid gap-1.5">
                <span className="text-[14px] font-bold text-foreground-muted">Enter your password to confirm</span>
                <input
                  type="password"
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  className={inputCls}
                  autoComplete="current-password"
                />
              </label>
            </ConfirmDialog>
            <ConfirmDialog
              isOpen={wipeOpen}
              onCancel={() => {
                setWipeOpen(false);
                setWipeText("");
              }}
              onConfirm={() => {
                if (wipeText.trim().toUpperCase() === "DELETE") void handleWipe();
                else setWipeError('Type DELETE to confirm.');
              }}
              title="Clear all your data?"
              description="This permanently deletes everything you've recorded in TrackKaro, on the web and in the app. It can't be undone. Export a backup first if you might need it."
              confirmLabel="Clear everything"
              isWorking={isWiping}
              error={wipeError}
            >
              <label className="grid gap-1.5">
                <span className="text-[14px] font-bold text-foreground-muted">Type DELETE to confirm</span>
                <input value={wipeText} onChange={(e) => setWipeText(e.target.value)} className={inputCls} autoComplete="off" />
              </label>
            </ConfirmDialog>
            <p className="mt-3 px-1 text-[13px] text-foreground-muted">TrackKaro v1.0.0 · Web Edition</p>
          </SettingsGroup>
        </div>
      </div>
    </div>
  );
}
