import {
  AlertCircle,
  ArrowUp,
  Check,
  Info,
  Loader2,
  Mic,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { IconButton } from "@/components/ui/IconButton";
import { isAgentConfigured } from "@/features/agent/config";
import { useAgent } from "@/features/agent/useAgent";
import { usePreferencesStore } from "@/features/preferences/preferencesStore";
import { speakText, stopSpeaking } from "@/features/voice/speak";
import { useVoiceInput } from "@/features/voice/useVoiceInput";
import { cx } from "@/lib/cx";
import "./CommandBar.css";

const SETUP_MESSAGE =
  "Add VITE_GEMINI_API_KEY to .env.local, then restart the dev server to enable the agent.";

export function CommandBar() {
  const [value, setValue] = useState("");
  const configured = isAgentConfigured();
  const { status, message, submit } = useAgent();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const spokenRef = useRef<string | null>(null);

  const voiceAutoSend = usePreferencesStore((state) => state.voiceAutoSend);
  const voiceReplies = usePreferencesStore((state) => state.voiceReplies);

  const voice = useVoiceInput({
    onFinal: (text) => {
      if (voiceAutoSend && configured) {
        spokenRef.current = null;
        void submit(text);
      } else {
        setValue(text);
      }
    },
  });

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "0px";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
  }, [value]);

  useEffect(() => {
    if (
      status === "done" &&
      message &&
      voiceReplies &&
      spokenRef.current !== message
    ) {
      spokenRef.current = message;
      speakText(message);
    }
  }, [status, message, voiceReplies]);

  useEffect(() => () => stopSpeaking(), []);

  const working = status === "working";
  const canSend = value.trim().length > 0 && configured && !working;
  const micDisabled = !voice.supported || !configured || working;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSend) return;

    spokenRef.current = null;
    stopSpeaking();
    const instruction = value.trim();
    setValue("");
    void submit(instruction);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  const notice = voice.error ?? message;

  return (
    <form className="command-bar" onSubmit={handleSubmit} aria-busy={working}>
      {voice.listening ? (
        <p className="command-bar__notice command-bar__notice--listening" role="status">
          <span className="command-bar__pulse" aria-hidden="true" />
          <span>
            Listening…{voice.interim ? ` “${voice.interim}”` : " Say a command."}
          </span>
        </p>
      ) : !configured || notice ? (
        <p
          className={cx(
            "command-bar__notice",
            (status === "error" || voice.error) &&
              "command-bar__notice--error",
          )}
          role="status"
        >
          {status === "error" || voice.error ? (
            <AlertCircle size={13} strokeWidth={1.75} aria-hidden="true" />
          ) : status === "done" ? (
            <Check size={13} strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <Info size={13} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{!configured ? SETUP_MESSAGE : notice}</span>
        </p>
      ) : null}

      <div className="command-bar__surface">
        <label className="sr-only" htmlFor="folio-command">
          Instruction to Folio
        </label>
        <textarea
          ref={textareaRef}
          id="folio-command"
          className="command-bar__input"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            configured
              ? voice.supported
                ? "Ask Folio, or tap the mic to speak…"
                : "Ask Folio to create or change anything…"
              : "Add your Gemini API key to get started…"
          }
          rows={1}
          spellCheck
          disabled={!configured}
        />

        <div className="command-bar__actions">
          <IconButton
            label="Voice input"
            title={
              !voice.supported
                ? "Voice input isn't supported in this browser"
                : !configured
                  ? "Add a Gemini API key to use voice commands"
                  : voice.listening
                    ? "Stop listening"
                    : "Speak a command"
            }
            className={cx(
              "command-bar__mic",
              voice.listening && "command-bar__mic--active",
            )}
            aria-pressed={voice.listening}
            disabled={micDisabled}
            onClick={voice.toggle}
          >
            <Mic size={16} strokeWidth={1.75} />
          </IconButton>

          <button
            type="submit"
            className="command-bar__send"
            aria-label="Send instruction"
            disabled={!canSend}
          >
            {working ? (
              <Loader2
                size={16}
                strokeWidth={2}
                className="command-bar__spinner"
              />
            ) : (
              <ArrowUp size={16} strokeWidth={2} />
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
