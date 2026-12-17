import { useDocumentStore, getActiveDocument } from "@/features/documents/documentStore";
import type { FolioDocument } from "@/features/documents/types";
import { useCanvasUIStore } from "./uiStore";
import { getMeasuredSize } from "./measurements";
import { createListItem } from "./defaults";
import {
  applyTextFormat,
  createObject,
  createConnector,
  deleteObjects,
  duplicateObjects,
  groupObjects,
  moveObjectsBy,
  now,
  reorderObjects,
  ungroupObjects,
  type CreateObjectOptions,
} from "./operations";
import type {
  CanvasConnector,
  CanvasObject,
  CanvasObjectType,
  ListStyle,
  ShapeKind,
  TextFormat,
  TextualObject,
} from "./types";
import { hasTextFormat } from "./types";

type Position = { x: number; y: number };

function activeId(): string {
  return useDocumentStore.getState().activeDocumentId;
}

function activeDocument(): FolioDocument | undefined {
  return getActiveDocument();
}

export function getSelectedObjects(
  document: FolioDocument,
  selection: string[],
): CanvasObject[] {
  if (selection.length === 0) return [];
  const selected = new Set(selection);
  return document.objects.filter((object) => selected.has(object.id));
}

export function getSelectedConnectors(
  document: FolioDocument,
  selection: string[],
): CanvasConnector[] {
  if (selection.length === 0) return [];
  const selected = new Set(selection);
  return document.connectors.filter((connector) => selected.has(connector.id));
}

export function getTextualSelection(
  objects: CanvasObject[],
): TextualObject[] {
  return objects.filter(hasTextFormat);
}

function updateObject(
  id: string,
  updater: (object: CanvasObject) => CanvasObject,
  history = true,
): void {
  const documentId = activeId();
  const document = activeDocument();
  if (!document) return;

  let changed = false;
  const objects = document.objects.map((object) => {
    if (object.id !== id) return object;
    const next = updater(object);
    if (next !== object) changed = true;
    return next;
  });

  if (!changed) return;

  useDocumentStore
    .getState()
    .setGraph(documentId, { objects, connectors: document.connectors }, { history });
}

function updateObjects(
  ids: string[],
  updater: (object: CanvasObject) => CanvasObject,
  history = true,
): void {
  if (ids.length === 0) return;

  const documentId = activeId();
  const document = activeDocument();
  if (!document) return;

  const target = new Set(ids);
  let changed = false;
  const objects = document.objects.map((object) => {
    if (!target.has(object.id)) return object;
    const next = updater(object);
    if (next !== object) changed = true;
    return next;
  });

  if (!changed) return;

  useDocumentStore
    .getState()
    .setGraph(documentId, { objects, connectors: document.connectors }, { history });
}

