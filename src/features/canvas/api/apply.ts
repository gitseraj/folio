import {
  getDocument,
  useDocumentStore,
} from "@/features/documents/documentStore";
import { canvasActions } from "../actions";
import { getMeasuredSize } from "../measurements";
import { useCanvasUIStore } from "../uiStore";
import { executeCanvasActions } from "./execute";
import type { CanvasActionError } from "./schema";

export interface CanvasActionResult {
  ok: boolean;
  /** Number of actions in the accepted batch. */
  applied: number;
  createdIds: string[];
  affectedIds: string[];
  errors: CanvasActionError[];
}

/**
 * The write half of the Canvas Action API. A batch is applied as one undo step
 * and either succeeds completely or leaves the document untouched.
 */
export function applyCanvasActions(
  documentId: string,
  input: unknown,
): CanvasActionResult {
  const document = getDocument(documentId);

  if (!document) {
    return {
      ok: false,
      applied: 0,
      createdIds: [],
      affectedIds: [],
      errors: [
        {
          index: -1,
          code: "document_not_found",
          message: `No document with id "${documentId}".`,
        },
      ],
    };
  }

  // A pending text edit belongs to the user; commit it before the batch so the
  // two changes stay separate undo steps.
  if (useCanvasUIStore.getState().editingId) {
    canvasActions.finishEditing();
  }

  const result = executeCanvasActions(
    {
      objects: document.objects,
      connectors: document.connectors,
      viewport: document.viewport,
    },
    input,
    { measure: getMeasuredSize },
  );

  if (!result.ok) {
    return {
      ok: false,
      applied: 0,
      createdIds: [],
      affectedIds: [],
      errors: result.errors,
    };
  }

  const graphChanged =
    result.objects !== document.objects ||
    result.connectors !== document.connectors;

  if (graphChanged) {
    useDocumentStore.getState().setGraph(
      documentId,
      { objects: result.objects, connectors: result.connectors },
      { history: true },
    );
  }

  if (result.viewport !== document.viewport) {
    useDocumentStore.getState().setViewport(documentId, result.viewport);
  }

  const stillExists = (id: string) =>
    result.objects.some((object) => object.id === id) ||
    result.connectors.some((connector) => connector.id === id);

  const affectedIds = result.affectedIds.filter(stillExists);
  const ui = useCanvasUIStore.getState();

  if (result.createdIds.length > 0) {
    ui.setSelection(result.createdIds);
  } else if (affectedIds.length > 0) {
    ui.setSelection(affectedIds);
  } else if (result.affectedIds.length > 0) {
    ui.clearSelection();
  }

  return {
    ok: true,
    applied: result.appliedCount,
    createdIds: result.createdIds,
    affectedIds,
    errors: [],
  };
}
