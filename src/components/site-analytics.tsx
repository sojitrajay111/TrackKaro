"use client";

import { Analytics, type BeforeSend } from "@vercel/analytics/next";

/**
 * Only plain page names leave the site. Dashboard links can hold private text (`?q=` search words,
 * khata names, group ids), so every dashboard page is counted as just "/dashboard" and query
 * strings are always dropped.
 */
const cleanUrl: BeforeSend = (event) => {
  const url = new URL(event.url);
  const inDashboard = url.pathname === "/dashboard" || url.pathname.startsWith("/dashboard/");
  return { ...event, url: url.origin + (inDashboard ? "/dashboard" : url.pathname) };
};

/** Cookie-free visitor counts (Vercel Web Analytics). Must also be enabled in the Vercel project. */
export function SiteAnalytics() {
  return <Analytics beforeSend={cleanUrl} />;
}
