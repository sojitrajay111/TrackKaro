import type { ChatMessage } from '@/store/types';
import { todayKey } from '@/lib/form';
import { apiSlice } from './apiSlice';

export interface ScannedBillResult {
  merchant: string;
  amount: number;
  category: string;
  date: string;
}

export interface BackendSmartParseResult {
  transcript: string;
  amount: number;
  title: string;
  category: string;
  type: 'expense' | 'income' | 'gave' | 'took';
  date: string;
  personName?: string;
  notes?: string;
  savedRecord?: unknown;
}

export type VoiceIntent =
  | 'expense'
  | 'income'
  | 'khata'
  | 'groupExpense'
  | 'task'
  | 'bill'
  | 'subscription'
  | 'dealSearch'
  | 'question'
  | 'unknown';

/** Everything the voice assistant understood from one sentence (POST /assistant/voice-intent). */
export interface VoiceIntentSlots {
  amount?: number;
  title?: string;
  category?: string;
  date?: string;
  paymentMethod?: 'UPI' | 'Credit Card' | 'Debit Card' | 'Cash' | 'Net Banking';
  personName?: string;
  khataType?: 'gave' | 'took';
  notes?: string;
  groupId?: string;
  groupName?: string;
  dueDate?: string;
  /** 24-hour "HH:mm" (the API's task time format). */
  dueTime?: string;
  priority?: 'low' | 'medium' | 'high';
  frequency?: 'Monthly' | 'Quarterly' | 'Yearly' | 'One-time';
  billingCycle?: 'Monthly' | 'Quarterly' | 'Yearly';
  nextBillingDate?: string;
  query?: string;
}

export interface VoiceIntentResult {
  transcript: string;
  intent: VoiceIntent;
  slots: VoiceIntentSlots;
  /** Required details still missing, in the order to ask for them. */
  missing: (keyof VoiceIntentSlots)[];
  /** Spoken/written answer, only for `question`. */
  answer?: string;
}

export interface VoiceIntentRequest {
  text: string;
  /** The earlier turn, when the app asked a follow-up ("On what?"). */
  previous?: { intent: VoiceIntent; slots: VoiceIntentSlots; askedFor?: string };
}

export const assistantApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    sendAssistantMessage: builder.mutation<ChatMessage, string>({
      // `today` = the browser's date, so "remind me tomorrow…" means the user's tomorrow.
      query: (text) => ({ url: '/assistant/messages', method: 'POST', body: { text, today: todayKey() } }),
      // A "remind me…" message creates a task on the server: refresh task lists too.
      invalidatesTags: (result) =>
        result?.actionType === 'reminder_set' ? ['Assistant', { type: 'Tasks', id: 'LIST' }] : ['Assistant'],
    }),
    scanBill: builder.mutation<ScannedBillResult, { imageBase64?: string; mimeType?: string }>({
      query: (body) => ({ url: '/assistant/scan-bill', method: 'POST', body: body || { imageBase64: 'placeholder' } }),
    }),
    smartParseVoice: builder.mutation<
      BackendSmartParseResult,
      { text: string; mode?: 'expense' | 'khata'; autoSave?: boolean }
    >({
      query: (body) => ({ url: '/assistant/smart-parse', method: 'POST', body }),
      invalidatesTags: (res) => (res?.savedRecord ? [{ type: 'Transactions', id: 'LIST' }, 'Khata', 'Budgets'] : []),
    }),
    /** Understands any spoken or typed command; never saves (the page saves after the user presses Save). */
    voiceIntent: builder.mutation<VoiceIntentResult, VoiceIntentRequest>({
      query: (body) => ({ url: '/assistant/voice-intent', method: 'POST', body: { ...body, today: todayKey() } }),
    }),
  }),
});

export const { useSendAssistantMessageMutation, useScanBillMutation, useSmartParseVoiceMutation, useVoiceIntentMutation } = assistantApi;
