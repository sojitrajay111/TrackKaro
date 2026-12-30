import type { Lang } from '@/i18n/translations';
import { VOICE_STRINGS } from '@/i18n/voice';
import { fmtINR } from '@/lib/form';
import type { VoiceIntent, VoiceIntentSlots } from '@/store/api/assistantApi';

/**
 * Pure logic of the voice assistant, ported from the app (`TrackKaro/src/lib/voice-assistant.ts`).
 * Keep the two in step.
 */

export type SpeechLanguage = 'en-IN' | 'hi-IN' | 'gu-IN';

/** Speech language to start with, from the app language. */
export function defaultSpeechLang(lang: Lang): SpeechLanguage {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'gu') return 'gu-IN';
  return 'en-IN';
}

// Whole-message small talk only ("hi", "hello there", "thank you"), so "hi, spent 200 on
// lunch" still goes to the server. Covers English, Hinglish, Hindi and Gujarati script.
const GREETING_RE =
  /^(hi+|hey+|hello+|helo|hii+|hola|yo|namaste|namaskar|namaskaar|kem\s*cho|kemcho|jai\s*shree\s*krishna|ram\s*ram|good\s*(morning|afternoon|evening|night)|नमस्ते|नमस्कार|हाय|हेलो|हैलो|राम\s*राम|નમસ્તે|નમસ્કાર|કેમ\s*છો|હાય|હેલો|જય\s*શ્રી\s*કૃષ્ણ)(\s+(there|tracker|trackkaro|track\s*karo|ji|bhai|dost))?$/i;
const THANKS_RE =
  /^(thanks?(\s+(you|a\s*lot|so\s*much))?|thank\s*u|thx|ty|ok(ay)?\s+thanks?|shukriya|dhanyavaad|dhanyavad|aabhar|abhar|धन्यवाद|शुक्रिया|આભાર|ધન્યવાદ)$/i;

