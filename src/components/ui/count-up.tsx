"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

const NUM = /^([\s\S]*?)(-?\d[\d,]*(?:\.\d+)?)([\s\S]*)$/;
const DURATION = 700;

/**
 * Counts a figure up to its value ("₹12,400", "38%", "7") on first show and eases between
 * values when it changes. Anything that isn't a plain string/number (or has no number in it)
 * renders unchanged. The final text is what's server-rendered, so there's no hydration mismatch;
 * the count runs before paint on the client. Reduced motion: no animation.
 */
export function CountUp({ value }: { value: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const text = typeof value === "number" ? String(value) : typeof value === "string" ? value : null;
  const match = text ? NUM.exec(text) : null;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !match) return;
    const [, prefix, raw, suffix] = match;
    const target = Number(raw.replace(/,/g, ""));
    const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;
    const grouped = raw.includes(",");
    const fmt = (n: number) =>
      `${prefix}${n.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouped })}${suffix}`;
    const start = from.current;
    from.current = target;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || start === target || !Number.isFinite(target)) {
      el.textContent = fmt(target);
      return;
    }
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / DURATION);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(start + (target - start) * eased);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    el.textContent = fmt(start);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = fmt(target);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!match) return <>{value}</>;
  return <span ref={ref}>{text}</span>;
}
