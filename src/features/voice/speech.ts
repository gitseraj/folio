export interface VoiceResultEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

export interface VoiceRecognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: VoiceResultEvent) => void) | null;
}

interface RecognizerConstructor {
  new (): VoiceRecognizer;
}

interface VoiceWindow extends Window {
  SpeechRecognition?: RecognizerConstructor;
  webkitSpeechRecognition?: RecognizerConstructor;
}

function getRecognizerConstructor(): RecognizerConstructor | null {
  if (typeof window === "undefined") return null;
  const target = window as VoiceWindow;
  return target.SpeechRecognition ?? target.webkitSpeechRecognition ?? null;
}

export function isVoiceSupported(): boolean {
  return getRecognizerConstructor() !== null;
}

export function createRecognizer(): VoiceRecognizer | null {
  const Constructor = getRecognizerConstructor();
  if (!Constructor) return null;

  const recognizer = new Constructor();
  recognizer.lang = navigator.language || "en-US";
  recognizer.continuous = false;
  recognizer.interimResults = true;
  recognizer.maxAlternatives = 1;
  return recognizer;
}

/** Splits interim and final transcripts from a Web Speech result event. */
export function collectTranscript(event: VoiceResultEvent): {
  final: string;
  interim: string;
} {
  let final = "";
  let interim = "";

  for (let index = 0; index < event.results.length; index += 1) {
    const result = event.results[index];
    const text = result?.[0]?.transcript ?? "";
    if (!text) continue;

    if (result.isFinal) final += text;
    else interim += text;
  }

  return { final: final.trim(), interim: interim.trim() };
}

export function describeVoiceError(code: string): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was denied. Allow it in your browser settings.";
    case "no-speech":
      return "I didn't hear anything. Try again.";
    case "audio-capture":
      return "No microphone was found on this device.";
    case "network":
      return "Speech recognition needs a network connection.";
    case "aborted":
      return null;
    default:
      return `Voice input failed (${code}).`;
  }
}
