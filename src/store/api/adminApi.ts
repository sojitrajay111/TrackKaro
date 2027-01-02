import { apiSlice } from "./apiSlice";

export interface AdminOverview {
  users: { total: number; newToday: number; newThisWeek: number; newThisMonth: number; activeLast7Days: number };
  /** People who have used each feature at least once. */
  usage: { expenses: number; khata: number; groups: number; deals: number };
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  joinedAt: string;
  /** Null when not seen in the last 30 days. */
  lastActiveAt: string | null;
}

export interface AdminUsersPage {
  items: AdminUser[];
  total: number;
  page: number;
  limit: number;
}

/** The owner's page. The backend refuses everyone else (`AdminGuard`). */
export const adminApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getAdminOverview: builder.query<AdminOverview, void>({
      query: () => "/admin/overview",
      keepUnusedDataFor: 0,
    }),
    getAdminUsers: builder.query<AdminUsersPage, { search: string; page: number }>({
      query: ({ search, page }) => ({ url: "/admin/users", params: { page, ...(search ? { search } : {}) } }),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetAdminOverviewQuery, useGetAdminUsersQuery } = adminApi;
