import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { debouncedStorage } from "@/lib/debouncedStorage";
import { createId } from "@/lib/id";
import { useHistoryStore, type GraphSnapshot } from "@/features/canvas/historyStore";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import type {
  CanvasConnector,
  CanvasObject,
  CanvasGraph,
  Viewport,
} from "@/features/canvas/types";
import {
  createDocument,
  normalizeDocument,
  normalizeDocuments,
  normalizeTitle,
} from "./model";
import type { FolioDocument } from "./types";

interface GraphOptions {
  history?: boolean;
}

interface DocumentsState {
  documents: Record<string, FolioDocument>;
  activeDocumentId: string;
  createDocument: (title?: string) => string;
  renameDocument: (id: string, title: string) => void;
  selectDocument: (id: string) => void;
  deleteDocument: (id: string) => void;
  duplicateDocument: (id: string) => string | null;
  importDocument: (value: unknown) => string | null;
  setGraph: (
    documentId: string,
    graph: CanvasGraph,
    options?: GraphOptions,
  ) => void;
  updateObjects: (
    documentId: string,
    updater: (objects: CanvasObject[]) => CanvasObject[],
    options?: GraphOptions,
  ) => void;
  updateConnectors: (
    documentId: string,
    updater: (connectors: CanvasConnector[]) => CanvasConnector[],
    options?: GraphOptions,
  ) => void;
  setViewport: (documentId: string, viewport: Viewport) => void;
  beginHistory: (documentId: string) => void;
  commitHistory: (documentId: string) => void;
  undo: (documentId: string) => void;
  redo: (documentId: string) => void;
}

interface PersistedDocuments {
  documents: Record<string, FolioDocument>;
  activeDocumentId: string;
}

const initialDocument = createDocument();

function snapshotOf(document: FolioDocument): GraphSnapshot {
  return {
    objects: document.objects,
    connectors: document.connectors,
  };
}

function applyGraph(
  document: FolioDocument,
  graph: CanvasGraph,
): FolioDocument {
  return {
    ...document,
    objects: graph.objects,
    connectors: graph.connectors,
    updatedAt: Date.now(),
  };
}

