import { isSafeImageUrl } from "@/lib/url";
import type { ListStyle, ShapeKind, TextAlign, TextFormat } from "../types";
import {
  CANVAS_ACTION_TYPES,
  MAX_ACTIONS,
  MAX_LIST_ITEMS,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  MAX_TEXT_LENGTH,
  PATCH_KEYS,
  ZOOM_RANGE,
  type CanvasAction,
  type CanvasActionError,
  type CanvasActionType,
  type CanvasErrorCode,
  type ConnectorHandle,
  type CreateObjectType,
  type DiagramLinkInput,
  type DiagramNodeInput,
  type ListItemSpec,
  type ObjectPatch,
  type ObjectSpec,
} from "./schema";

const CREATE_TYPES: readonly CreateObjectType[] = [
  "text",
  "heading",
  "list",
  "table",
  "image",
  "shape",
];

const LIST_STYLES: readonly ListStyle[] = ["bullet", "number", "check"];
const SHAPE_KINDS: readonly ShapeKind[] = ["rectangle", "ellipse", "diamond"];
const TEXT_ALIGNS: readonly TextAlign[] = ["left", "center", "right"];
const HANDLES: readonly ConnectorHandle[] = ["top", "right", "bottom", "left"];

interface Context {
  errors: CanvasActionError[];
  index: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function report(
  context: Context,
  code: CanvasErrorCode,
  path: string,
  message: string,
): void {
  context.errors.push({ index: context.index, code, path, message });
}

function readString(
  value: unknown,
  path: string,
  context: Context,
  options: { optional?: boolean; maxLength?: number } = {},
): string | undefined {
  if (value === undefined && options.optional) return undefined;
  if (typeof value !== "string") {
    report(context, "invalid_value", path, "Expected a string.");
    return undefined;
  }
  if (value.length > (options.maxLength ?? MAX_TEXT_LENGTH)) {
    report(
      context,
      "invalid_value",
      path,
      `Text is longer than ${options.maxLength ?? MAX_TEXT_LENGTH} characters.`,
    );
    return undefined;
  }
  return value;
}

function readNumber(
  value: unknown,
  path: string,
  context: Context,
  options: {
    optional?: boolean;
    min?: number;
    max?: number;
    integer?: boolean;
  } = {},
): number | undefined {
  if (value === undefined && options.optional) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    report(context, "invalid_value", path, "Expected a finite number.");
    return undefined;
  }
  if (options.integer && !Number.isInteger(value)) {
    report(context, "invalid_value", path, "Expected a whole number.");
    return undefined;
  }
  if (options.min !== undefined && value < options.min) {
    report(context, "invalid_value", path, `Must be at least ${options.min}.`);
    return undefined;
  }
  if (options.max !== undefined && value > options.max) {
    report(context, "invalid_value", path, `Must be at most ${options.max}.`);
    return undefined;
  }
  return value;
}

function readBoolean(
  value: unknown,
  path: string,
  context: Context,
  optional = true,
): boolean | undefined {
  if (value === undefined && optional) return undefined;
  if (typeof value !== "boolean") {
    report(context, "invalid_value", path, "Expected true or false.");
    return undefined;
  }
  return value;
}

function readEnum<T extends string>(
  value: unknown,
  path: string,
  context: Context,
  allowed: readonly T[],
  optional = false,
): T | undefined {
  if (value === undefined && optional) return undefined;
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    report(
      context,
      "invalid_value",
      path,
      `Expected one of: ${allowed.join(", ")}.`,
    );
    return undefined;
  }
  return value as T;
}

function readLevel(
  value: unknown,
  path: string,
  context: Context,
): 1 | 2 | 3 | undefined {
  if (value === undefined) return undefined;
  if (value === 1 || value === 2 || value === 3) return value;
  report(context, "invalid_value", path, "Expected 1, 2, or 3.");
  return undefined;
}

