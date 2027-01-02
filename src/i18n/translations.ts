export type Lang = "en" | "hi" | "gu";

/** Texts shown in the chosen language. The voice assistant keeps its own in lib/voice-assistant.ts. */
export interface Translations {
  goodMorning: string;
  goodAfternoon: string;
  goodEvening: string;
}

export const translations: Record<Lang, Translations> = {
  en: {
    goodMorning: "Good morning",
    goodAfternoon: "Good afternoon",
    goodEvening: "Good evening",
  },
  hi: {
    goodMorning: "शुभ प्रभात",
    goodAfternoon: "शुभ दोपहर",
    goodEvening: "शुभ संध्या",
  },
  gu: {
    goodMorning: "સુપ્રભાત",
    goodAfternoon: "શુભ બપોર",
    goodEvening: "શુભ સાંજ",
  },
};
