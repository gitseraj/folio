export type CanvasObjectType =
  | "text"
  | "heading"
  | "list"
  | "table"
  | "image"
  | "shape"
  | "group";

export type TextAlign = "left" | "center" | "right";
export type ListStyle = "bullet" | "number" | "check";
export type ShapeKind = "rectangle" | "ellipse" | "diamond";

export interface TextFormat {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSize?: number;
  color?: string;
  align?: TextAlign;
  lineHeight?: number;
}

export interface BaseObject {
  id: string;
  type: CanvasObjectType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  zIndex: number;
  parentId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TextObject extends BaseObject {
  type: "text";
  text: string;
  format: TextFormat;
}

export interface HeadingObject extends BaseObject {
  type: "heading";
  text: string;
  level: 1 | 2 | 3;
  format: TextFormat;
}

export interface ListItem {
  id: string;
  text: string;
  checked?: boolean;
}

export interface ListObject extends BaseObject {
  type: "list";
  listStyle: ListStyle;
  items: ListItem[];
  format: TextFormat;
}

export interface TableObject extends BaseObject {
  type: "table";
  rows: string[][];
  headerRow: boolean;
  headerColumn: boolean;
  format: TextFormat;
}

export interface ImageObject extends BaseObject {
  type: "image";
  src: string;
  alt: string;
  fit: "contain" | "cover";
  sourceUrl?: string;
  attribution?: string;
}

export interface ShapeObject extends BaseObject {
  type: "shape";
  shape: ShapeKind;
  label: string;
  fill: string | null;
  stroke: string;
  format: TextFormat;
}

export interface GroupObject extends BaseObject {
  type: "group";
  label?: string;
}

export type CanvasObject =
  | TextObject
  | HeadingObject
  | ListObject
  | TableObject
  | ImageObject
  | ShapeObject
  | GroupObject;

export type TextualObject =
  | TextObject
  | HeadingObject
  | ListObject
  | TableObject
  | ShapeObject;

export interface CanvasConnector {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  label?: string;
  arrow?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface CanvasGraph {
  objects: CanvasObject[];
  connectors: CanvasConnector[];
}

export function hasTextFormat(object: CanvasObject): object is TextualObject {
  return object.type !== "image" && object.type !== "group";
}

export function isGroupObject(object: CanvasObject): object is GroupObject {
  return object.type === "group";
}