function readIds(
  value: unknown,
  path: string,
  context: Context,
): string[] | undefined {
  if (!Array.isArray(value) || value.length === 0) {
    report(context, "invalid_value", path, "Expected a non-empty array of ids.");
    return undefined;
  }

  const ids: string[] = [];
  value.forEach((entry, index) => {
    if (typeof entry !== "string" || entry.length === 0) {
      report(
        context,
        "invalid_value",
        `${path}[${index}]`,
        "Expected an object id.",
      );
      return;
    }
    if (!ids.includes(entry)) ids.push(entry);
  });

  return ids.length > 0 ? ids : undefined;
}

function readFormat(
  value: unknown,
  path: string,
  context: Context,
): TextFormat | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    report(context, "invalid_value", path, "Expected a format object.");
    return undefined;
  }

  const format: TextFormat = {};

  const bold = readBoolean(value.bold, `${path}.bold`, context);
  if (bold !== undefined) format.bold = bold;

  const italic = readBoolean(value.italic, `${path}.italic`, context);
  if (italic !== undefined) format.italic = italic;

  const underline = readBoolean(value.underline, `${path}.underline`, context);
  if (underline !== undefined) format.underline = underline;

  const fontSize = readNumber(value.fontSize, `${path}.fontSize`, context, {
    optional: true,
    min: 6,
    max: 200,
  });
  if (fontSize !== undefined) format.fontSize = fontSize;

  const color = readString(value.color, `${path}.color`, context, {
    optional: true,
    maxLength: 64,
  });
  if (color !== undefined) format.color = color;

  const align = readEnum(
    value.align,
    `${path}.align`,
    context,
    TEXT_ALIGNS,
    true,
  );
  if (align !== undefined) format.align = align;

  const lineHeight = readNumber(
    value.lineHeight,
    `${path}.lineHeight`,
    context,
    { optional: true, min: 0.8, max: 4 },
  );
  if (lineHeight !== undefined) format.lineHeight = lineHeight;

  return format;
}

function readItems(
  value: unknown,
  path: string,
  context: Context,
): ListItemSpec[] | undefined {
  if (!Array.isArray(value)) {
    report(context, "invalid_value", path, "Expected an array of list items.");
    return undefined;
  }
  if (value.length > MAX_LIST_ITEMS) {
    report(
      context,
      "invalid_value",
      path,
      `A list can hold at most ${MAX_LIST_ITEMS} items.`,
    );
    return undefined;
  }

  const items: ListItemSpec[] = [];

  value.forEach((entry, index) => {
    if (typeof entry === "string") {
      items.push(entry.slice(0, MAX_TEXT_LENGTH));
      return;
    }

    if (!isRecord(entry)) {
      report(
        context,
        "invalid_value",
        `${path}[${index}]`,
        "Expected a string or an item object.",
      );
      return;
    }

    const text = readString(entry.text, `${path}[${index}].text`, context, {
      maxLength: MAX_TEXT_LENGTH,
    });
    if (text === undefined) return;

    const checked = readBoolean(
      entry.checked,
      `${path}[${index}].checked`,
      context,
    );

    items.push(checked === undefined ? { text } : { text, checked });
  });

  return items;
}

function readRows(
  value: unknown,
  path: string,
  context: Context,
): string[][] | undefined {
  if (!Array.isArray(value) || value.length === 0) {
    report(context, "invalid_value", path, "Expected a non-empty array of rows.");
    return undefined;
  }
  if (value.length > MAX_TABLE_ROWS) {
    report(
      context,
      "invalid_value",
      path,
      `A table can hold at most ${MAX_TABLE_ROWS} rows.`,
    );
    return undefined;
  }

  const rows: string[][] = [];
  let columns = 0;

  value.forEach((row, rowIndex) => {
    if (!Array.isArray(row) || row.length === 0) {
      report(
        context,
        "invalid_value",
        `${path}[${rowIndex}]`,
        "Expected a non-empty array of cells.",
      );
      return;
    }
    if (row.length > MAX_TABLE_COLUMNS) {
      report(
        context,
        "invalid_value",
        `${path}[${rowIndex}]`,
        `A row can hold at most ${MAX_TABLE_COLUMNS} cells.`,
      );
      return;
    }
    columns = Math.max(columns, row.length);

    const cells: string[] = [];
    row.forEach((cell, cellIndex) => {
      if (typeof cell !== "string") {
        report(
          context,
          "invalid_value",
          `${path}[${rowIndex}][${cellIndex}]`,
          "Expected a string.",
        );
        return;
      }
      cells.push(cell.slice(0, MAX_TEXT_LENGTH));
    });
    rows.push(cells);
  });

  if (rows.length === 0) return undefined;

  return rows.map((row) =>
    Array.from({ length: columns }, (_, index) => row[index] ?? ""),
  );
}

