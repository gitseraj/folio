import { createId } from "@/lib/id";
import {
  DEFAULT_STROKE,
  defaultFormat,
  defaultListItems,
  OBJECT_DEFAULT_SIZE,
} from "./defaults";
import type {
  CanvasConnector,
  CanvasGraph,
  CanvasObject,
  CanvasObjectType,
  HeadingObject,
  ImageObject,
  ListObject,
  ListStyle,
  ShapeKind,
  ShapeObject,
  TableObject,
  TextFormat,
  TextObject,
  TextualObject,
  Viewport,
} from "./types";
import { hasTextFormat } from "./types";

export interface CreateObjectOptions {
  text?: string;
  listStyle?: ListStyle;
  shape?: ShapeKind;
  image?: {
    src: string;
    alt?: string;
    sourceUrl?: string;
    attribution?: string;
  };
}

export interface ObjectSize {
  width: number;
  height: number;
}

export interface MeasuredSize {
  width?: number;
  height?: number;
}

export interface NodeGraphChange {
  id: string;
  type: string;
  position?: { x: number; y: number };
  dimensions?: { width: number; height: number };
  setAttributes?: boolean | "width" | "height";
}

export interface GroupResult {
  objects: CanvasObject[];
  groupId: string;
  childIds: string[];
}

export interface UngroupResult {
  objects: CanvasObject[];
  childIds: string[];
}

export interface DuplicateResult {
  objects: CanvasObject[];
  connectors: CanvasConnector[];
  newIds: string[];
}

const GROUP_PADDING = 24;

export function now(): number {
  return Date.now();
}

export function nextZIndex(objects: CanvasObject[]): number {
  return objects.reduce((max, object) => Math.max(max, object.zIndex), 0) + 1;
}

export function getObjectSize(
  object: CanvasObject,
  measured?: MeasuredSize,
): ObjectSize {
  const defaults =
    object.type === "group"
      ? { width: 400, height: 300 }
      : OBJECT_DEFAULT_SIZE[object.type];

  return {
    width: object.width ?? measured?.width ?? defaults.width,
    height:
      object.height ??
      measured?.height ??
      ("height" in defaults && defaults.height ? defaults.height : 100),
  };
}

export function getObjectBounds(
  object: CanvasObject,
  measured?: MeasuredSize,
): { x: number; y: number; width: number; height: number } {
  const size = getObjectSize(object, measured);
  return { x: object.x, y: object.y, ...size };
}