export const useDocumentStore = create<DocumentsState>()(
  persist(
    (set, get) => ({
      documents: { [initialDocument.id]: initialDocument },
      activeDocumentId: initialDocument.id,

      createDocument: (title) => {
        const currentId = get().activeDocumentId;
        const current = get().documents[currentId];
        if (current) {
          useHistoryStore.getState().commit(currentId, snapshotOf(current));
        }

        const document = createDocument(title);
        useCanvasUIStore.getState().resetInteraction();
        set((state) => ({
          documents: { ...state.documents, [document.id]: document },
          activeDocumentId: document.id,
        }));
        return document.id;
      },

      renameDocument: (id, title) => {
        const nextTitle = normalizeTitle(title);

        set((state) => {
          const document = state.documents[id];
          if (!document || document.title === nextTitle) return state;

          return {
            documents: {
              ...state.documents,
              [id]: { ...document, title: nextTitle, updatedAt: Date.now() },
            },
          };
        });
      },

      selectDocument: (id) => {
        if (!get().documents[id]) return;
        if (get().activeDocumentId === id) return;

        const currentId = get().activeDocumentId;
        const current = get().documents[currentId];
        if (current) {
          useHistoryStore.getState().commit(currentId, snapshotOf(current));
        }

        useCanvasUIStore.getState().resetInteraction();
        set({ activeDocumentId: id });
      },

      deleteDocument: (id) => {
        const state = get();
        if (!state.documents[id]) return;

        useHistoryStore.getState().reset(id);

        const documents = { ...state.documents };
        delete documents[id];

        let activeDocumentId = state.activeDocumentId;

        if (Object.keys(documents).length === 0) {
          const fresh = createDocument();
          documents[fresh.id] = fresh;
          activeDocumentId = fresh.id;
        } else if (activeDocumentId === id) {
          activeDocumentId = Object.keys(documents)[0];
        }

        useCanvasUIStore.getState().resetInteraction();
        set({ documents, activeDocumentId });
      },

      duplicateDocument: (id) => {
        const original = get().documents[id];
        if (!original) return null;

        const timestamp = Date.now();
        const copy: FolioDocument = {
          ...normalizeDocument(original),
          id: createId(),
          title: normalizeTitle(`${original.title} copy`),
          createdAt: timestamp,
          updatedAt: timestamp,
        };

        useCanvasUIStore.getState().resetInteraction();
        set((state) => ({
          documents: { ...state.documents, [copy.id]: copy },
          activeDocumentId: copy.id,
        }));
        return copy.id;
      },

      importDocument: (value) => {
        const normalized = normalizeDocument(value);
        const id = get().documents[normalized.id] ? createId() : normalized.id;
        const imported: FolioDocument = {
          ...normalized,
          id,
          title: normalizeTitle(normalized.title),
        };

        useCanvasUIStore.getState().resetInteraction();
        set((state) => ({
          documents: { ...state.documents, [id]: imported },
          activeDocumentId: id,
        }));
        return id;
      },

      setGraph: (documentId, graph, options = {}) => {
        const document = get().documents[documentId];
        if (!document) return;

        if (
          document.objects === graph.objects &&
          document.connectors === graph.connectors
        ) {
          return;
        }

        if (options.history) {
          useHistoryStore.getState().push(documentId, snapshotOf(document));
        }

        set((state) => {
          const current = state.documents[documentId];
          if (!current) return state;

          return {
            documents: {
              ...state.documents,
              [documentId]: applyGraph(current, graph),
            },
          };
        });
      },

      updateObjects: (documentId, updater, options = {}) => {
        const document = get().documents[documentId];
        if (!document) return;

        const objects = updater(document.objects);
        if (objects === document.objects) return;

        get().setGraph(
          documentId,
          { objects, connectors: document.connectors },
          options,
        );
      },

      updateConnectors: (documentId, updater, options = {}) => {
        const document = get().documents[documentId];
        if (!document) return;

        const connectors = updater(document.connectors);
        if (connectors === document.connectors) return;

        get().setGraph(
          documentId,
          { objects: document.objects, connectors },
          options,
        );
      },

      setViewport: (documentId, viewport) => {
        set((state) => {
          const document = state.documents[documentId];
          if (!document) return state;

          return {
            documents: {
              ...state.documents,
              [documentId]: { ...document, viewport },
            },
          };
        });
      },

      beginHistory: (documentId) => {
        const document = get().documents[documentId];
        if (!document) return;
        useHistoryStore.getState().begin(documentId, snapshotOf(document));
      },

      commitHistory: (documentId) => {
        const document = get().documents[documentId];
        if (!document) return;
        useHistoryStore.getState().commit(documentId, snapshotOf(document));
      },

      undo: (documentId) => {
        const document = get().documents[documentId];
        if (!document) return;

        const previous = useHistoryStore
          .getState()
          .undo(documentId, snapshotOf(document));
        if (!previous) return;

        useCanvasUIStore.getState().resetInteraction();
        set((state) => {
          const current = state.documents[documentId];
          if (!current) return state;

          return {
            documents: {
              ...state.documents,
              [documentId]: applyGraph(current, previous),
            },
          };
        });
      },

      redo: (documentId) => {
        const document = get().documents[documentId];
        if (!document) return;

        const next = useHistoryStore
          .getState()
          .redo(documentId, snapshotOf(document));
        if (!next) return;

        useCanvasUIStore.getState().resetInteraction();
        set((state) => {
          const current = state.documents[documentId];
          if (!current) return state;

          return {
            documents: {
              ...state.documents,
              [documentId]: applyGraph(current, next),
            },
          };
        });
      },
    }),
    {
      name: "folio.documents",
      version: 2,
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state): PersistedDocuments => ({
        documents: state.documents,
        activeDocumentId: state.activeDocumentId,
      }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<PersistedDocuments> | undefined;
        const documents = normalizeDocuments(saved?.documents);

        if (Object.keys(documents).length === 0) {
          return current;
        }

        const savedActive = saved?.activeDocumentId;
        const activeDocumentId =
          savedActive && documents[savedActive]
            ? savedActive
            : Object.keys(documents)[0];

        return { ...current, documents, activeDocumentId };
      },
    },
  ),
);

/** Convenience for non-React modules that need the active document. */
export function getActiveDocument(): FolioDocument | undefined {
  const state = useDocumentStore.getState();
  return state.documents[state.activeDocumentId];
}

export function getDocument(documentId: string): FolioDocument | undefined {
  return useDocumentStore.getState().documents[documentId];
}