function readPatchFields(
  raw: Record<string, unknown>,
  path: string,
  context: Context,
  allowed: readonly (keyof ObjectPatch)[],
): ObjectPatch {
  const patch: ObjectPatch = {};

  for (const key of Object.keys(raw)) {
    if (key === "type") continue;
    if (!(allowed as readonly string[]).includes(key)) {
      report(
        context,
        "incompatible_patch",
        `${path}.${key}`,
        `"${key}" is not valid for this object type.`,
      );
    }
  }

  const x = readNumber(raw.x, `${path}.x`, context, { optional: true });
  if (x !== undefined) patch.x = x;

  const y = readNumber(raw.y, `${path}.y`, context, { optional: true });
  if (y !== undefined) patch.y = y;

  const width = readNumber(raw.width, `${path}.width`, context, {
    optional: true,
    min: 1,
  });
  if (width !== undefined) patch.width = width;

  const height = readNumber(raw.height, `${path}.height`, context, {
    optional: true,
    min: 1,
  });
  if (height !== undefined) patch.height = height;

  if (allowed.includes("text")) {
    const text = readString(raw.text, `${path}.text`, context, {
      optional: true,
    });
    if (text !== undefined) patch.text = text;
  }

  if (allowed.includes("level")) {
    const level = readLevel(raw.level, `${path}.level`, context);
    if (level !== undefined) patch.level = level;
  }

  if (allowed.includes("listStyle")) {
    const listStyle = readEnum(
      raw.listStyle,
      `${path}.listStyle`,
      context,
      LIST_STYLES,
      true,
    );
    if (listStyle !== undefined) patch.listStyle = listStyle;
  }

  if (allowed.includes("items") && raw.items !== undefined) {
    const items = readItems(raw.items, `${path}.items`, context);
    if (items !== undefined) patch.items = items;
  }

  if (allowed.includes("rows") && raw.rows !== undefined) {
    const rows = readRows(raw.rows, `${path}.rows`, context);
    if (rows !== undefined) patch.rows = rows;
  }

  if (allowed.includes("headerRow")) {
    const headerRow = readBoolean(
      raw.headerRow,
      `${path}.headerRow`,
      context,
    );
    if (headerRow !== undefined) patch.headerRow = headerRow;
  }

  if (allowed.includes("headerColumn")) {
    const headerColumn = readBoolean(
      raw.headerColumn,
      `${path}.headerColumn`,
      context,
    );
    if (headerColumn !== undefined) patch.headerColumn = headerColumn;
  }

  if (allowed.includes("shape")) {
    const shape = readEnum(
      raw.shape,
      `${path}.shape`,
      context,
      SHAPE_KINDS,
      true,
    );
    if (shape !== undefined) patch.shape = shape;
  }

  if (allowed.includes("fill")) {
    if (raw.fill !== undefined) {
      if (raw.fill === null) {
        patch.fill = null;
      } else {
        const fill = readString(raw.fill, `${path}.fill`, context, {
          maxLength: 64,
        });
        if (fill !== undefined) patch.fill = fill;
      }
    }
  }

  if (allowed.includes("stroke")) {
    const stroke = readString(raw.stroke, `${path}.stroke`, context, {
      optional: true,
      maxLength: 64,
    });
    if (stroke !== undefined) patch.stroke = stroke;
  }

  if (allowed.includes("label")) {
    const label = readString(raw.label, `${path}.label`, context, {
      optional: true,
      maxLength: MAX_TEXT_LENGTH,
    });
    if (label !== undefined) patch.label = label;
  }

  if (allowed.includes("src")) {
    const src = readString(raw.src, `${path}.src`, context, { optional: true });
    if (src !== undefined && src !== "" && !isSafeImageUrl(src)) {
      report(
        context,
        "invalid_value",
        `${path}.src`,
        "Use an http(s), data:image, or blob: URL.",
      );
    } else if (src !== undefined) {
      patch.src = src;
    }
  }

  if (allowed.includes("alt")) {
    const alt = readString(raw.alt, `${path}.alt`, context, {
      optional: true,
      maxLength: 500,
    });
    if (alt !== undefined) patch.alt = alt;
  }

  if (allowed.includes("fit")) {
    const fit = readEnum(raw.fit, `${path}.fit`, context, ["contain", "cover"], true);
    if (fit !== undefined) patch.fit = fit;
  }

  if (allowed.includes("format")) {
    const format = readFormat(raw.format, `${path}.format`, context);
    if (format !== undefined) patch.format = format;
  }

  return patch;
}

