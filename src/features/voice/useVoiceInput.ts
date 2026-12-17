import { useCallback, useEffect, useRef, useState } from "react";
import {
  collectTranscript,
  createRecognizer,
  describeVoiceError,
  isVoiceSupported,
  type VoiceRecognizer,
} from "./speech";

interface VoiceInputOptions {
  onFinal: (text: string) => void;
  onInterim?: (text: string) => void;
}

export interface VoiceInputState {
  supported: boolean;
  listening: boolean;
  interim: string;
  error: string | null;
  start: () => void;
  stop: () => void;
  toggle: () => void;
}

export function useVoiceInput(options: VoiceInputOptions): VoiceInputState {
  const supported = isVoiceSupported();
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognizerRef = useRef<VoiceRecognizer | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(
    () => () => {
      recognizerRef.current?.abort();
      recognizerRef.current = null;
    },
    [],
  );

  const stop = useCallback(() => {
    recognizerRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const recognizer = createRecognizer();
    if (!recognizer) return;

    setError(null);
    setInterim("");

    recognizer.onstart = () => setListening(true);

    recognizer.onresult = (event) => {
      const transcript = collectTranscript(event);

      if (transcript.interim) {
        setInterim(transcript.interim);
        optionsRef.current.onInterim?.(transcript.interim);
      }

      if (transcript.final) {
        setInterim("");
        optionsRef.current.onFinal(transcript.final);
      }
    };

    recognizer.onerror = (event) => {
      const message = describeVoiceError(event.error);
      if (message) setError(message);
    };

    recognizer.onend = () => {
      setListening(false);
      setInterim("");
      recognizerRef.current = null;
    };

    recognizerRef.current = recognizer;

    try {
      recognizer.start();
    } catch {
      setListening(false);
      recognizerRef.current = null;
      setError("Could not start listening. Try again in a moment.");
    }
  }, []);

  const toggle = useCallback(() => {
    if (recognizerRef.current) stop();
    else start();
  }, [start, stop]);

  return { supported, listening, interim, error, start, stop, toggle };
}