export const canvasActions = {
  addObject(
    type: Exclude<CanvasObjectType, "group">,
    position: Position,
    options?: CreateObjectOptions,
  ): string | null {
    const documentId = activeId();
    const document = activeDocument();
    if (!document) return null;

    const object = createObject(
      type,
      position,
      document.objects.reduce(
        (max, candidate) => Math.max(max, candidate.zIndex),
        0,
      ) + 1,
      options,
    );

    useDocumentStore.getState().setGraph(
      documentId,
      {
        objects: [...document.objects, object],
        connectors: document.connectors,
      },
      { history: true },
    );
    useCanvasUIStore.getState().setSelection([object.id]);

    return object.id;
  },

  addImage(
    position: Position,
    image: { src: string; alt?: string; sourceUrl?: string },
  ): string | null {
    return canvasActions.addObject("image", position, { image });
  },

  replaceImage(
    id: string,
    image: { src: string; alt?: string; sourceUrl?: string },
  ): void {
    updateObject(id, (object) => {
      if (object.type !== "image") return object;
      return {
        ...object,
        src: image.src,
        alt: image.alt ?? object.alt,
        sourceUrl: image.sourceUrl,
        updatedAt: now(),
      };
    });
  },

  updateText(id: string, text: string, history = false): void {
    updateObject(
      id,
      (object) => {
        if (object.type !== "text" && object.type !== "heading") return object;
        if (object.text === text) return object;
        return { ...object, text, updatedAt: now() };
      },
      history,
    );
  },

  updateShapeLabel(id: string, label: string, history = false): void {
    updateObject(
      id,
      (object) => {
        if (object.type !== "shape" || object.label === label) return object;
        return { ...object, label, updatedAt: now() };
      },
      history,
    );
  },

  updateGroupLabel(id: string, label: string, history = false): void {
    updateObject(
      id,
      (object) => {
        if (object.type !== "group" || object.label === label) return object;
        return { ...object, label, updatedAt: now() };
      },
      history,
    );
  },

  updateListItem(
    id: string,
    itemId: string,
    text: string,
    history = false,
  ): void {
    updateObject(
      id,
      (object) => {
        if (object.type !== "list") return object;
        const items = object.items.map((item) =>
          item.id === itemId ? { ...item, text } : item,
        );
        return { ...object, items, updatedAt: now() };
      },
      history,
    );
  },

  toggleListItem(id: string, itemId: string, history = true): void {
    updateObject(
      id,
      (object) => {
        if (object.type !== "list") return object;
        const items = object.items.map((item) =>
          item.id === itemId ? { ...item, checked: !item.checked } : item,
        );
        return { ...object, items, updatedAt: now() };
      },
      history,
    );
  },

  addListItem(
    id: string,
    afterItemId?: string,
    history = false,
  ): string | null {
    const item = createListItem();
    let applied = false;

    updateObject(
      id,
      (object) => {
        if (object.type !== "list") return object;
        applied = true;
        const index = afterItemId
          ? object.items.findIndex((candidate) => candidate.id === afterItemId)
          : object.items.length - 1;
        const items = [...object.items];
        items.splice(index + 1, 0, item);
        return { ...object, items, updatedAt: now() };
      },
      history,
    );

    return applied ? item.id : null;
  },

  removeListItem(id: string, itemId: string, history = false): void {
    updateObject(
      id,
      (object) => {
        if (object.type !== "list" || object.items.length <= 1) return object;
        const items = object.items.filter((item) => item.id !== itemId);
        return { ...object, items, updatedAt: now() };
      },
      history,
    );
  },

  setListStyle(id: string, listStyle: ListStyle): void {
    updateObject(id, (object) => {
      if (object.type !== "list" || object.listStyle === listStyle) {
        return object;
      }
      return { ...object, listStyle, updatedAt: now() };
    });
  },

  updateTableCell(
    id: string,
    row: number,
    column: number,
    value: string,
    history = false,
  ): void {
    updateObject(
      id,
      (object) => {
        if (object.type !== "table") return object;
        const rows = object.rows.map((cells, rowIndex) =>
          rowIndex === row
            ? cells.map((cell, columnIndex) =>
                columnIndex === column ? value : cell,
              )
            : cells,
        );
        return { ...object, rows, updatedAt: now() };
      },
      history,
    );
  },

  addTableRow(id: string, history = false): void {
    updateObject(
      id,
      (object) => {
        if (object.type !== "table") return object;
        const columns = object.rows[0]?.length ?? 3;
        return {
          ...object,
          rows: [...object.rows, Array.from({ length: columns }, () => "")],
          updatedAt: now(),
        };
      },
      history,
    );
  },

  addTableColumn(id: string, history = false): void {
    updateObject(
      id,
      (object) => {
        if (object.type !== "table") return object;
        return {
          ...object,
          rows: object.rows.map((cells) => [...cells, ""]),
          updatedAt: now(),
        };
      },
      history,
    );
  },

  setHeadingLevel(id: string, level: 1 | 2 | 3): void {
    updateObject(id, (object) => {
      if (object.type !== "heading" || object.level === level) return object;
      return { ...object, level, updatedAt: now() };
    });
  },

  setShapeKind(id: string, shape: ShapeKind): void {
    updateObject(id, (object) => {
      if (object.type !== "shape" || object.shape === shape) return object;
      return { ...object, shape, updatedAt: now() };
    });
  },

  setShapeFill(id: string, fill: string | null): void {
    updateObject(id, (object) => {
      if (object.type !== "shape" || object.fill === fill) return object;
      return { ...object, fill, updatedAt: now() };
    });
  },

  setImageFit(id: string, fit: "contain" | "cover"): void {
    updateObject(id, (object) => {
      if (object.type !== "image" || object.fit === fit) return object;
      return { ...object, fit, updatedAt: now() };
    });
  },

  beginEditing(id: string): void {
    const ui = useCanvasUIStore.getState();
    if (ui.editingId === id) return;

    if (ui.editingId) {
      canvasActions.finishEditing();
    }

    useDocumentStore.getState().beginHistory(activeId());
    ui.setEditing(id);
  },

  finishEditing(): void {
    const ui = useCanvasUIStore.getState();
    if (!ui.editingId) return;

    ui.setEditing(null);
    useDocumentStore.getState().commitHistory(activeId());
  },

  applyFormat(patch: TextFormat): void {
    const document = activeDocument();
    if (!document) return;

    const selection = useCanvasUIStore.getState().selection;
    const objects = applyTextFormat(document.objects, selection, patch);
    if (objects === document.objects) return;

    useDocumentStore.getState().setGraph(
      activeId(),
      { objects, connectors: document.connectors },
      { history: true },
    );
  },

  applyToSelected(
    updater: (object: CanvasObject) => CanvasObject,
  ): void {
    const selection = useCanvasUIStore.getState().selection;
    updateObjects(selection, updater, true);
  },

  deleteSelection(): void {
    const document = activeDocument();
    if (!document) return;

    const selection = useCanvasUIStore.getState().selection;
    if (selection.length === 0) return;

    const selected = new Set(selection);
    const objectIds = document.objects
      .filter((object) => selected.has(object.id))
      .map((object) => object.id);
    const connectors = document.connectors.filter(
      (connector) => !selected.has(connector.id),
    );

    if (objectIds.length === 0 && connectors.length === document.connectors.length) {
      return;
    }

    const graph = deleteObjects(document.objects, connectors, objectIds);
    useDocumentStore
      .getState()
      .setGraph(activeId(), graph, { history: true });
    useCanvasUIStore.getState().clearSelection();
  },

  duplicateSelection(): void {
    const document = activeDocument();
    if (!document) return;

    const selection = useCanvasUIStore.getState().selection;
    const result = duplicateObjects(
      document.objects,
      document.connectors,
      selection,
    );

    if (result.newIds.length === 0) return;

    useDocumentStore.getState().setGraph(
      activeId(),
      { objects: result.objects, connectors: result.connectors },
      { history: true },
    );
    useCanvasUIStore.getState().setSelection(result.newIds);
  },

  groupSelection(): void {
    const document = activeDocument();
    if (!document) return;

    const selection = useCanvasUIStore.getState().selection;
    const result = groupObjects(
      document.objects,
      selection,
      (object) => getMeasuredSize(object.id) ?? {},
    );

    if (!result) return;

    useDocumentStore.getState().setGraph(
      activeId(),
      { objects: result.objects, connectors: document.connectors },
      { history: true },
    );
    useCanvasUIStore.getState().setSelection([result.groupId]);
  },

  ungroupSelection(): void {
    const document = activeDocument();
    if (!document) return;

    const selection = useCanvasUIStore.getState().selection;
    const result = ungroupObjects(document.objects, selection);
    if (!result) return;

    useDocumentStore.getState().setGraph(
      activeId(),
      { objects: result.objects, connectors: document.connectors },
      { history: true },
    );
    useCanvasUIStore.getState().setSelection(result.childIds);
  },

  reorderSelection(mode: "front" | "back"): void {
    const document = activeDocument();
    if (!document) return;

    const selection = useCanvasUIStore.getState().selection;
    const objects = reorderObjects(document.objects, selection, mode);
    if (objects === document.objects) return;

    useDocumentStore.getState().setGraph(
      activeId(),
      { objects, connectors: document.connectors },
      { history: true },
    );
  },

  nudgeSelection(dx: number, dy: number): void {
    const document = activeDocument();
    if (!document) return;

    const selection = useCanvasUIStore.getState().selection;
    if (selection.length === 0) return;

    const objects = moveObjectsBy(document.objects, selection, dx, dy);
    if (objects === document.objects) return;

    useDocumentStore.getState().setGraph(
      activeId(),
      { objects, connectors: document.connectors },
      { history: true },
    );
  },

  connect(
    source: string,
    target: string,
    sourceHandle?: string | null,
    targetHandle?: string | null,
  ): void {
    const document = activeDocument();
    if (!document || source === target) return;

    const exists = document.connectors.some(
      (connector) =>
        connector.source === source &&
        connector.target === target &&
        (connector.sourceHandle ?? null) === (sourceHandle ?? null) &&
        (connector.targetHandle ?? null) === (targetHandle ?? null),
    );
    if (exists) return;

    const connector = createConnector(
      source,
      target,
      sourceHandle,
      targetHandle,
    );

    useDocumentStore.getState().setGraph(
      activeId(),
      {
        objects: document.objects,
        connectors: [...document.connectors, connector],
      },
      { history: true },
    );
  },

  toggleConnectorArrow(id: string): void {
    const document = activeDocument();
    if (!document) return;

    let changed = false;
    const connectors = document.connectors.map((connector) => {
      if (connector.id !== id) return connector;
      changed = true;
      return {
        ...connector,
        arrow: !connector.arrow,
        updatedAt: now(),
      };
    });

    if (!changed) return;

    useDocumentStore.getState().setGraph(
      activeId(),
      { objects: document.objects, connectors },
      { history: true },
    );
  },

  selectAll(): void {
    const document = activeDocument();
    if (!document) return;

    useCanvasUIStore.getState().setSelection([
      ...document.objects.map((object) => object.id),
      ...document.connectors.map((connector) => connector.id),
    ]);
  },

  clearSelection(): void {
    useCanvasUIStore.getState().clearSelection();
  },
};