const WHO_RE =
  /^(what(\s+i|')?s\s+your\s+name|what\s+is\s+your\s+name|who\s+are\s+you|your\s+name|tumhara\s+naam\s+kya\s+hai|aapka\s+naam\s+kya\s+hai|tum\s+kaun\s+ho|aap\s+kaun\s+ho|tamaru\s+naam\s+shu\s+che|tame\s+kon\s+cho|तुम्हारा\s+नाम\s+क्या\s+है|आपका\s+नाम\s+क्या\s+है|तुम\s+कौन\s+हो|आप\s+कौन\s+हैं|તમારું\s+નામ\s+શું\s+છે|તમે\s+કોણ\s+છો|તારું\s+નામ\s+શું\s+છે)$/i;

/** i18n key of an instant reply to a greeting, thanks or "who are you", or null otherwise. */
export function smallTalkKey(text: string): 'vaGreeting' | 'vaThanks' | 'vaWhoAmI' | null {
  const clean = text
    .trim()
    .replace(/[\s!.,?।]+$/u, '')
    .replace(/\s+/g, ' ');
  if (GREETING_RE.test(clean)) return 'vaGreeting';
  if (THANKS_RE.test(clean)) return 'vaThanks';
  if (WHO_RE.test(clean)) return 'vaWhoAmI';
  return null;
}

export type ThemeChoice = 'dark' | 'light' | 'system';

const THEME_DARK_RE = /\b(dark|night|black)\b|डार्क|ડાર્ક/i;
const THEME_LIGHT_RE = /\b(light|white|day)\b|लाइट|लाईट|લાઇટ|લાઈટ/i;
const THEME_SYSTEM_RE = /\b(system|auto|automatic|default|device|phone)\b|सिस्टम|ऑटो|સિસ્ટમ|ઓટો/i;
// "theme"/"mode" anywhere, or a short sentence that starts with a switch verb ("switch to
// dark", "make it dark"). Longer verb sentences ("set a reminder to buy light bulbs") aren't.
const THEME_WORD_RE = /\b(theme|mode|appearance)\b|थीम|मोड|થીમ|મોડ/i;
const THEME_VERB_RE = /^(please\s+)?(switch|change|turn|make|go|enable|use)\b/i;
const OFF_RE = /\b(off|disable|band|bandh|remove)\b|बंद|હટાવ|બંધ/i;

/**
 * "Change theme to dark", "dark mode on", "डार्क मोड करो", "લાઇટ મોડ" → the theme to set, or
 * null when the sentence isn't about the theme. Anything with a number is left alone so
 * "light bill 1600" stays a bill.
 */
export function themeCommand(text: string): ThemeChoice | null {
  const s = text.trim();
  if (!s || /\d/.test(s)) return null;
  const hasWord = THEME_WORD_RE.test(s);
  const shortVerb = THEME_VERB_RE.test(s) && s.split(/\s+/).length <= 4;
  if (!hasWord && !shortVerb) return null;
  const dark = THEME_DARK_RE.test(s);
  const light = THEME_LIGHT_RE.test(s);
  const system = THEME_SYSTEM_RE.test(s) && hasWord;
  if (dark === light) return system ? 'system' : null;
  const off = OFF_RE.test(s);
  if (dark) return off ? 'light' : 'dark';
  return off ? 'dark' : 'light';
}

/**
 * The browser voice to read replies in `speech`'s language.
 * - `undefined`: the voice list isn't loaded yet (browsers fill it in late), so let the
 *   system choose.
 * - `null`: no voice for the language. Speaking anyway makes the system fall back to an
 *   English voice that reads only the Latin words and numbers, so stay quiet instead.
 * Prefers an exact region match (gu-IN), then any voice for the language (gu).
 */
export function pickVoice<V extends { lang: string }>(
  voices: V[],
  speech: SpeechLanguage,
): V | null | undefined {
  if (voices.length === 0) return undefined;
  const norm = (l: string) => l.replace('_', '-').toLowerCase();
  const want = speech.toLowerCase();
  const base = want.split('-')[0];
  const exact = voices.filter((v) => norm(v.lang) === want);
  const same = exact.length ? exact : voices.filter((v) => norm(v.lang).split('-')[0] === base);
  if (same.length === 0) return null;
  return same[0];
}

/** App language matching a speech language. */
export function langOfSpeech(speech: SpeechLanguage): Lang {
  if (speech === 'hi-IN') return 'hi';
  if (speech === 'gu-IN') return 'gu';
  return 'en';
}

/** Translator for the conversation language (falls back to English, then the key). */
export function voiceT(speech: SpeechLanguage): (key: string) => string {
  const dict = VOICE_STRINGS[langOfSpeech(speech)];
  return (key) => dict[key] ?? VOICE_STRINGS.en[key] ?? key;
}

/** i18n key of the follow-up question for the first missing detail ("On what?"). */
export function followUpKey(intent: VoiceIntent, missing: string): string {
  switch (missing) {
    case 'amount':
      return 'vaAskAmount';
    case 'personName':
      return 'vaAskPerson';
    case 'khataType':
      return 'vaAskKhataType';
    case 'groupId':
      return 'vaAskGroup';
    case 'dueDate':
      return 'vaAskDueDate';
    case 'query':
      return 'vaAskQuery';
    case 'title':
      if (intent === 'income') return 'vaAskTitleIncome';
      if (intent === 'task') return 'vaAskTitleTask';
      if (intent === 'bill') return 'vaAskTitleBill';
      if (intent === 'subscription') return 'vaAskTitleSubscription';
      if (intent === 'groupExpense') return 'vaAskTitleGroup';
      return 'vaAskTitleExpense';
    default:
      return 'vaNotUnderstood';
  }
}

/** "Added ₹250 for petrol": the line spoken and shown after a save. */
export function doneMessage(
  intent: VoiceIntent,
  slots: VoiceIntentSlots,
  t: (key: string) => string,
  groupName?: string,
): string {
  const fill = (key: string) =>
    t(key)
      .replace('{amount}', fmtINR(slots.amount ?? 0))
      .replace('{title}', slots.title ?? '')
      .replace('{person}', slots.personName ?? '')
      .replace('{group}', groupName ?? slots.groupName ?? '');
  switch (intent) {
    case 'income':
      return fill('vaDoneIncome');
    case 'khata':
      return fill(slots.khataType === 'took' ? 'vaDoneKhataTook' : 'vaDoneKhataGave');
    case 'groupExpense':
      return fill('vaDoneGroup');
    case 'task':
      return fill('vaDoneTask');
    case 'bill':
      return fill('vaDoneBill');
    case 'subscription':
      return fill('vaDoneSubscription');
    default:
      return fill('vaDoneExpense');
  }
}

/**
 * Split a reply into plain and `**bold**` parts for display. Stray markers are dropped and
 * `* ` / `- ` bullets become "• ".
 */
export function boldSegments(text: string): { text: string; bold: boolean }[] {
  const cleaned = text.replace(/^[ \t]*[*-][ \t]+/gm, '• ');
  const out: { text: string; bold: boolean }[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned))) {
    if (m.index > last) out.push({ text: cleaned.slice(last, m.index), bold: false });
    out.push({ text: m[1], bold: true });
    last = m.index + m[0].length;
  }
  if (last < cleaned.length) out.push({ text: cleaned.slice(last), bold: false });
  return out.map((s) => ({ ...s, text: s.text.replace(/\*\*/g, '') })).filter((s) => s.text.length > 0);
}

/**
 * Text that sounds right when read aloud: no markdown, no emoji, and short (the full answer
 * stays on screen).
 */
export function toSpeakable(text: string, maxChars = 220): string {
  const plain = text
    .replace(/\*\*|__|`|#+\s?/g, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= maxChars) return plain;
  const cut = plain.slice(0, maxChars);
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  return lastStop > 60 ? cut.slice(0, lastStop + 1) : `${cut.trimEnd()}…`;
}

/**
 * Equal split that adds up to the paisa: ₹100 between 3 is 33.34 + 33.33 + 33.33.
 * (The server stores paise and rejects splits that don't sum to the total.)
 */
export function equalSplits(total: number, memberNames: string[]) {
  const totalPaise = Math.round(total * 100);
  const n = Math.max(memberNames.length, 1);
  const base = Math.floor(totalPaise / n);
  let remainder = totalPaise - base * n;
  return memberNames.map((memberName) => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return { memberName, amount: (base + extra) / 100 };
  });
}

/** Details a kind can't be saved without (same list as the backend's computeMissing). */
const REQUIRED: Partial<Record<VoiceIntent, (keyof VoiceIntentSlots)[]>> = {
  expense: ['amount', 'title'],
  income: ['amount', 'title'],
  khata: ['personName', 'amount', 'khataType'],
  groupExpense: ['groupId', 'amount', 'title'],
  task: ['title'],
  bill: ['title', 'amount', 'dueDate'],
  subscription: ['title', 'amount'],
};

/** First required detail still missing after an edit on the Save card, or null when it can be saved. */
export function firstMissing(intent: VoiceIntent, slots: VoiceIntentSlots): keyof VoiceIntentSlots | null {
  return REQUIRED[intent]?.find((k) => !slots[k]) ?? null;
}
