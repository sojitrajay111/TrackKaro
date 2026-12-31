import type { DealSearchResponse, MerchantDeal } from '@/store/types';
import { apiSlice } from './apiSlice';

export const dealsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Turns a price alert on or off, for deals whose `id` is a
    // MerchantOffer id (i.e. `deal.sourceEngine === 'provider'`) rather than a legacy `Deal` id —
    // calling the legacy routes with an offer id 404s (see SetPriceAlertSheet.tsx).
    setDealAlert: builder.mutation<
      { id: string; enabled: boolean; targetPrice?: number },
      { offerId: string; enabled: boolean; targetPrice?: number }
    >({
      query: ({ offerId, enabled, targetPrice }) => ({
        url: `/deals/offers/${offerId}/alert`,
        method: 'PATCH',
        body: { enabled, targetPrice },
      }),
      invalidatesTags: (_result, _error, { offerId }) => [{ type: 'Deals', id: offerId }, { type: 'Deals', id: 'ALERTS' }, 'Savings'],
    }),

    // Every price-drop alert the user has on, newest first. The endpoint returns a bare list; it is
    // wrapped in the search envelope so mapSearchResponseToDeals reads it like any other result.
    getDealAlerts: builder.query<DealSearchResponse, void>({
      query: () => '/deals/alerts',
      transformResponse: (deals: MerchantDeal[]) => ({ status: 'success', engine: 'provider', deals }),
      providesTags: [{ type: 'Deals', id: 'ALERTS' }],
    }),

    // Records a click-through on a provider-mode merchant offer and returns where to actually
    // send the user — a real affiliate link once a provider resolves one, else the plain deal
    // URL. Only valid for `sourceEngine === 'provider'` deals (see DealDetailView.tsx etc.).
    recordDealClick: builder.mutation<{ redirectUrl: string; isAffiliateResolved: boolean }, string>({
      query: (offerId) => ({ url: `/deals/offers/${offerId}/click`, method: 'POST' }),
    }),

    // Same endpoint as a cached query, for the website's Deals page: each search term is kept
    // for the backend's offer-cache window (~6h), so going back to a term is instant.
    // Cached per search term (and page): page 1 for the first screen, later pages on scroll.
    searchDeals: builder.query<DealSearchResponse, string | { q: string; page?: number }>({
      query: (arg) => {
        const { q, page = 1 } = typeof arg === "string" ? { q: arg } : arg;
        return `/deals/search?q=${encodeURIComponent(q)}${page > 1 ? `&page=${page}` : ""}`;
      },
      keepUnusedDataFor: 6 * 60 * 60,
    }),
  }),
});

export const {
  useSetDealAlertMutation,
  useGetDealAlertsQuery,
  useRecordDealClickMutation,
  useSearchDealsQuery,
  useLazySearchDealsQuery,
} = dealsApi;
