import {
  Check,
  ChevronDown,
  Copy,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { useDocumentStore } from "@/features/documents/documentStore";
import { normalizeTitle } from "@/features/documents/model";
import { IconButton } from "@/components/ui/IconButton";
import "./DocumentSwitcher.css";

export function DocumentSwitcher() {
  const documents = useDocumentStore((state) => state.documents);
  const activeDocumentId = useDocumentStore(
    (state) => state.activeDocumentId,
  );
  const createDocument = useDocumentStore((state) => state.createDocument);
  const renameDocument = useDocumentStore((state) => state.renameDocument);
  const selectDocument = useDocumentStore((state) => state.selectDocument);
  const deleteDocument = useDocumentStore((state) => state.deleteDocument);
  const duplicateDocument = useDocumentStore((state) => state.duplicateDocument);
  const importDocument = useDocumentStore((state) => state.importDocument);

  const activeDocument = documents[activeDocumentId];
  const [draft, setDraft] = useState(activeDocument.title);
  const [menuOpen, setMenuOpen] = useState(false);

  const titleRef = useRef<HTMLInputElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cancelEditRef = useRef(false);
  const menuId = useId();

  useEffect(() => {
    setDraft(activeDocument.title);
  }, [activeDocument.id, activeDocument.title]);

  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!switcherRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const commitTitle = () => {
    if (cancelEditRef.current) {
      cancelEditRef.current = false;
      setDraft(activeDocument.title);
      return;
    }

    const nextTitle = normalizeTitle(draft);
    renameDocument(activeDocument.id, nextTitle);
    setDraft(nextTitle);
  };

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    }

    if (event.key === "Escape") {
      event.preventDefault();
      cancelEditRef.current = true;
      event.currentTarget.blur();
    }
  };

  const handleCreateDocument = () => {
    createDocument();
    setMenuOpen(false);

    requestAnimationFrame(() => {
      titleRef.current?.focus();
      titleRef.current?.select();
    });
  };

  const handleSelectDocument = (id: string) => {
    selectDocument(id);
    setMenuOpen(false);
    triggerRef.current?.focus();
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const parsed: unknown = JSON.parse(await file.text());
      importDocument(parsed);
      setMenuOpen(false);
    } catch {
      window.alert("That file isn't a valid Folio document.");
    }
  };

  const handleDelete = () => {
    const confirmed = window.confirm(
      `Delete "${activeDocument.title}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    deleteDocument(activeDocument.id);
    setMenuOpen(false);
  };

  const orderedDocuments = Object.values(documents).sort(
    (a, b) => b.createdAt - a.createdAt,
  );

  return (
    <div className="document-switcher" ref={switcherRef}>
      <input
        ref={titleRef}
        className="document-switcher__title"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitTitle}
        onKeyDown={handleTitleKeyDown}
        aria-label="Document title"
        maxLength={120}
        spellCheck={false}
      />

      <IconButton
        ref={triggerRef}
        label="Open documents"
        className="document-switcher__trigger"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? menuId : undefined}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <ChevronDown size={14} strokeWidth={1.75} />
      </IconButton>

      {menuOpen ? (
        <div
          className="document-menu"
          id={menuId}
          role="group"
          aria-label="Documents"
        >
          <div className="document-menu__label">Documents</div>

          <div className="document-menu__list">
            {orderedDocuments.map((document) => {
              const isActive = document.id === activeDocumentId;

              return (
                <button
                  key={document.id}
                  type="button"
                  className="document-menu__item"
                  data-active={isActive || undefined}
                  onClick={() => handleSelectDocument(document.id)}
                >
                  <span className="document-menu__item-title">
                    {document.title}
                  </span>
                  {isActive ? (
                    <Check size={14} strokeWidth={2} aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="document-menu__footer">
            <button
              type="button"
              className="document-menu__new"
              onClick={handleCreateDocument}
            >
              <Plus size={14} strokeWidth={1.75} />
              New document
            </button>
            <button
              type="button"
              className="document-menu__new"
              onClick={() => {
                duplicateDocument(activeDocument.id);
                setMenuOpen(false);
              }}
            >
              <Copy size={14} strokeWidth={1.75} />
              Duplicate current
            </button>
            <button
              type="button"
              className="document-menu__new"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={14} strokeWidth={1.75} />
              Import JSON
            </button>
            <button
              type="button"
              className="document-menu__new document-menu__new--danger"
              onClick={handleDelete}
            >
              <Trash2 size={14} strokeWidth={1.75} />
              Delete current
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="document-menu__file"
              onChange={handleImport}
            />
            <p className="document-menu__hint">Saved in this browser</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
