import type {
  CanvasObjectType,
  ListStyle,
  ShapeKind,
  TextFormat,
} from "../types";

/**
 * The Canvas Action API is the contract that future AI tools call. Actions are
 * plain JSON so they can be produced by a model, a script, or the UI, and they
 * are validated before anything is written to the document.
 */
export const CANVAS_ACTION_API_VERSION = 1;

export const MAX_ACTIONS = 100;
export const MAX_TEXT_LENGTH = 20_000;
export const MAX_LIST_ITEMS = 200;
export const MAX_TABLE_ROWS = 200;
export const MAX_TABLE_COLUMNS = 50;

export type CreateObjectType = Exclude<CanvasObjectType, "group">;
export type ConnectorHandle = "top" | "right" | "bottom" | "left";

export interface ListItemInput {
  text: string;
  checked?: boolean;
}

/** Agents can send plain strings or explicit checklist entries. */
export type ListItemSpec = string | ListItemInput;

export interface ObjectSpec {
  type: CreateObjectType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  /** Text for `text`/`heading` objects. Ignored by other kinds. */
  text?: string;
  level?: 1 | 2 | 3;
  listStyle?: ListStyle;
  items?: ListItemSpec[];
  rows?: string[][];
  headerRow?: boolean;
  headerColumn?: boolean;
  shape?: ShapeKind;
  fill?: string | null;
  stroke?: string;
  /** Text for `shape` objects. */
  label?: string;
  src?: string;
  alt?: string;
  fit?: "contain" | "cover";
  format?: TextFormat;
}

export type ObjectPatch = Omit<ObjectSpec, "type" | "x" | "y"> & {
  x?: number;
  y?: number;
};

export interface CreateAction {
  type: "create";
  objects: ObjectSpec[];
}

export interface DiagramNodeInput {
  label: string;
  kind?: "shape" | "text";
}

export interface DiagramLinkInput {
  from: number;
  to: number;
  label?: string;
}

export interface CreateDiagramAction {
  type: "createDiagram";
  x: number;
  y: number;
  layout?: "horizontal" | "vertical" | "grid";
  gap?: number;
  nodes: DiagramNodeInput[];
  links?: DiagramLinkInput[];
}

export interface UpdateAction {
  type: "update";
  id: string;
  patch: ObjectPatch;
}

export interface DeleteAction {
  type: "delete";
  ids: string[];
}

export interface DuplicateAction {
  type: "duplicate";
  ids: string[];
}

export interface MoveAction {
  type: "move";
  ids: string[];
  dx: number;
  dy: number;
}

export interface GroupAction {
  type: "group";
  ids: string[];
  label?: string;
}

export interface UngroupAction {
  type: "ungroup";
  ids: string[];
}

export interface ReorderAction {
  type: "reorder";
  ids: string[];
  mode: "front" | "back";
}

export interface FormatAction {
  type: "format";
  ids: string[];
  format: TextFormat;
}

export interface AlignAction {
  type: "align";
  ids: string[];
  axis: "horizontal" | "vertical";
  mode: "start" | "center" | "end";
}

export interface DistributeAction {
  type: "distribute";
  ids: string[];
  direction: "horizontal" | "vertical";
  gap?: number;
}

export interface ArrangeAction {
  type: "arrange";
  ids: string[];
  layout: "row" | "column" | "grid";
  columns?: number;
  gap?: number;
}

export interface ConnectAction {
  type: "connect";
  from: string;
  to: string;
  fromHandle?: ConnectorHandle;
  toHandle?: ConnectorHandle;
  label?: string;
  arrow?: boolean;
}

export interface DisconnectAction {
  type: "disconnect";
  ids: string[];
}

export interface SetViewportAction {
  type: "setViewport";
  x?: number;
  y?: number;
  zoom?: number;
}

export type CanvasAction =
  | CreateAction
  | CreateDiagramAction
  | UpdateAction
  | DeleteAction
  | DuplicateAction
  | MoveAction
  | GroupAction
  | UngroupAction
  | ReorderAction
  | FormatAction
  | AlignAction
  | DistributeAction
  | ArrangeAction
  | ConnectAction
  | DisconnectAction
  | SetViewportAction;

export type CanvasActionType = CanvasAction["type"];

export const CANVAS_ACTION_TYPES: readonly CanvasActionType[] = [
  "create",
  "createDiagram",
  "update",
  "delete",
  "duplicate",
  "move",
  "group",
  "ungroup",
  "reorder",
  "format",
  "align",
  "distribute",
  "arrange",
  "connect",
  "disconnect",
  "setViewport",
];

export type CanvasErrorCode =
  | "invalid_action"
  | "invalid_value"
  | "unknown_object"
  | "incompatible_patch"
  | "self_connection"
  | "duplicate_connection"
  | "nothing_to_group"
  | "nothing_to_ungroup"
  | "not_textual"
  | "document_not_found";

export interface CanvasActionError {
  /** Index of the failing action, or -1 when the whole call failed. */
  index: number;
  code: CanvasErrorCode;
  message: string;
  /** Dotted path into the request, e.g. `actions[0].objects[1].level`. */
  path?: string;
}

const GEOMETRY: readonly (keyof ObjectPatch)[] = [
  "x",
  "y",
  "width",
  "height",
];

/**
 * Which patch fields make sense for each object kind. Sending `rows` to a
 * heading is a mistake worth reporting rather than silently ignoring.
 */
export const PATCH_KEYS: Record<
  CanvasObjectType,
  readonly (keyof ObjectPatch)[]
> = {
  text: [...GEOMETRY, "text", "format"],
  heading: [...GEOMETRY, "text", "level", "format"],
  list: [...GEOMETRY, "items", "listStyle", "format"],
  table: [...GEOMETRY, "rows", "headerRow", "headerColumn", "format"],
  image: [...GEOMETRY, "src", "alt", "fit"],
  shape: [...GEOMETRY, "label", "shape", "fill", "stroke", "format"],
  group: [...GEOMETRY, "label"],
};

export const ZOOM_RANGE = { min: 0.2, max: 2.5 } as const;
