import type {
  CanvasObject,
  CanvasObjectType,
  ListItem,
  ListStyle,
  ShapeKind,
  TextFormat,
} from "./types";

export const DEFAULT_VIEWPORT = { x: 0, y: 0, zoom: 1 };

export const OBJECT_DEFAULT_SIZE: Record<
  Exclude<CanvasObjectType, "group">,
  { width: number; height?: number }
> = {
  text: { width: 280 },
  heading: { width: 360 },
  list: { width: 300 },
  table: { width: 480, height: 240 },
  image: { width: 320, height: 240 },
  shape: { width: 200, height: 120 },
};

export const OBJECT_MIN_SIZE: Record<
  Exclude<CanvasObjectType, "group">,
  { width: number; height: number }
> = {
  text: { width: 120, height: 40 },
  heading: { width: 120, height: 40 },
  list: { width: 140, height: 60 },
  table: { width: 220, height: 100 },
  image: { width: 80, height: 60 },
  shape: { width: 80, height: 60 },
};

export const HEADING_SIZE: Record<1 | 2 | 3, number> = {
  1: 32,
  2: 24,
  3: 19,
};

export const FONT_SIZE_OPTIONS = [12, 14, 16, 18, 20, 24, 32, 40];

export const TEXT_COLORS: Array<{ label: string; value?: string }> = [
  { label: "Default" },
  { label: "Gray", value: "#6b7280" },
  { label: "Blue", value: "#2563eb" },
  { label: "Green", value: "#059669" },
  { label: "Amber", value: "#d97706" },
  { label: "Red", value: "#dc2626" },
];

export const SHAPE_FILLS: Array<{ label: string; value: string | null }> = [
  { label: "None", value: null },
  { label: "Subtle", value: "var(--surface-sunken)" },
  { label: "Blue", value: "#e8f0fe" },
  { label: "Green", value: "#e7f6ec" },
  { label: "Amber", value: "#fff4e5" },
  { label: "Red", value: "#fde8e8" },
];

export const DEFAULT_STROKE = "var(--border-strong)";

export function defaultFormat(): TextFormat {
  return {};
}

export function createListItem(text = ""): ListItem {
  return {
    id:
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    text,
    checked: false,
  };
}

export function defaultListItems(style: ListStyle): ListItem[] {
  if (style === "check") {
    return [createListItem("First task"), createListItem("Second task")];
  }

  return [createListItem("First item"), createListItem("Second item")];
}

export function defaultShape(): ShapeKind {
  return "rectangle";
}

export function textDefaults(object: CanvasObject): {
  fontSize: number;
  lineHeight: number;
  weight: number;
} {
  switch (object.type) {
    case "heading":
      return {
        fontSize: HEADING_SIZE[object.level],
        lineHeight: 1.2,
        weight: 650,
      };
    case "table":
      return { fontSize: 13, lineHeight: 1.4, weight: 400 };
    case "shape":
      return { fontSize: 14, lineHeight: 1.3, weight: 500 };
    case "list":
      return { fontSize: 15, lineHeight: 1.5, weight: 400 };
    default:
      return { fontSize: 15, lineHeight: 1.5, weight: 400 };
  }
}
