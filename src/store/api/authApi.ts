import { apiSlice } from "./apiSlice";
import { useCallback } from "react";
import { setCredentials, logOut, updateUser, type User } from "../slices/authSlice";
import { useAppDispatch, useAppSelector } from "@/store";

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  user: User;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
}

export interface UpdateProfileRequest {
  name?: string;
  phone?: string;
  gender?: "male" | "female" | "other" | "unspecified";
  /** An empty string removes it. */
  upiId?: string;
}

export const authApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    register: builder.mutation<AuthTokens, RegisterRequest>({
      query: (body) => ({
        url: "/auth/register",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Auth"],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setCredentials(data));
        } catch {
          // handled in component
        }
      },
    }),

    login: builder.mutation<AuthTokens, LoginRequest>({
      query: (body) => ({
        url: "/auth/login",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Auth"],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setCredentials(data));
        } catch {
          // handled in component
        }
      },
    }),

    logout: builder.mutation<{ success: boolean }, { refreshToken: string }>({
      query: (body) => ({
        url: "/auth/logout",
        method: "POST",
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          // Server revoke failed (offline, already expired) — still log out locally.
        }
        dispatch(logOut());
        dispatch(apiSlice.util.resetApiState());
      },
    }),

    // Revokes every refresh token for this user (all devices), then logs out here too.
    logoutAll: builder.mutation<{ success: boolean }, void>({
      query: () => ({ url: "/auth/logout-all", method: "POST" }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          // still clear this browser
        }
        dispatch(logOut());
        dispatch(apiSlice.util.resetApiState());
      },
    }),

    // GDPR-style wipe of every record the user owns (account stays, data goes).
    deleteAllData: builder.mutation<unknown, void>({
      query: () => ({ url: "/account/data", method: "DELETE" }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(apiSlice.util.resetApiState());
        } catch {
          // handled in component
        }
      },
    }),

    // Deletes the account itself. The caller signs out afterwards (see useDeleteAccount).
    deleteAccount: builder.mutation<{ success: boolean }, { password: string }>({
      query: (body) => ({ url: "/account", method: "DELETE", body }),
    }),

    updateProfile: builder.mutation<User, UpdateProfileRequest>({
      query: (body) => ({
        url: "/users/me",
        method: "PATCH",
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          // The reply leaves `upiId` out once it is removed, so clear the stored one.
          dispatch(updateUser({ upiId: undefined, ...data }));
        } catch {
          // handled in component
        }
      },
    }),

    forgotPassword: builder.mutation<{ success: boolean; message?: string }, ForgotPasswordRequest>({
      query: (body) => ({
        url: "/auth/forgot-password",
        method: "POST",
        body,
      }),
    }),

    resetPassword: builder.mutation<{ success: boolean; message?: string }, ResetPasswordRequest>({
      query: (body) => ({
        url: "/auth/reset-password",
        method: "POST",
        body,
      }),
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useLogoutMutation,
  useLogoutAllMutation,
  useDeleteAllDataMutation,
  useDeleteAccountMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useUpdateProfileMutation,
} = authApi;

/** Revoke this session on the server, then clear local auth state and cached data. */
export function useSignOut() {
  const dispatch = useAppDispatch();
  const refreshToken = useAppSelector((state) => state.auth.refreshToken);
  const [logout, { isLoading }] = useLogoutMutation();

  const signOut = useCallback(async () => {
    if (refreshToken) {
      // onQueryStarted clears local state whether or not the server call succeeds.
      await logout({ refreshToken }).unwrap().catch(() => {});
    } else {
      dispatch(logOut());
      dispatch(apiSlice.util.resetApiState());
    }
  }, [dispatch, logout, refreshToken]);

  return { signOut, isSigningOut: isLoading };
}
