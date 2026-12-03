"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Event the tab bar's "More" button sends; MobileNav opens its full menu on it. */
export const OPEN_MOBILE_MENU_EVENT = "tk:open-mobile-menu";

const TABS = [
  { href: "/dashboard", label: "Home", d: "M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" },
  { href: "/dashboard/expenses", label: "Expenses", d: "M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5zM4 10h16M15.5 14.5h1.5" },
  { href: "/dashboard/khata", label: "Khata", d: "M6 4h10a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2zM9 9h6M9 13h4" },
  { href: "/dashboard/calendar", label: "Calendar", d: "M5 7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM5 10h14M9 3v4M15 3v4" },
] as const;

/** Floating bottom tab bar below lg (where the sidebar is hidden). Visual navigation only. */
export function MobileTabBar() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname === href || Boolean(pathname?.startsWith(`${href}/`));

  return (
    <nav className="tk-mtabs" aria-label="Quick navigation">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={`tk-mtab ${isActive(t.href) ? "is-active" : ""}`} aria-current={isActive(t.href) ? "page" : undefined}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={t.d} />
          </svg>
          <span>{t.label}</span>
        </Link>
      ))}
      <button type="button" className="tk-mtab" onClick={() => window.dispatchEvent(new Event(OPEN_MOBILE_MENU_EVENT))} aria-label="Open menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M5 7h14M5 12h14M5 17h14" />
        </svg>
        <span>More</span>
      </button>
    </nav>
  );
}
