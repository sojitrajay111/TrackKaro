"use client";

import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Illustration } from "@/components/ui/illustration";
import { Skeleton } from "@/components/ui/skeleton";
import { resolveDealProductImage } from "@/lib/deal-images";
import { mapSearchResponseToDeals } from "@/lib/deal-search";
import { apiErrorMessage, fmtINR } from "@/lib/form";
import { useGetDealAlertsQuery, useSetDealAlertMutation } from "@/store/api/dealsApi";
import type { Deal } from "@/store/types";

const primaryBtn =
  "mt-2 inline-flex h-11 items-center rounded-[14px] bg-[var(--primary)] px-[18px] text-[16px] font-bold text-[var(--on-primary)] shadow-xs transition hover:bg-[var(--primary-strong)]";

/** "Alerts" view on Deals, like the app's: every price alert the user has set, with a way to remove it. */
export function PriceAlertsList({ onSelect, onOpen, onExplore }: { onSelect: (deal: Deal) => void; onOpen: (deal: Deal) => void; onExplore: () => void }) {
  const { data, isLoading, isFetching, isError, refetch } = useGetDealAlertsQuery();
  const [setAlert, { isLoading: removing }] = useSetDealAlertMutation();
  const [toRemove, setToRemove] = useState<Deal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const alerts = useMemo(() => (data ? mapSearchResponseToDeals(data) : []), [data]);

  const close = () => {
    setToRemove(null);
    setError(null);
  };
  const remove = async () => {
    if (!toRemove) return;
    setError(null);
    try {
      await setAlert({ offerId: toRemove.id, enabled: false }).unwrap();
      close();
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't remove the alert. Try again."));
    }
  };

  if (isLoading || (isError && isFetching && !data)) {
    return (
      <div className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-surface" aria-label="Loading price alerts">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 p-4 sm:px-5">
            <Skeleton className="h-14 w-14 shrink-0 rounded-[14px]" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
            <Skeleton className="h-9 w-24 rounded-[10px]" />
          </div>
        ))}
      </div>
    );
  }

  if (isError && !data) {
    return (
      <div className="rounded-[22px] border border-border bg-surface p-12 text-center">
        <Illustration name="person-no-signal" height={120} className="mx-auto mb-3" />
        <h3 className="text-[17px] font-extrabold text-foreground">Couldn’t load your price alerts</h3>
        <p className="mt-1 text-[15px] text-foreground-muted">Check your connection and try again.</p>
        <button type="button" onClick={() => refetch()} className={primaryBtn}>
          Try again
        </button>
      </div>
    );
  }

  if (alerts.length === 0) {
    return (
      <div className="rounded-[22px] border border-border bg-surface p-12 text-center">
        <Illustration name="person-searching-torch" height={120} className="mx-auto mb-3" />
        <h3 className="text-[17px] font-extrabold text-foreground">No price alerts yet</h3>
        <p className="mt-1 text-[15px] text-foreground-muted">Open a deal and set a target price to get notified when it drops.</p>
        <button type="button" onClick={onExplore} className={primaryBtn}>
          Browse deals
        </button>
      </div>
    );
  }

  return (
    <>
      <ul className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-surface shadow-xs">
        {alerts.map((deal) => (
          <li key={deal.id} className="flex flex-wrap items-center gap-x-3 gap-y-3 p-4 sm:flex-nowrap sm:px-5">
            <span className="h-14 w-14 shrink-0 overflow-hidden rounded-[14px] border border-border bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element -- deal images come from many merchant CDNs */}
              <img src={resolveDealProductImage(deal.title, deal.category, deal.imageUrl)} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain p-1.5" />
            </span>
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => onSelect(deal)} title="See details" className="line-clamp-2 text-left text-[15px] font-bold leading-snug text-foreground hover:text-[var(--primary)]">
                {deal.title}
              </button>
              <p className="mt-0.5 text-[14px] text-foreground-muted num">
                {deal.platform} · {deal.targetPrice ? `Alert at ${fmtINR(deal.targetPrice)}` : "Any price drop"}
              </p>
            </div>
            <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
              <span className="mr-auto sm:mr-2 sm:text-right">
                <span className="block text-[13px] font-semibold text-foreground-muted">Now</span>
                <span className="block text-[17px] font-extrabold leading-tight text-foreground num">{fmtINR(deal.finalPrice || deal.currentPrice)}</span>
              </span>
              {(deal.dealUrl || deal.sourceUrl) && (
                <button
                  type="button"
                  onClick={() => onOpen(deal)}
                  className="inline-flex h-10 items-center rounded-[12px] bg-[var(--primary)] px-3.5 text-[14px] font-bold text-[var(--on-primary)] shadow-xs transition hover:bg-[var(--primary-strong)]"
                >
                  Open store
                </button>
              )}
              <button
                type="button"
                onClick={() => setToRemove(deal)}
                aria-label={`Remove alert: ${deal.title}`}
                title="Remove alert"
                className="inline-grid h-10 w-10 place-items-center rounded-[12px] border border-border bg-surface text-foreground-muted transition hover:bg-surface-muted hover:text-[var(--bad)]"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8.5 6A6 6 0 0 1 18 11v4M6 10.5V16l-1.5 2H17M10 20.5a2 2 0 0 0 4 0M4 4l16 16" />
                </svg>
              </button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        isOpen={toRemove !== null}
        onCancel={close}
        onConfirm={remove}
        title="Remove price alert?"
        description="You won't be notified when this deal's price drops."
        confirmLabel="Remove alert"
        isWorking={removing}
        error={error}
      />
    </>
  );
}