function readObjectSpec(
  raw: unknown,
  path: string,
  context: Context,
): ObjectSpec | undefined {
  if (!isRecord(raw)) {
    report(context, "invalid_action", path, "Expected an object description.");
    return undefined;
  }

  const type = readEnum(raw.type, `${path}.type`, context, CREATE_TYPES);
  const x = readNumber(raw.x, `${path}.x`, context);
  const y = readNumber(raw.y, `${path}.y`, context);

  if (!type || x === undefined || y === undefined) return undefined;

  const patch = readPatchFields(raw, path, context, PATCH_KEYS[type]);

  return { ...patch, type, x, y };
}

function readAction(
  raw: unknown,
  path: string,
  context: Context,
): CanvasAction | undefined {
  if (!isRecord(raw)) {
    report(context, "invalid_action", path, "Expected an action object.");
    return undefined;
  }

  const type = readEnum<CanvasActionType>(
    raw.type,
    `${path}.type`,
    context,
    CANVAS_ACTION_TYPES,
  );
  if (!type) return undefined;

  switch (type) {
    case "create": {
      if (!Array.isArray(raw.objects) || raw.objects.length === 0) {
        report(
          context,
          "invalid_value",
          `${path}.objects`,
          "Expected a non-empty array of objects.",
        );
        return undefined;
      }
      const objects: ObjectSpec[] = [];
      raw.objects.forEach((entry, index) => {
        const spec = readObjectSpec(
          entry,
          `${path}.objects[${index}]`,
          context,
        );
        if (spec) objects.push(spec);
      });
      return { type, objects };
    }

    case "createDiagram": {
      const x = readNumber(raw.x, `${path}.x`, context);
      const y = readNumber(raw.y, `${path}.y`, context);
      const layout = readEnum(
        raw.layout,
        `${path}.layout`,
        context,
        ["horizontal", "vertical", "grid"] as const,
        true,
      );
      const gap = readNumber(raw.gap, `${path}.gap`, context, {
        optional: true,
        min: 0,
        max: 5000,
      });

      const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : [];
      if (rawNodes.length === 0) {
        report(
          context,
          "invalid_value",
          `${path}.nodes`,
          "Expected a non-empty array of diagram nodes.",
        );
      }

      const nodes: DiagramNodeInput[] = [];
      rawNodes.forEach((entry: unknown, index: number) => {
        if (!isRecord(entry)) {
          report(
            context,
            "invalid_value",
            `${path}.nodes[${index}]`,
            "Expected a diagram node.",
          );
          return;
        }

        const label = readString(
          entry.label,
          `${path}.nodes[${index}].label`,
          context,
          { maxLength: 500 },
        );
        const kind = readEnum(
          entry.kind,
          `${path}.nodes[${index}].kind`,
          context,
          ["shape", "text"] as const,
          true,
        );

        if (label !== undefined) {
          nodes.push({ label, ...(kind ? { kind } : {}) });
        }
      });

      const links: DiagramLinkInput[] = [];
      if (raw.links !== undefined) {
        if (!Array.isArray(raw.links)) {
          report(
            context,
            "invalid_value",
            `${path}.links`,
            "Expected an array of links.",
          );
        } else {
          raw.links.forEach((entry: unknown, index: number) => {
            if (!isRecord(entry)) {
              report(
                context,
                "invalid_value",
                `${path}.links[${index}]`,
                "Expected a link.",
              );
              return;
            }

            const from = readNumber(
              entry.from,
              `${path}.links[${index}].from`,
              context,
              { integer: true, min: 0 },
            );
            const to = readNumber(
              entry.to,
              `${path}.links[${index}].to`,
              context,
              { integer: true, min: 0 },
            );
            const label = readString(
              entry.label,
              `${path}.links[${index}].label`,
              context,
              { optional: true, maxLength: 200 },
            );

            if (from !== undefined && to !== undefined) {
              links.push({
                from,
                to,
                ...(label !== undefined ? { label } : {}),
              });
            }
          });
        }
      }

      if (x === undefined || y === undefined) return undefined;

      return {
        type,
        x,
        y,
        nodes,
        ...(layout ? { layout } : {}),
        ...(gap !== undefined ? { gap } : {}),
        ...(links.length > 0 ? { links } : {}),
      };
    }

    case "update": {
      const id = readString(raw.id, `${path}.id`, context);
      if (!isRecord(raw.patch)) {
        report(context, "invalid_value", `${path}.patch`, "Expected a patch object.");
        return undefined;
      }
      if (!id) return undefined;
      const patch = readPatchFields(raw.patch, `${path}.patch`, context, ALL_PATCH_KEYS);
      return { type, id, patch };
    }

    case "delete":
    case "duplicate":
    case "ungroup":
    case "disconnect": {
      const ids = readIds(raw.ids, `${path}.ids`, context);
      return ids ? { type, ids } : undefined;
    }

    case "move": {
      const ids = readIds(raw.ids, `${path}.ids`, context);
      const dx = readNumber(raw.dx, `${path}.dx`, context);
      const dy = readNumber(raw.dy, `${path}.dy`, context);
      if (!ids || dx === undefined || dy === undefined) return undefined;
      return { type, ids, dx, dy };
    }

    case "group": {
      const ids = readIds(raw.ids, `${path}.ids`, context);
      const label = readString(raw.label, `${path}.label`, context, {
        optional: true,
      });
      return ids ? { type, ids, ...(label !== undefined ? { label } : {}) } : undefined;
    }

    case "reorder": {
      const ids = readIds(raw.ids, `${path}.ids`, context);
      const mode = readEnum(raw.mode, `${path}.mode`, context, [
        "front",
        "back",
      ] as const);
      if (!ids || !mode) return undefined;
      return { type, ids, mode };
    }

    case "format": {
      const ids = readIds(raw.ids, `${path}.ids`, context);
      const format = readFormat(raw.format, `${path}.format`, context);
      if (!ids || !format) return undefined;
      return { type, ids, format };
    }

    case "align": {
      const ids = readIds(raw.ids, `${path}.ids`, context);
      const axis = readEnum(raw.axis, `${path}.axis`, context, [
        "horizontal",
        "vertical",
      ] as const);
      const mode = readEnum(raw.mode, `${path}.mode`, context, [
        "start",
        "center",
        "end",
      ] as const);
      if (!ids || !axis || !mode) return undefined;
      return { type, ids, axis, mode };
    }

    case "distribute": {
      const ids = readIds(raw.ids, `${path}.ids`, context);
      const direction = readEnum(
        raw.direction,
        `${path}.direction`,
        context,
        ["horizontal", "vertical"] as const,
      );
      const gap = readNumber(raw.gap, `${path}.gap`, context, {
        optional: true,
        min: 0,
        max: 5000,
      });
      if (!ids || !direction) return undefined;
      return {
        type,
        ids,
        direction,
        ...(gap !== undefined ? { gap } : {}),
      };
    }

    case "arrange": {
      const ids = readIds(raw.ids, `${path}.ids`, context);
      const layout = readEnum(raw.layout, `${path}.layout`, context, [
        "row",
        "column",
        "grid",
      ] as const);
      const columns = readNumber(raw.columns, `${path}.columns`, context, {
        optional: true,
        integer: true,
        min: 1,
        max: 50,
      });
      const gap = readNumber(raw.gap, `${path}.gap`, context, {
        optional: true,
        min: 0,
        max: 5000,
      });
      if (!ids || !layout) return undefined;
      return {
        type,
        ids,
        layout,
        ...(columns !== undefined ? { columns } : {}),
        ...(gap !== undefined ? { gap } : {}),
      };
    }

    case "connect": {
      const from = readString(raw.from, `${path}.from`, context);
      const to = readString(raw.to, `${path}.to`, context);
      const fromHandle = readEnum(
        raw.fromHandle,
        `${path}.fromHandle`,
        context,
        HANDLES,
        true,
      );
      const toHandle = readEnum(
        raw.toHandle,
        `${path}.toHandle`,
        context,
        HANDLES,
        true,
      );
      const label = readString(raw.label, `${path}.label`, context, {
        optional: true,
        maxLength: 200,
      });
      const arrow = readBoolean(raw.arrow, `${path}.arrow`, context);
      if (!from || !to) return undefined;

      return {
        type,
        from,
        to,
        ...(fromHandle ? { fromHandle } : {}),
        ...(toHandle ? { toHandle } : {}),
        ...(label !== undefined ? { label } : {}),
        ...(arrow !== undefined ? { arrow } : {}),
      };
    }

    case "setViewport": {
      const x = readNumber(raw.x, `${path}.x`, context, { optional: true });
      const y = readNumber(raw.y, `${path}.y`, context, { optional: true });
      const zoom = readNumber(raw.zoom, `${path}.zoom`, context, {
        optional: true,
        min: ZOOM_RANGE.min,
        max: ZOOM_RANGE.max,
      });

      if (x === undefined && y === undefined && zoom === undefined) {
        report(
          context,
          "invalid_value",
          path,
          "Provide x, y, or zoom for setViewport.",
        );
        return undefined;
      }

      return {
        type,
        ...(x !== undefined ? { x } : {}),
        ...(y !== undefined ? { y } : {}),
        ...(zoom !== undefined ? { zoom } : {}),
      };
    }
  }
}