export function createObject(
  type: Exclude<CanvasObjectType, "group">,
  position: { x: number; y: number },
  zIndex: number,
  options: CreateObjectOptions = {},
): CanvasObject {
  const timestamp = now();
  const defaults = OBJECT_DEFAULT_SIZE[type];
  const base = {
    id: createId(),
    x: position.x,
    y: position.y,
    width: defaults.width,
    height: defaults.height,
    zIndex,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  switch (type) {
    case "text": {
      const object: TextObject = {
        ...base,
        type: "text",
        text: options.text ?? "New note",
        format: defaultFormat(),
      };
      return object;
    }
    case "heading": {
      const object: HeadingObject = {
        ...base,
        type: "heading",
        text: options.text ?? "Heading",
        level: 1,
        format: defaultFormat(),
      };
      return object;
    }
    case "list": {
      const listStyle = options.listStyle ?? "bullet";
      const object: ListObject = {
        ...base,
        type: "list",
        listStyle,
        items: defaultListItems(listStyle),
        format: defaultFormat(),
      };
      return object;
    }
    case "table": {
      const object: TableObject = {
        ...base,
        type: "table",
        rows: [
          ["Column 1", "Column 2", "Column 3"],
          ["", "", ""],
          ["", "", ""],
        ],
        headerRow: true,
        headerColumn: false,
        format: defaultFormat(),
      };
      return object;
    }
    case "image": {
      const object: ImageObject = {
        ...base,
        type: "image",
        src: options.image?.src ?? "",
        alt: options.image?.alt ?? "Inserted image",
        fit: "contain",
        sourceUrl: options.image?.sourceUrl,
        attribution: options.image?.attribution,
      };
      return object;
    }
    case "shape": {
      const object: ShapeObject = {
        ...base,
        type: "shape",
        shape: options.shape ?? "rectangle",
        label: options.text ?? "",
        fill: null,
        stroke: DEFAULT_STROKE,
        format: defaultFormat(),
      };
      return object;
    }
  }
}

export function createConnector(
  source: string,
  target: string,
  sourceHandle?: string | null,
  targetHandle?: string | null,
): CanvasConnector {
  const timestamp = now();
  return {
    id: createId(),
    source,
    target,
    sourceHandle,
    targetHandle,
    arrow: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function collectDescendants(
  objects: CanvasObject[],
  rootIds: Iterable<string>,
): Set<string> {
  const ids = new Set(rootIds);
  let changed = true;

  while (changed) {
    changed = false;
    for (const object of objects) {
      if (
        object.parentId &&
        ids.has(object.parentId) &&
        !ids.has(object.id)
      ) {
        ids.add(object.id);
        changed = true;
      }
    }
  }

  return ids;
}

function collectSubtree(
  objects: CanvasObject[],
  rootId: string,
): CanvasObject[] {
  const ids = collectDescendants(objects, [rootId]);
  return objects.filter((object) => ids.has(object.id));
}

export function deleteObjects(
  objects: CanvasObject[],
  connectors: CanvasConnector[],
  ids: string[],
): CanvasGraph {
  const existing = new Set(objects.map((object) => object.id));
  const removed = collectDescendants(
    objects,
    ids.filter((id) => existing.has(id)),
  );
  if (removed.size === 0) return { objects, connectors };

  return {
    objects: objects.filter((object) => !removed.has(object.id)),
    connectors: connectors.filter(
      (connector) =>
        !removed.has(connector.source) && !removed.has(connector.target),
    ),
  };
}

export function duplicateObjects(
  objects: CanvasObject[],
  connectors: CanvasConnector[],
  ids: string[],
): DuplicateResult {
  const existingIds = new Set(objects.map((object) => object.id));
  const selected = new Set(ids.filter((id) => existingIds.has(id)));
  const roots = [...selected].filter((id) => {
    const object = objects.find((candidate) => candidate.id === id);
    return !object?.parentId || !selected.has(object.parentId);
  });

  if (roots.length === 0) {
    return { objects, connectors, newIds: [] };
  }

  const idMap = new Map<string, string>();
  const subtreeObjects: CanvasObject[] = [];

  for (const rootId of roots) {
    const subtree = collectSubtree(objects, rootId);
    for (const object of subtree) {
      idMap.set(object.id, createId());
      subtreeObjects.push(object);
    }
  }

  const zOffset = nextZIndex(objects);
  const rootSet = new Set(roots);
  const timestamp = now();

  const clones = subtreeObjects.map((object) => {
    const cloneId = idMap.get(object.id) as string;
    const parentId = object.parentId
      ? idMap.get(object.parentId) ?? object.parentId
      : undefined;
    const isRoot = rootSet.has(object.id);

    return {
      ...structuredClone(object),
      id: cloneId,
      parentId,
      x: object.x + (isRoot ? 24 : 0),
      y: object.y + (isRoot ? 24 : 0),
      zIndex: object.zIndex + zOffset,
      createdAt: timestamp,
      updatedAt: timestamp,
    } as CanvasObject;
  });

  const clonedConnectors = connectors
    .filter(
      (connector) =>
        idMap.has(connector.source) && idMap.has(connector.target),
    )
    .map((connector) => ({
      ...connector,
      id: createId(),
      source: idMap.get(connector.source) as string,
      target: idMap.get(connector.target) as string,
      createdAt: timestamp,
      updatedAt: timestamp,
    }));

  return {
    objects: [...objects, ...clones],
    connectors: [...connectors, ...clonedConnectors],
    newIds: roots.map((rootId) => idMap.get(rootId) as string),
  };
}

export function groupObjects(
  objects: CanvasObject[],
  ids: string[],
  sizeOf: (object: CanvasObject) => MeasuredSize = () => ({}),
): GroupResult | null {
  const eligible = objects.filter(
    (object) =>
      ids.includes(object.id) &&
      !object.parentId &&
      object.type !== "group",
  );

  if (eligible.length < 2) return null;

  const bounds = eligible.map((object) =>
    getObjectBounds(object, sizeOf(object)),
  );
  const minX = Math.min(...bounds.map((bound) => bound.x));
  const minY = Math.min(...bounds.map((bound) => bound.y));
  const maxX = Math.max(...bounds.map((bound) => bound.x + bound.width));
  const maxY = Math.max(...bounds.map((bound) => bound.y + bound.height));

  const groupX = minX - GROUP_PADDING;
  const groupY = minY - GROUP_PADDING;
  const timestamp = now();
  const groupId = createId();

  const group: CanvasObject = {
    id: groupId,
    type: "group",
    x: groupX,
    y: groupY,
    width: maxX - minX + GROUP_PADDING * 2,
    height: maxY - minY + GROUP_PADDING * 2,
    zIndex: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const eligibleIds = new Set(eligible.map((object) => object.id));
  const updated = objects.map((object) => {
    if (!eligibleIds.has(object.id)) return object;

    return {
      ...object,
      parentId: groupId,
      x: object.x - groupX,
      y: object.y - groupY,
      zIndex: Math.max(object.zIndex, 1),
      updatedAt: timestamp,
    };
  });

  return {
    objects: [group, ...updated],
    groupId,
    childIds: [...eligibleIds],
  };
}

export function ungroupObjects(
  objects: CanvasObject[],
  ids: string[],
): UngroupResult | null {
  const groupIds = new Set(
    objects
      .filter((object) => object.type === "group" && ids.includes(object.id))
      .map((object) => object.id),
  );

  if (groupIds.size === 0) return null;

  const groups = new Map(
    objects
      .filter((object) => groupIds.has(object.id))
      .map((object) => [object.id, object]),
  );
  const timestamp = now();
  const childIds: string[] = [];

  const nextObjects = objects
    .filter((object) => !groupIds.has(object.id))
    .map((object) => {
      if (!object.parentId || !groupIds.has(object.parentId)) return object;

      const group = groups.get(object.parentId);
      if (!group) return object;

      childIds.push(object.id);
      return {
        ...object,
        parentId: undefined,
        x: object.x + group.x,
        y: object.y + group.y,
        zIndex: Math.max(object.zIndex, group.zIndex + 1),
        updatedAt: timestamp,
      };
    });

  return { objects: nextObjects, childIds };
}

export type ReorderMode = "front" | "back";

export function reorderObjects(
  objects: CanvasObject[],
  ids: string[],
  mode: ReorderMode,
): CanvasObject[] {
  const affected = collectDescendants(objects, ids);
  if (affected.size === 0) return objects;

  const sorted = [...objects].sort((a, b) => a.zIndex - b.zIndex);
  const selected = sorted.filter((object) => affected.has(object.id));
  const rest = sorted.filter((object) => !affected.has(object.id));
  const ordered = mode === "front" ? [...rest, ...selected] : [...selected, ...rest];
  const zIndices = new Map(
    ordered.map((object, index) => [object.id, index + 1]),
  );

  return objects.map((object) => {
    const zIndex = zIndices.get(object.id);
    return zIndex === undefined || zIndex === object.zIndex
      ? object
      : { ...object, zIndex };
  });
}

function cleanFormat(format: TextFormat): TextFormat {
  const next: TextFormat = { ...format };
  for (const key of Object.keys(next) as Array<keyof TextFormat>) {
    if (next[key] === undefined) delete next[key];
  }
  return next;
}

export function applyTextFormat(
  objects: CanvasObject[],
  ids: string[],
  patch: TextFormat,
): CanvasObject[] {
  const targetIds = new Set(ids);
  const timestamp = now();
  let changed = false;

  const next = objects.map((object) => {
    if (!targetIds.has(object.id) || !hasTextFormat(object)) return object;

    changed = true;
    return {
      ...object,
      format: cleanFormat({ ...object.format, ...patch }),
      updatedAt: timestamp,
    };
  });

  return changed ? next : objects;
}

export function setObjectsFormat(
  objects: CanvasObject[],
  ids: string[],
  patch: TextFormat,
): CanvasObject[] {
  return applyTextFormat(objects, ids, patch);
}

export function getCommonTextFormat(
  objects: TextualObject[],
): Partial<TextFormat> {
  if (objects.length === 0) return {};

  const keys: Array<keyof TextFormat> = [
    "bold",
    "italic",
    "underline",
    "fontSize",
    "color",
    "align",
    "lineHeight",
  ];
  const result: Partial<TextFormat> = {};

  for (const key of keys) {
    const first = objects[0].format[key];
    if (objects.every((object) => object.format[key] === first)) {
      if (first !== undefined) {
        result[key] = first as never;
      }
    }
  }

  return result;
}

export function applyNodeChangesToObjects(
  objects: CanvasObject[],
  changes: NodeGraphChange[],
): CanvasObject[] {
  if (changes.length === 0) return objects;

  const byId = new Map(objects.map((object) => [object.id, object]));
  const timestamp = now();
  let changed = false;

  for (const change of changes) {
    const object = byId.get(change.id);
    if (!object) continue;

    if (change.type === "position" && change.position) {
      if (
        object.x !== change.position.x ||
        object.y !== change.position.y
      ) {
        byId.set(change.id, {
          ...object,
          x: change.position.x,
          y: change.position.y,
          updatedAt: timestamp,
        });
        changed = true;
      }
      continue;
    }

    if (
      change.type === "dimensions" &&
      change.dimensions &&
      change.setAttributes
    ) {
      const updateWidth =
        change.setAttributes === true || change.setAttributes === "width";
      const updateHeight =
        change.setAttributes === true || change.setAttributes === "height";
      const width = updateWidth
        ? change.dimensions.width
        : object.width;
      const height = updateHeight
        ? change.dimensions.height
        : object.height;

      if (object.width !== width || object.height !== height) {
        byId.set(change.id, {
          ...object,
          width,
          height,
          updatedAt: timestamp,
        });
        changed = true;
      }
    }
  }

  return changed ? objects.map((object) => byId.get(object.id) ?? object) : objects;
}

export function moveObjectsBy(
  objects: CanvasObject[],
  ids: string[],
  dx: number,
  dy: number,
): CanvasObject[] {
  const selected = new Set(ids);
  const selectedGroups = new Set(
    objects
      .filter((object) => object.type === "group" && selected.has(object.id))
      .map((object) => object.id),
  );
  const timestamp = now();

  let changed = false;
  const next = objects.map((object) => {
    if (!selected.has(object.id)) return object;
    if (object.parentId && selectedGroups.has(object.parentId)) return object;

    changed = true;
    return {
      ...object,
      x: object.x + dx,
      y: object.y + dy,
      updatedAt: timestamp,
    };
  });

  return changed ? next : objects;
}

export interface DiagramNodeSpec {
  label: string;
  kind?: "shape" | "text";
}

export interface DiagramLinkSpec {
  from: number;
  to: number;
  label?: string;
}

export interface DiagramResult {
  objects: CanvasObject[];
  connectors: CanvasConnector[];
  objectIds: string[];
  connectorIds: string[];
}

/** Builds a labelled node/connector graph as ordinary canvas objects. */
export function createDiagram(
  position: { x: number; y: number },
  layout: "row" | "column" | "horizontal" | "vertical" | "grid",
  gap: number,
  nodes: DiagramNodeSpec[],
  links: DiagramLinkSpec[],
  startZIndex: number,
): DiagramResult {
  const columns =
    layout === "column" || layout === "vertical"
      ? 1
      : layout === "horizontal" || layout === "row"
        ? nodes.length
        : Math.max(1, Math.ceil(Math.sqrt(nodes.length)));

  const cellWidth = Math.max(
    120,
    ...nodes.map((node) =>
      node.kind === "text"
        ? OBJECT_DEFAULT_SIZE.text.width
        : OBJECT_DEFAULT_SIZE.shape.width,
    ),
  );
  const cellHeight = Math.max(
    80,
    ...nodes.map((node) =>
      node.kind === "text" ? 100 : OBJECT_DEFAULT_SIZE.shape.height ?? 120,
    ),
  );

  const objects: CanvasObject[] = [];
  const objectIds: string[] = [];

  nodes.forEach((node, index) => {
    const column = layout === "vertical" || layout === "grid" ? index % columns : index;
    const row = layout === "vertical" || layout === "grid" ? Math.floor(index / columns) : 0;
    const object = createObject(
      node.kind ?? "shape",
      {
        x: position.x + column * (cellWidth + gap),
        y: position.y + row * (cellHeight + gap),
      },
      startZIndex + index,
      { text: node.label },
    );
    objects.push(object);
    objectIds.push(object.id);
  });

  const connectors: CanvasConnector[] = [];
  const connectorIds: string[] = [];

  for (const link of links) {
    const source = objectIds[link.from];
    const target = objectIds[link.to];
    if (!source || !target || source === target) continue;

    const connector: CanvasConnector = {
      ...createConnector(
        source,
        target,
        layout === "vertical" ? "bottom" : "right",
        layout === "vertical" ? "top" : "left",
      ),
      ...(link.label ? { label: link.label } : {}),
    };
    connectors.push(connector);
    connectorIds.push(connector.id);
  }

  return { objects, connectors, objectIds, connectorIds };
}

export type AlignAxis = "horizontal" | "vertical";
export type AlignMode = "start" | "center" | "end";
export type ArrangeLayout = "row" | "column" | "grid";

type Measure = (id: string) => MeasuredSize | undefined;

function layoutBounds(objects: CanvasObject[], ids: string[]): CanvasObject[] {
  const selected = new Set(ids);
  return objects.filter((object) => selected.has(object.id));
}

/** Aligns objects to a shared edge or centre on one axis. */
export function alignObjects(
  objects: CanvasObject[],
  ids: string[],
  axis: AlignAxis,
  mode: AlignMode,
  measure: Measure = () => undefined,
): CanvasObject[] {
  const targets = layoutBounds(objects, ids);
  if (targets.length < 2) return objects;

  const boxes = targets.map((object) => getObjectBounds(object, measure(object.id)));
  const low = axis === "horizontal" ? "x" : "y";
  const sizeKey = axis === "horizontal" ? "width" : "height";
  const min = Math.min(...boxes.map((box) => box[low]));
  const max = Math.max(...boxes.map((box) => box[low] + box[sizeKey]));

  const coordinate = (box: (typeof boxes)[number]): number => {
    if (mode === "start") return min;
    if (mode === "end") return max - box[sizeKey];
    return (min + max) / 2 - box[sizeKey] / 2;
  };

  const byId = new Map(
    boxes.map((box, index) => [
      targets[index].id,
      { ...targets[index], [low]: coordinate(box), updatedAt: now() },
    ]),
  );

  return objects.map((object) => byId.get(object.id) ?? object);
}

/** Spaces objects evenly along one axis, keeping their order. */
export function distributeObjects(
  objects: CanvasObject[],
  ids: string[],
  direction: AlignAxis,
  gap: number | undefined,
  measure: Measure = () => undefined,
): CanvasObject[] {
  const targets = layoutBounds(objects, ids);
  if (targets.length < 3) return objects;

  const axis = direction === "horizontal" ? "x" : "y";
  const sizeKey = direction === "horizontal" ? "width" : "height";
  const ordered = [...targets].sort((a, b) => a[axis] - b[axis]);
  const boxes = ordered.map((object) => getObjectBounds(object, measure(object.id)));

  const first = boxes[0];
  const last = boxes[boxes.length - 1];
  const span = last[axis] + last[sizeKey] - first[axis];
  const totalSize = boxes.reduce((sum, box) => sum + box[sizeKey], 0);
  const actualGap = gap ?? Math.max(0, (span - totalSize) / (boxes.length - 1));

  let cursor = first[axis];
  const byId = new Map<string, CanvasObject>();

  ordered.forEach((object, index) => {
    byId.set(object.id, {
      ...object,
      [axis]: cursor,
      updatedAt: now(),
    });
    cursor += boxes[index][sizeKey] + actualGap;
  });

  return objects.map((object) => byId.get(object.id) ?? object);
}

/** Places objects in a row, column, or grid with a shared gap. */
export function arrangeObjects(
  objects: CanvasObject[],
  ids: string[],
  layout: ArrangeLayout,
  options: { columns?: number; gap?: number } = {},
  measure: Measure = () => undefined,
): CanvasObject[] {
  const targets = layoutBounds(objects, ids);
  if (targets.length === 0) return objects;

  const boxes = targets.map((object) => getObjectBounds(object, measure(object.id)));
  const originX = Math.min(...boxes.map((box) => box.x));
  const originY = Math.min(...boxes.map((box) => box.y));
  const gap = options.gap ?? 24;
  const cellWidth = Math.max(...boxes.map((box) => box.width));
  const cellHeight = Math.max(...boxes.map((box) => box.height));
  const columns =
    layout === "column"
      ? 1
      : layout === "row"
        ? targets.length
        : Math.min(options.columns ?? Math.ceil(Math.sqrt(targets.length)), targets.length);

  const byId = new Map<string, CanvasObject>();

  targets.forEach((object, index) => {
    const column = layout === "column" ? 0 : index % columns;
    const row = layout === "column" ? index : Math.floor(index / columns);

    byId.set(object.id, {
      ...object,
      x: originX + column * (cellWidth + gap),
      y: originY + row * (cellHeight + gap),
      updatedAt: now(),
    });
  });

  return objects.map((object) => byId.get(object.id) ?? object);
}

export function updateObjectFormat(
  object: CanvasObject,
  patch: TextFormat,
): CanvasObject {
  if (!hasTextFormat(object)) return object;

  return {
    ...object,
    format: cleanFormat({ ...object.format, ...patch }),
    updatedAt: now(),
  };
}

export function normalizeViewport(
  viewport: Partial<Viewport> | undefined,
): Viewport {
  return {
    x: typeof viewport?.x === "number" ? viewport.x : 0,
    y: typeof viewport?.y === "number" ? viewport.y : 0,
    zoom:
      typeof viewport?.zoom === "number" && viewport.zoom > 0
        ? viewport.zoom
        : 1,
  };
}
