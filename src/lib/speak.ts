import { pickVoice, toSpeakable, type SpeechLanguage } from "@/lib/voice-assistant";

/** Spoken replies with the browser's own voices (speechSynthesis). */

const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

/** The voice list; browsers fill it in a moment after the first call, so wait briefly for it. */
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const s = synth();
  if (!s) return Promise.resolve([]);
  const now = s.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      s.removeEventListener("voiceschanged", done);
      clearTimeout(timer);
      resolve(s.getVoices());
    };
    const timer = setTimeout(done, 800);
    s.addEventListener("voiceschanged", done);
  });
}

// Kept while speaking: some browsers drop an unreferenced utterance and never fire its `end`.
let current: SpeechSynthesisUtterance | null = null;
let turn = 0;

export function stopSpeaking() {
  turn += 1;
  current = null;
  synth()?.cancel();
}

/**
 * Reads `text` aloud. Resolves "done" at the end, "stopped" when interrupted (mute, mic, close) and
 * "noVoice" when the browser can't speak the language.
 */
export async function speak(text: string, lang: SpeechLanguage): Promise<"done" | "stopped" | "noVoice"> {
  stopSpeaking();
  const mine = turn;
  const s = synth();
  if (!s) return "noVoice";
  const voice = pickVoice(await loadVoices(), lang);
  if (mine !== turn) return "stopped";
  if (voice === null) return "noVoice";
  const line = toSpeakable(text);
  if (!line) return "done";
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(line);
    u.lang = lang;
    if (voice) u.voice = voice;
    const finish = () => {
      if (current === u) current = null;
      resolve(mine === turn ? "done" : "stopped");
    };
    u.onend = finish;
    u.onerror = finish;
    current = u;
    s.speak(u);
  });
}
