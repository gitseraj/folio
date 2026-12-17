import { create } from "zustand";

interface CanvasUIState {
  /** Selected node and edge ids. Kept out of persisted document content. */
  selection: string[];
  editingId: string | null;
  imageDialogTargetId: string | null;
  setSelection: (ids: string[]) => void;
  clearSelection: () => void;
  setEditing: (id: string | null) => void;
  openImageDialog: (targetId?: string) => void;
  closeImageDialog: () => void;
  resetInteraction: () => void;
}

export const useCanvasUIStore = create<CanvasUIState>()((set) => ({
  selection: [],
  editingId: null,
  imageDialogTargetId: null,

  setSelection: (ids) => {
    set((state) => {
      if (
        ids.length === state.selection.length &&
        ids.every((id, index) => id === state.selection[index])
      ) {
        return state;
      }

      return { selection: ids };
    });
  },

  clearSelection: () => {
    if (useCanvasUIStore.getState().selection.length === 0) return;
    set({ selection: [] });
  },

  setEditing: (editingId) => set({ editingId }),

  openImageDialog: (targetId) =>
    set({ imageDialogTargetId: targetId ?? "" }),

  closeImageDialog: () => set({ imageDialogTargetId: null }),

  resetInteraction: () =>
    set({ selection: [], editingId: null, imageDialogTargetId: null }),
}));
