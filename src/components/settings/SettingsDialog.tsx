import { Monitor, Moon, Sun } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { usePreferencesStore } from "@/features/preferences/preferencesStore";
import type { ThemePreference } from "@/features/preferences/theme";
import { isSpeechOutputSupported } from "@/features/voice/speak";
import { isVoiceSupported } from "@/features/voice/speech";
import "./SettingsDialog.css";

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

interface SettingsDialogProps {
  onClose: () => void;
}

export function SettingsDialog({ onClose }: SettingsDialogProps) {
  const themePreference = usePreferencesStore(
    (state) => state.themePreference,
  );
  const setThemePreference = usePreferencesStore(
    (state) => state.setThemePreference,
  );
  const showGrid = usePreferencesStore((state) => state.showGrid);
  const setShowGrid = usePreferencesStore((state) => state.setShowGrid);
  const voiceAutoSend = usePreferencesStore((state) => state.voiceAutoSend);
  const setVoiceAutoSend = usePreferencesStore(
    (state) => state.setVoiceAutoSend,
  );
  const voiceReplies = usePreferencesStore((state) => state.voiceReplies);
  const setVoiceReplies = usePreferencesStore((state) => state.setVoiceReplies);

  const voiceSupported = isVoiceSupported();
  const outputSupported = isSpeechOutputSupported();

  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="settings">
        <section
          className="settings__section"
          aria-labelledby="settings-appearance"
        >
          <div className="settings__copy">
            <h3 id="settings-appearance">Appearance</h3>
            <p>Choose how Folio looks on this device.</p>
          </div>

          <div className="settings__segmented" role="group" aria-label="Theme">
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;

              return (
                <button
                  key={option.value}
                  type="button"
                  className="settings__theme"
                  aria-pressed={themePreference === option.value}
                  onClick={() => setThemePreference(option.value)}
                >
                  <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
                  {option.label}
                </button>
              );
            })}
          </div>
        </section>

        <section
          className="settings__section settings__section--row"
          aria-labelledby="settings-grid"
        >
          <div className="settings__copy">
            <h3 id="settings-grid">Canvas grid</h3>
            <p>A subtle dot grid to help with alignment.</p>
          </div>
          <Switch
            checked={showGrid}
            onChange={setShowGrid}
            label="Show canvas grid"
          />
        </section>

        <section
          className="settings__section"
          aria-labelledby="settings-voice"
        >
          <div className="settings__copy">
            <h3 id="settings-voice">Voice</h3>
            <p>
              {voiceSupported
                ? "Dictate commands with the microphone in the command bar."
                : "Voice input isn't available in this browser. Chrome and Edge support it."}
            </p>
          </div>

          <div className="settings__switch-list">
            <div className="settings__switch-row">
              <span>Send dictated commands immediately</span>
              <Switch
                checked={voiceAutoSend && voiceSupported}
                onChange={setVoiceAutoSend}
                label="Automatically send dictated commands"
              />
            </div>
            <div className="settings__switch-row">
              <span>
                Speak Folio's reply
                {outputSupported ? null : " (not supported here)"}
              </span>
              <Switch
                checked={voiceReplies && outputSupported}
                onChange={setVoiceReplies}
                label="Speak the agent's reply"
              />
            </div>
          </div>
        </section>

        <section
          className="settings__section"
          aria-labelledby="settings-storage"
        >
          <div className="settings__copy">
            <h3 id="settings-storage">Storage</h3>
            <p>
              Documents are saved automatically in this browser. Folio does not
              require an account.
            </p>
          </div>
        </section>
      </div>
    </Modal>
  );
}
