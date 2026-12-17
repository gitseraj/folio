import { getDocument, useDocumentStore } from "@/features/documents/documentStore";
import type { FolioDocument } from "@/features/documents/types";
import { getMeasuredSize } from "../measurements";
import { getObjectSize } from "../operations";
import type {
  CanvasConnector,
  CanvasObject,
  CanvasObjectType,
  ListStyle,
  ShapeKind,
  TextFormat,
  Viewport,
} from "../types";
import { useCanvasUIStore } from "../uiStore";

export interface DescribedObject {
  id: string;
  type: CanvasObjectType;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  parentId?: string;
  text?: string;
  level?: 1 | 2 | 3;
  listStyle?: ListStyle;
  items?: Array<{ id: string; text: string; checked: boolean }>;
  rows?: string[][];
  headerRow?: boolean;
  headerColumn?: boolean;
  shape?: ShapeKind;
  fill?: string | null;
  stroke?: string;
  label?: string;
  src?: string;
  alt?: string;
  fit?: "contain" | "cover";
  format?: TextFormat;
}

export interface DescribedConnector {
  id: string;
  from: string;
  to: string;
  fromHandle?: string;
  toHandle?: string;
  label?: string;
  arrow: boolean;
}

export interface CanvasDescription {
  documentId: string;
  title: string;
  viewport: Viewport;
  selection: string[];
  objects: DescribedObject[];
  connectors: DescribedConnector[];
}

function presentFormat(format: TextFormat | undefined): TextFormat | undefined {
  if (!format) return undefined;
  return Object.keys(format).length > 0 ? { ...format } : undefined;
}

export function describeObject(object: CanvasObject): DescribedObject {
  const size = getObjectSize(object, getMeasuredSize(object.id));
  const base: DescribedObject = {
    id: object.id,
    type: object.type,
    x: object.x,
    y: object.y,
    width: size.width,
    height: size.height,
    zIndex: object.zIndex,
    ...(object.parentId ? { parentId: object.parentId } : {}),
  };

  switch (object.type) {
    case "text":
      return { ...base, text: object.text, format: presentFormat(object.format) };

    case "heading":
      return {
        ...base,
        text: object.text,
        level: object.level,
        format: presentFormat(object.format),
      };

    case "list":
      return {
        ...base,
        listStyle: object.listStyle,
        items: object.items.map((item) => ({
          id: item.id,
          text: item.text,
          checked: Boolean(item.checked),
        })),
        format: presentFormat(object.format),
      };

    case "table":
      return {
        ...base,
        rows: object.rows.map((row) => [...row]),
        headerRow: object.headerRow,
        headerColumn: object.headerColumn,
        format: presentFormat(object.format),
      };

    case "image":
      return {
        ...base,
        src: object.src,
        alt: object.alt,
        fit: object.fit,
      };

    case "shape":
      return {
        ...base,
        label: object.label,
        shape: object.shape,
        fill: object.fill,
        stroke: object.stroke,
        format: presentFormat(object.format),
      };

    case "group":
      return { ...base, ...(object.label ? { label: object.label } : {}) };
  }
}

export function describeConnector(
  connector: CanvasConnector,
): DescribedConnector {
  return {
    id: connector.id,
    from: connector.source,
    to: connector.target,
    ...(connector.sourceHandle ? { fromHandle: connector.sourceHandle } : {}),
    ...(connector.targetHandle ? { toHandle: connector.targetHandle } : {}),
    ...(connector.label ? { label: connector.label } : {}),
    arrow: connector.arrow !== false,
  };
}

export function describeDocument(
  document: FolioDocument,
  selection: string[] = [],
): CanvasDescription {
  return {
    documentId: document.id,
    title: document.title,
    viewport: { ...document.viewport },
    selection: [...selection],
    objects: document.objects.map(describeObject),
    connectors: document.connectors.map(describeConnector),
  };
}

/** Read model for agents: the current canvas as plain, stable JSON. */
export function describeCanvas(documentId?: string): CanvasDescription | null {
  const id = documentId ?? useDocumentStore.getState().activeDocumentId;
  const document = getDocument(id);
  if (!document) return null;

  return describeDocument(
    document,
    useCanvasUIStore.getState().selection,
  );
}

export function describeSelection(documentId?: string): DescribedObject[] {
  const id = documentId ?? useDocumentStore.getState().activeDocumentId;
  const document = getDocument(id);
  if (!document) return [];

  const selection = new Set(useCanvasUIStore.getState().selection);
  return document.objects
    .filter((object) => selection.has(object.id))
    .map(describeObject);
}
