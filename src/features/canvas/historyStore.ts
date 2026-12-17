import { create } from "zustand";
import type { CanvasConnector, CanvasObject } from "./types";

export interface GraphSnapshot {
  objects: CanvasObject[];
  connectors: CanvasConnector[];
}

interface HistoryRecord {
  past: GraphSnapshot[];
  future: GraphSnapshot[];
  pending: GraphSnapshot | null;
}

interface HistoryState {
  records: Record<string, HistoryRecord>;
  begin: (documentId: string, snapshot: GraphSnapshot) => void;
  commit: (documentId: string, current: GraphSnapshot) => void;
  push: (documentId: string, snapshot: GraphSnapshot) => void;
  undo: (documentId: string, current: GraphSnapshot) => GraphSnapshot | null;
  redo: (documentId: string, current: GraphSnapshot) => GraphSnapshot | null;
  reset: (documentId: string) => void;
}

const HISTORY_LIMIT = 100;

const EMPTY_RECORD: HistoryRecord = {
  past: [],
  future: [],
  pending: null,
};

function clone(snapshot: GraphSnapshot): GraphSnapshot {
  return structuredClone(snapshot);
}

function sameGraph(a: GraphSnapshot, b: GraphSnapshot): boolean {
  return (
    JSON.stringify(a.objects) === JSON.stringify(b.objects) &&
    JSON.stringify(a.connectors) === JSON.stringify(b.connectors)
  );
}

function withRecord(
  records: Record<string, HistoryRecord>,
  documentId: string,
  record: HistoryRecord,
): Record<string, HistoryRecord> {
  return { ...records, [documentId]: record };
}

export const useHistoryStore = create<HistoryState>()((set, get) => ({
  records: {},

  begin: (documentId, snapshot) => {
    const record = get().records[documentId] ?? EMPTY_RECORD;
    if (record.pending) return;

    set((state) => ({
      records: withRecord(state.records, documentId, {
        ...record,
        pending: clone(snapshot),
      }),
    }));
  },

  commit: (documentId, current) => {
    const record = get().records[documentId];
    if (!record?.pending) return;

    const pending = record.pending;

    set((state) => {
      const latest = state.records[documentId] ?? EMPTY_RECORD;

      if (sameGraph(pending, current)) {
        return {
          records: withRecord(state.records, documentId, {
            ...latest,
            pending: null,
          }),
        };
      }

      return {
        records: withRecord(state.records, documentId, {
          past: [...latest.past, pending].slice(-HISTORY_LIMIT),
          future: [],
          pending: null,
        }),
      };
    });
  },

  push: (documentId, snapshot) => {
    const record = get().records[documentId] ?? EMPTY_RECORD;

    set((state) => ({
      records: withRecord(state.records, documentId, {
        past: [...record.past, clone(snapshot)].slice(-HISTORY_LIMIT),
        future: [],
        pending: null,
      }),
    }));
  },

  undo: (documentId, current) => {
    const record = get().records[documentId] ?? EMPTY_RECORD;
    if (record.past.length === 0) return null;

    const previous = record.past[record.past.length - 1];

    set((state) => ({
      records: withRecord(state.records, documentId, {
        past: record.past.slice(0, -1),
        future: [...record.future, clone(current)],
        pending: null,
      }),
    }));

    return clone(previous);
  },

  redo: (documentId, current) => {
    const record = get().records[documentId] ?? EMPTY_RECORD;
    if (record.future.length === 0) return null;

    const next = record.future[record.future.length - 1];

    set((state) => ({
      records: withRecord(state.records, documentId, {
        past: [...record.past, clone(current)],
        future: record.future.slice(0, -1),
        pending: null,
      }),
    }));

    return clone(next);
  },

  reset: (documentId) => {
    set((state) => {
      if (!state.records[documentId]) return state;

      const records = { ...state.records };
      delete records[documentId];
      return { records };
    });
  },
}));

export function selectCanUndo(documentId: string) {
  return (state: HistoryState) =>
    (state.records[documentId]?.past.length ?? 0) > 0;
}

export function selectCanRedo(documentId: string) {
  return (state: HistoryState) =>
    (state.records[documentId]?.future.length ?? 0) > 0;
}
