import {
  Download,
  FileJson,
  FileText,
  Image as ImageIcon,
  Moon,
  Redo2,
  Settings,
  Sun,
  Undo2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { useHistoryStore } from "@/features/canvas/historyStore";
import {
  downloadDocument,
  type ExportFormat,
} from "@/features/export/exportDocument";
import { useDocumentStore } from "@/features/documents/documentStore";
import { usePreferencesStore } from "@/features/preferences/preferencesStore";
import { useResolvedTheme } from "@/features/preferences/useTheme";
import { DocumentSwitcher } from "./DocumentSwitcher";
import "./Header.css";

interface HeaderProps {
  onOpenSettings: () => void;
}

const EXPORT_OPTIONS: Array<{
  format: ExportFormat;
  label: string;
  hint: string;
  icon: typeof FileJson;
}> = [
  {
    format: "json",
    label: "Folio JSON",
    hint: "Full document, re-importable",
    icon: FileJson,
  },
  {
    format: "markdown",
    label: "Markdown",
    hint: "Text outline",
    icon: FileText,
  },
  {
    format: "svg",
    label: "SVG",
    hint: "Vector snapshot",
    icon: ImageIcon,
  },
];

export function Header({ onOpenSettings }: HeaderProps) {
  const resolvedTheme = useResolvedTheme();
  const toggleTheme = usePreferencesStore((state) => state.toggleTheme);
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
  const documentId = useDocumentStore((state) => state.activeDocumentId);
  const activeDocument = useDocumentStore(
    (state) => state.documents[state.activeDocumentId],
  );
  const undo = useDocumentStore((state) => state.undo);
  const redo = useDocumentStore((state) => state.redo);
  const canUndo = useHistoryStore(
    (state) => (state.records[documentId]?.past.length ?? 0) > 0,
  );
  const canRedo = useHistoryStore(
    (state) => (state.records[documentId]?.future.length ?? 0) > 0,
  );

  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!exportRef.current?.contains(event.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExportOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [exportOpen]);

  const handleExport = (format: ExportFormat) => {
    if (activeDocument) downloadDocument(activeDocument, format);
    setExportOpen(false);
  };

  return (
    <header className="header">
      <div className="header__brand" aria-label="Folio">
        <span className="header__logo">Folio</span>
        <span className="header__logo-dot" aria-hidden="true" />
      </div>

      <span className="header__divider" aria-hidden="true" />

      <div className="header__document">
        <DocumentSwitcher />
      </div>

      <div className="header__actions">
        <div className="header__history" role="group" aria-label="History">
          <IconButton
            label="Undo"
            title={canUndo ? "Undo (Ctrl+Z)" : "Nothing to undo"}
            disabled={!canUndo}
            onClick={() => undo(documentId)}
          >
            <Undo2 size={16} strokeWidth={1.75} />
          </IconButton>
          <IconButton
            label="Redo"
            title={canRedo ? "Redo (Ctrl+Shift+Z)" : "Nothing to redo"}
            disabled={!canRedo}
            onClick={() => redo(documentId)}
          >
            <Redo2 size={16} strokeWidth={1.75} />
          </IconButton>
        </div>

        <span className="header__divider" aria-hidden="true" />

        <IconButton
          label={`Switch to ${nextTheme} theme`}
          onClick={toggleTheme}
        >
          {resolvedTheme === "dark" ? (
            <Sun size={16} strokeWidth={1.75} />
          ) : (
            <Moon size={16} strokeWidth={1.75} />
          )}
        </IconButton>

        <div className="header__export-wrap" ref={exportRef}>
          <button
            type="button"
            className="header__export"
            aria-expanded={exportOpen}
            aria-haspopup="menu"
            onClick={() => setExportOpen((open) => !open)}
          >
            <Download size={15} strokeWidth={1.75} />
            <span>Export</span>
          </button>

          {exportOpen ? (
            <div
              className="export-menu"
              role="menu"
              aria-label="Export document"
            >
              {EXPORT_OPTIONS.map((option) => {
                const Icon = option.icon;

                return (
                  <button
                    key={option.format}
                    type="button"
                    role="menuitem"
                    className="export-menu__item"
                    onClick={() => handleExport(option.format)}
                  >
                    <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.hint}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <IconButton label="Settings" onClick={onOpenSettings}>
          <Settings size={16} strokeWidth={1.75} />
        </IconButton>
      </div>
    </header>
  );
}