const ALL_PATCH_KEYS: readonly (keyof ObjectPatch)[] = [
  ...PATCH_KEYS.text,
  ...PATCH_KEYS.heading,
  ...PATCH_KEYS.list,
  ...PATCH_KEYS.table,
  ...PATCH_KEYS.image,
  ...PATCH_KEYS.shape,
  ...PATCH_KEYS.group,
];

export interface ValidationResult {
  actions: CanvasAction[];
  errors: CanvasActionError[];
}

/**
 * Parses unknown JSON into typed actions. Structural problems are collected
 * per field so a caller can fix several mistakes in one round trip.
 */
export function validateCanvasActions(input: unknown): ValidationResult {
  if (!Array.isArray(input)) {
    return {
      actions: [],
      errors: [
        {
          index: -1,
          code: "invalid_action",
          message: "Expected an array of canvas actions.",
        },
      ],
    };
  }

  if (input.length === 0) {
    return {
      actions: [],
      errors: [
        {
          index: -1,
          code: "invalid_action",
          message: "No actions were provided.",
        },
      ],
    };
  }

  if (input.length > MAX_ACTIONS) {
    return {
      actions: [],
      errors: [
        {
          index: -1,
          code: "invalid_value",
          message: `At most ${MAX_ACTIONS} actions can be applied at once.`,
        },
      ],
    };
  }

  const errors: CanvasActionError[] = [];
  const actions: CanvasAction[] = [];

  input.forEach((raw, index) => {
    const action = readAction(raw, `actions[${index}]`, { errors, index });
    if (action) actions.push(action);
  });

  if (errors.length > 0) return { actions: [], errors };
  return { actions, errors };
}
