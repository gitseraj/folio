import { useEffect } from "react";
import { useDocumentStore } from "@/features/documents/documentStore";
import { useCanvasUIStore } from "./uiStore";
import { canvasActions } from "./actions";

export function useCanvasShortcuts(documentId: string): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable = target?.closest(
        "input, textarea, select, [contenteditable='true']",
      );

      if (isEditable) {
        if (event.key === "Escape") {
          (target as HTMLElement).blur();
        }
        return;
      }

      if (event.defaultPrevented) return;

      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          useDocumentStore.getState().redo(documentId);
        } else {
          useDocumentStore.getState().undo(documentId);
        }
        return;
      }

      if (mod && key === "y") {
        event.preventDefault();
        useDocumentStore.getState().redo(documentId);
        return;
      }

      if (mod && key === "d") {
        event.preventDefault();
        canvasActions.duplicateSelection();
        return;
      }

      if (mod && key === "g") {
        event.preventDefault();
        if (event.shiftKey) {
          canvasActions.ungroupSelection();
        } else {
          canvasActions.groupSelection();
        }
        return;
      }

      if (mod && key === "a") {
        event.preventDefault();
        canvasActions.selectAll();
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        canvasActions.deleteSelection();
        return;
      }

      if (event.key === "Escape") {
        canvasActions.finishEditing();
        useCanvasUIStore.getState().clearSelection();
        return;
      }

      if (event.key.startsWith("Arrow")) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const dx =
          event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy =
          event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        canvasActions.nudgeSelection(dx, dy);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [documentId]);
}
