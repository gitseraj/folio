import { createListItem } from "../defaults";
import {
  alignObjects,
  applyTextFormat,
  arrangeObjects,
  createConnector,
  createDiagram,
  createObject,
  deleteObjects,
  distributeObjects,
  duplicateObjects,
  groupObjects,
  moveObjectsBy,
  nextZIndex,
  now,
  reorderObjects,
  ungroupObjects,
} from "../operations";
import type {
  CanvasConnector,
  CanvasObject,
  GroupObject,
  HeadingObject,
  ImageObject,
  ListItem,
  ListObject,
  ShapeObject,
  TableObject,
  TextFormat,
  TextObject,
  Viewport,
} from "../types";
import { hasTextFormat } from "../types";
import {
  PATCH_KEYS,
  type CanvasAction,
  type CanvasActionError,
  type ListItemSpec,
  type ObjectPatch,
  type ObjectSpec,
} from "./schema";
import { validateCanvasActions } from "./validate";

export interface CanvasDraft {
  objects: CanvasObject[];
  connectors: CanvasConnector[];
  viewport: Viewport;
}

export interface ExecuteOptions {
  /** Node sizes measured by the renderer, used when grouping text nodes. */
  measure?: (id: string) => { width: number; height: number } | undefined;
}

export interface ExecuteResult extends CanvasDraft {
  ok: boolean;
  appliedCount: number;
  createdIds: string[];
  affectedIds: string[];
  errors: CanvasActionError[];
}

function failed(
  draft: CanvasDraft,
  errors: CanvasActionError[],
): ExecuteResult {
  return {
    objects: draft.objects,
    connectors: draft.connectors,
    viewport: draft.viewport,
    ok: false,
    appliedCount: 0,
    createdIds: [],
    affectedIds: [],
    errors,
  };
}

function mergeFormat(base: TextFormat, patch: TextFormat): TextFormat {
  const next: TextFormat = { ...base, ...patch };

  for (const key of Object.keys(next) as Array<keyof TextFormat>) {
    if (next[key] === undefined) delete next[key];
  }

  return next;
}

function toListItems(items: ListItemSpec[], previous: ListItem[]): ListItem[] {
  return items.map((item, index) => {
    const previousItem = previous[index];
    const text = typeof item === "string" ? item : item.text;
    const checked =
      typeof item === "string"
        ? previousItem?.checked ?? false
        : item.checked ?? previousItem?.checked ?? false;

    return {
      id: previousItem?.id ?? createListItem().id,
      text,
      checked,
    };
  });
}

/**
 * Applies a validated patch to one object. Fields that do not belong to the
 * object's kind are ignored; the executor rejects them before reaching here.
 */
function applyPatch(object: CanvasObject, patch: ObjectPatch): CanvasObject {
  const timestamp = now();
  const geometry = {
    ...(patch.x !== undefined ? { x: patch.x } : {}),
    ...(patch.y !== undefined ? { y: patch.y } : {}),
    ...(patch.width !== undefined ? { width: patch.width } : {}),
    ...(patch.height !== undefined ? { height: patch.height } : {}),
  };

  switch (object.type) {
    case "text": {
      const next: TextObject = { ...object, ...geometry, updatedAt: timestamp };
      if (patch.text !== undefined) next.text = patch.text;
      if (patch.format) next.format = mergeFormat(object.format, patch.format);
      return next;
    }

    case "heading": {
      const next: HeadingObject = {
        ...object,
        ...geometry,
        updatedAt: timestamp,
      };
      if (patch.text !== undefined) next.text = patch.text;
      if (patch.level !== undefined) next.level = patch.level;
      if (patch.format) next.format = mergeFormat(object.format, patch.format);
      return next;
    }

    case "list": {
      const next: ListObject = { ...object, ...geometry, updatedAt: timestamp };
      if (patch.items) next.items = toListItems(patch.items, object.items);
      if (patch.listStyle !== undefined) next.listStyle = patch.listStyle;
      if (patch.format) next.format = mergeFormat(object.format, patch.format);
      return next;
    }

    case "table": {
      const next: TableObject = { ...object, ...geometry, updatedAt: timestamp };
      if (patch.rows) next.rows = patch.rows;
      if (patch.headerRow !== undefined) next.headerRow = patch.headerRow;
      if (patch.headerColumn !== undefined) {
        next.headerColumn = patch.headerColumn;
      }
      if (patch.format) next.format = mergeFormat(object.format, patch.format);
      return next;
    }

    case "image": {
      const next: ImageObject = { ...object, ...geometry, updatedAt: timestamp };
      if (patch.src !== undefined) next.src = patch.src;
      if (patch.alt !== undefined) next.alt = patch.alt;
      if (patch.fit !== undefined) next.fit = patch.fit;
      return next;
    }

    case "shape": {
      const next: ShapeObject = { ...object, ...geometry, updatedAt: timestamp };
      if (patch.label !== undefined) next.label = patch.label;
      if (patch.shape !== undefined) next.shape = patch.shape;
      if (patch.fill !== undefined) next.fill = patch.fill;
      if (patch.stroke !== undefined) next.stroke = patch.stroke;
      if (patch.format) next.format = mergeFormat(object.format, patch.format);
      return next;
    }

    case "group": {
      const next: GroupObject = { ...object, ...geometry, updatedAt: timestamp };
      if (patch.label !== undefined) next.label = patch.label;
      return next;
    }
  }
}

