import { useState } from "react";
import { Canvas } from "@/components/canvas/Canvas";
import { CommandBar } from "@/components/command/CommandBar";
import { Header } from "@/components/header/Header";
import { SettingsDialog } from "@/components/settings/SettingsDialog";
import { useDocumentStore } from "@/features/documents/documentStore";
import { useApplyTheme } from "@/features/preferences/useTheme";
import "@/App.css";

export default function App() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const activeDocumentId = useDocumentStore((state) => state.activeDocumentId);
  useApplyTheme();

  return (
    <div className="app">
      <Header onOpenSettings={() => setSettingsOpen(true)} />
      <main className="workspace">
        <Canvas key={activeDocumentId} />
        <CommandBar />
      </main>
      {settingsOpen ? (
        <SettingsDialog onClose={() => setSettingsOpen(false)} />
      ) : null}
    </div>
  );
}
