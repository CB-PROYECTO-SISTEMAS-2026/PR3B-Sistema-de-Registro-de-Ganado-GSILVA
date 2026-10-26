"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean } & { length: number }>;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

const LANG_CANDIDATES = ["es-ES", "es", "es-MX", "es-BO"];

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Dictado por voz (toggle):
 * - 1er click: empieza a escuchar
 * - 2º click: detiene
 * Usa Web Speech (Chrome/Edge). Requiere internet para el servicio de Google.
 */
export function useVoice(onTranscript: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listeningRef = useRef(false);
  const langIndexRef = useRef(0);
  const networkRetriesRef = useRef(0);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  useEffect(() => {
    setSupported(Boolean(getSpeechRecognitionCtor()));
  }, []);

  const stop = useCallback(() => {
    listeningRef.current = false;
    networkRetriesRef.current = 0;
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    recognitionRef.current = null;
    setListening(false);
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError(
        "El dictado por voz solo está disponible en Chrome o Edge. Abrí Arreo en uno de esos navegadores para usar el micrófono.",
      );
      return;
    }

    if (!window.isSecureContext) {
      setError("El micrófono requiere HTTPS o localhost.");
      return;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setError("Sin conexión: el dictado necesita internet.");
      return;
    }

    setError(null);

    try {
      recognitionRef.current?.abort();
    } catch {
      /* ignore */
    }

    const recognition = new Ctor();
    recognition.lang = LANG_CANDIDATES[langIndexRef.current] ?? "es-ES";
    // continuous + reinicios frecuentes disparan error "network" en Chrome.
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let finalChunk = "";
      let interimChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result?.[0]?.transcript ?? "";
        if (result?.isFinal) finalChunk += text;
        else interimChunk += text;
      }
      const trimmed = (finalChunk || interimChunk).trim();
      if (finalChunk.trim()) {
        onTranscriptRef.current(finalChunk.trim());
      } else if (trimmed && !listeningRef.current) {
        // sesión ya cerrando: tomar interim si no hubo final
        onTranscriptRef.current(trimmed);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted" || event.error === "no-speech") {
        return;
      }

      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        listeningRef.current = false;
        setListening(false);
        setError("Permiso de micrófono denegado. Habilitalo en el candado de la barra de dirección.");
        return;
      }

      if (event.error === "network") {
        // Reintentar una vez con otro locale; Chrome a menudo falla al 1er intento.
        if (networkRetriesRef.current < 1 && navigator.onLine !== false) {
          networkRetriesRef.current += 1;
          langIndexRef.current =
            (langIndexRef.current + 1) % LANG_CANDIDATES.length;
          try {
            recognition.abort();
          } catch {
            /* ignore */
          }
          window.setTimeout(() => {
            if (!listeningRef.current) return;
            try {
              start();
            } catch {
              listeningRef.current = false;
              setListening(false);
              setError(
                "No se pudo conectar al servicio de dictado. Probá de nuevo en unos segundos.",
              );
            }
          }, 250);
          return;
        }

        listeningRef.current = false;
        setListening(false);
        setError(
          navigator.onLine === false
            ? "Sin conexión: el dictado necesita internet."
            : "El servicio de dictado no respondió. Revisá la conexión o probá otra vez en Chrome/Edge.",
        );
        return;
      }

      listeningRef.current = false;
      setListening(false);
      setError("No se pudo reconocer la voz. Intentá de nuevo.");
    };

    recognition.onend = () => {
      // Sin reinicio automático: evita el error network en bucle.
      listeningRef.current = false;
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    listeningRef.current = true;
    networkRetriesRef.current = 0;
    try {
      recognition.start();
      setListening(true);
    } catch {
      listeningRef.current = false;
      setError("No se pudo iniciar el micrófono. Tocá de nuevo.");
      setListening(false);
    }
  }, []);

  const toggle = useCallback(() => {
    if (listeningRef.current) stop();
    else start();
  }, [start, stop]);

  useEffect(
    () => () => {
      listeningRef.current = false;
      try {
        recognitionRef.current?.abort();
      } catch {
        /* ignore */
      }
    },
    [],
  );

  return { supported, listening, error, start, stop, toggle };
}