function createFromSpec(
  spec: ObjectSpec,
  objects: CanvasObject[],
): CanvasObject {
  const base = createObject(
    spec.type,
    { x: spec.x, y: spec.y },
    nextZIndex(objects),
    {
      text: spec.type === "shape" ? spec.label : spec.text,
      listStyle: spec.listStyle,
      shape: spec.shape,
      image:
        spec.type === "image"
          ? { src: spec.src ?? "", alt: spec.alt }
          : undefined,
    },
  );

  return applyPatch(base, spec);
}

/**
 * Applies a batch of actions to a draft. The batch is atomic: if any action is
 * rejected, the original draft is returned untouched with every error found.
 */
export function executeCanvasActions(
  draft: CanvasDraft,
  input: unknown,
  options: ExecuteOptions = {},
): ExecuteResult {
  const { actions, errors } = validateCanvasActions(input);
  if (errors.length > 0) return failed(draft, errors);

  const measure = options.measure ?? (() => undefined);

  let objects = draft.objects;
  let connectors = draft.connectors;
  let viewport = draft.viewport;

  const createdIds: string[] = [];
  const affected = new Set<string>();
  const semantic: CanvasActionError[] = [];

  const reject = (
    index: number,
    code: CanvasActionError["code"],
    message: string,
    path?: string,
  ) => {
    semantic.push({
      index,
      code,
      message,
      ...(path ? { path } : {}),
    });
  };

  const findObject = (id: string) => objects.find((object) => object.id === id);
  const findConnector = (id: string) =>
    connectors.find((connector) => connector.id === id);

  const requireObjects = (action: CanvasAction & { ids: string[] }, index: number) => {
    const missing = action.ids.filter((id) => !findObject(id));
    if (missing.length === 0) return true;

    reject(
      index,
      "unknown_object",
      `No object with id "${missing[0]}".`,
      `actions[${index}].ids`,
    );
    return false;
  };

  for (let index = 0; index < actions.length; index += 1) {
    const action = actions[index];

    switch (action.type) {
      case "create": {
        for (const spec of action.objects) {
          const object = createFromSpec(spec, objects);
          objects = [...objects, object];
          createdIds.push(object.id);
        }
        break;
      }

      case "createDiagram": {
        const diagram = createDiagram(
          { x: action.x, y: action.y },
          action.layout ?? "horizontal",
          action.gap ?? 32,
          action.nodes,
          action.links ?? [],
          nextZIndex(objects),
        );

        objects = [...objects, ...diagram.objects];
        connectors = [...connectors, ...diagram.connectors];
        createdIds.push(...diagram.objectIds);
        diagram.connectorIds.forEach((id) => affected.add(id));
        break;
      }

      case "update": {
        const object = findObject(action.id);
        if (!object) {
          reject(
            index,
            "unknown_object",
            `No object with id "${action.id}".`,
            `actions[${index}].id`,
          );
          break;
        }

        const allowed = PATCH_KEYS[object.type] as readonly string[];
        const invalid = Object.keys(action.patch).filter(
          (key) => !allowed.includes(key),
        );

        if (invalid.length > 0) {
          reject(
            index,
            "incompatible_patch",
            `"${invalid.join('", "')}" cannot be set on a ${object.type} object.`,
            `actions[${index}].patch`,
          );
          break;
        }

        objects = objects.map((candidate) =>
          candidate.id === object.id
            ? applyPatch(candidate, action.patch)
            : candidate,
        );
        affected.add(object.id);
        break;
      }

      case "delete": {
        if (!requireObjects(action, index)) break;

        const graph = deleteObjects(objects, connectors, action.ids);
        objects = graph.objects;
        connectors = graph.connectors;
        action.ids.forEach((id) => affected.add(id));
        break;
      }

      case "duplicate": {
        if (!requireObjects(action, index)) break;

        const result = duplicateObjects(objects, connectors, action.ids);
        objects = result.objects;
        connectors = result.connectors;
        createdIds.push(...result.newIds);
        break;
      }

      case "move": {
        if (!requireObjects(action, index)) break;

        objects = moveObjectsBy(objects, action.ids, action.dx, action.dy);
        action.ids.forEach((id) => affected.add(id));
        break;
      }

      case "group": {
        if (!requireObjects(action, index)) break;

        const result = groupObjects(objects, action.ids, (object) =>
          measure(object.id) ?? {},
        );

        if (!result) {
          reject(
            index,
            "nothing_to_group",
            "Grouping needs at least two ungrouped objects that are not groups.",
            `actions[${index}].ids`,
          );
          break;
        }

        objects = result.objects;

        if (action.label !== undefined) {
          objects = objects.map((object) =>
            object.id === result.groupId
              ? applyPatch(object, { label: action.label })
              : object,
          );
        }

        createdIds.push(result.groupId);
        affected.add(result.groupId);
        break;
      }

      case "ungroup": {
        const result = ungroupObjects(objects, action.ids);

        if (!result) {
          reject(
            index,
            "nothing_to_ungroup",
            "None of those ids is a group.",
            `actions[${index}].ids`,
          );
          break;
        }

        objects = result.objects;
        result.childIds.forEach((id) => affected.add(id));
        break;
      }

      case "reorder": {
        if (!requireObjects(action, index)) break;

        objects = reorderObjects(objects, action.ids, action.mode);
        action.ids.forEach((id) => affected.add(id));
        break;
      }

      case "format": {
        if (!requireObjects(action, index)) break;

        const textual = objects.some(
          (object) => action.ids.includes(object.id) && hasTextFormat(object),
        );

        if (!textual) {
          reject(
            index,
            "not_textual",
            "None of those objects can hold text.",
            `actions[${index}].ids`,
          );
          break;
        }

        objects = applyTextFormat(objects, action.ids, action.format);
        action.ids.forEach((id) => affected.add(id));
        break;
      }

      case "align": {
        if (!requireObjects(action, index)) break;

        objects = alignObjects(
          objects,
          action.ids,
          action.axis,
          action.mode,
          measure,
        );
        action.ids.forEach((id) => affected.add(id));
        break;
      }

      case "distribute": {
        if (!requireObjects(action, index)) break;

        objects = distributeObjects(
          objects,
          action.ids,
          action.direction,
          action.gap,
          measure,
        );
        action.ids.forEach((id) => affected.add(id));
        break;
      }

      case "arrange": {
        if (!requireObjects(action, index)) break;

        objects = arrangeObjects(
          objects,
          action.ids,
          action.layout,
          { columns: action.columns, gap: action.gap },
          measure,
        );
        action.ids.forEach((id) => affected.add(id));
        break;
      }

      case "connect": {
        if (action.from === action.to) {
          reject(
            index,
            "self_connection",
            "An object cannot connect to itself.",
            `actions[${index}].to`,
          );
          break;
        }

        const missing = [action.from, action.to].filter(
          (id) => !findObject(id),
        );
        if (missing.length > 0) {
          reject(
            index,
            "unknown_object",
            `No object with id "${missing[0]}".`,
            `actions[${index}].from`,
          );
          break;
        }

        const duplicate = connectors.some(
          (connector) =>
            connector.source === action.from &&
            connector.target === action.to &&
            (connector.sourceHandle ?? null) === (action.fromHandle ?? null) &&
            (connector.targetHandle ?? null) === (action.toHandle ?? null),
        );

        if (duplicate) {
          reject(
            index,
            "duplicate_connection",
            "That connection already exists.",
            `actions[${index}]`,
          );
          break;
        }

        const connector: CanvasConnector = {
          ...createConnector(
            action.from,
            action.to,
            action.fromHandle,
            action.toHandle,
          ),
          ...(action.label !== undefined ? { label: action.label } : {}),
          ...(action.arrow !== undefined ? { arrow: action.arrow } : {}),
        };

        connectors = [...connectors, connector];
        affected.add(connector.id);
        break;
      }

      case "disconnect": {
        const missing = action.ids.filter((id) => !findConnector(id));

        if (missing.length > 0) {
          reject(
            index,
            "unknown_object",
            `No connector with id "${missing[0]}".`,
            `actions[${index}].ids`,
          );
          break;
        }

        const removed = new Set(action.ids);
        connectors = connectors.filter(
          (connector) => !removed.has(connector.id),
        );
        action.ids.forEach((id) => affected.add(id));
        break;
      }

      case "setViewport": {
        const next: Viewport = {
          x: action.x ?? viewport.x,
          y: action.y ?? viewport.y,
          zoom: action.zoom ?? viewport.zoom,
        };

        if (
          next.x !== viewport.x ||
          next.y !== viewport.y ||
          next.zoom !== viewport.zoom
        ) {
          viewport = next;
        }
        break;
      }
    }

    if (semantic.length > 0) break;
  }

  if (semantic.length > 0) return failed(draft, semantic);

  return {
    objects,
    connectors,
    viewport,
    ok: true,
    appliedCount: actions.length,
    createdIds,
    affectedIds: [...affected],
    errors: [],
  };
}
