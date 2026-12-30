"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getCtor, type Recognition } from "@/lib/use-dictation";
import type { SpeechLanguage } from "@/lib/voice-assistant";

export type LiveSpeechError = "noSpeech" | "permission" | "network" | "failed";

function toError(code: string): LiveSpeechError {
  if (code === "no-speech") return "noSpeech";
  if (code === "not-allowed" || code === "service-not-allowed") return "permission";
  if (code === "network") return "network";
  return "failed";
}

/**
 * Live speech-to-text for the voice assistant, like the app's hook of the same name: words show
 * while the user speaks, it stops by itself at a pause, and the whole sentence is handed over once.
 * `supported` is false where the browser has no recognition (Firefox): type instead.
 */
export function useLiveSpeech(onFinal: (text: string) => void, onError: (error: LiveSpeechError) => void) {
  const supported = useSyncExternalStore(
    () => () => {},
    () => getCtor() !== null,
    () => false
  );
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState("");
  const rec = useRef<Recognition | null>(null);
  const callbacks = useRef({ onFinal, onError });
  useEffect(() => {
    callbacks.current = { onFinal, onError };
  });

  /** Stop and throw away what was heard (closing, typing instead, switching language). */
  const cancel = useCallback(() => {
    const r = rec.current;
    rec.current = null;
    r?.abort();
    setListening(false);
    setPartial("");
  }, []);

  /** Stop listening and use what was heard so far. */
  const stop = useCallback(() => rec.current?.stop(), []);

  const start = useCallback(
    (lang: SpeechLanguage) => {
      const Ctor = getCtor();
      if (!Ctor) return;
      cancel();
      const r = new Ctor();
      let heard = "";
      let failed = false;
      r.lang = lang;
      r.interimResults = true;
      r.continuous = false;
      // A newer session may have replaced this one: its late events are ignored.
      r.onresult = (e) => {
        if (rec.current !== r) return;
        heard = Array.from(e.results, (part) => part[0].transcript).join("").trim();
        setPartial(heard);
      };
      r.onerror = (e) => {
        if (rec.current !== r || e.error === "aborted") return;
        failed = true;
        callbacks.current.onError(toError(e.error));
      };
      r.onend = () => {
        if (rec.current !== r) return;
        rec.current = null;
        setListening(false);
        setPartial("");
        if (heard) callbacks.current.onFinal(heard);
        else if (!failed) callbacks.current.onError("noSpeech");
      };
      rec.current = r;
      try {
        r.start();
        setListening(true);
      } catch {
        rec.current = null;
        callbacks.current.onError("failed");
      }
    },
    [cancel]
  );

  useEffect(
    () => () => {
      const r = rec.current;
      rec.current = null;
      r?.abort();
    },
    []
  );

  return { supported, listening, partial, start, stop, cancel };
}
