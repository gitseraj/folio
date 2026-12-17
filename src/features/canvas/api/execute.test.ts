import { describe, expect, it } from "vitest";
import { createDocument } from "@/features/documents/model";
import { DEFAULT_VIEWPORT } from "../defaults";
import {
  createConnector,
  createObject,
} from "../operations";
import type { CanvasConnector, CanvasObject, TextObject } from "../types";
import {
  executeCanvasActions,
  type CanvasDraft,
} from "./execute";
import { describeDocument } from "./inspect";

function draft(objects: CanvasObject[] = [], connectors: CanvasConnector[] = []): CanvasDraft {
  return {
    objects,
    connectors,
    viewport: { ...DEFAULT_VIEWPORT },
  };
}

describe("validateCanvasActions", () => {
  it("parses JSON actions into typed objects", () => {
    const result = executeCanvasActions(draft(), [
      {
        type: "create",
        objects: [
          {
            type: "heading",
            x: 10,
            y: 20,
            text: "Title",
            level: 2,
            format: { bold: true },
          },
          {
            type: "list",
            x: 0,
            y: 0,
            items: ["First", { text: "Done", checked: true }],
          },
        ],
      },
    ]);

    expect(result.ok).toBe(true);
    expect(result.appliedCount).toBe(1);
    expect(result.createdIds).toHaveLength(2);
    expect(result.objects[0]).toMatchObject({
      type: "heading",
      x: 10,
      y: 20,
      text: "Title",
      level: 2,
      format: { bold: true },
      zIndex: 1,
    });
    expect(result.objects[1]).toMatchObject({ type: "list", listStyle: "bullet" });
    expect(result.objects[1].type === "list" && result.objects[1].items).toEqual([
      { id: expect.any(String), text: "First", checked: false },
      { id: expect.any(String), text: "Done", checked: true },
    ]);
  });

  it("reports structural errors with action paths", () => {
    const result = executeCanvasActions(draft(), [
      {
        type: "create",
        objects: [
          { type: "heading", x: 0, y: 0, level: 7, rows: [["x"]] },
        ],
      },
    ]);

    expect(result.ok).toBe(false);
    expect(result.errors.map((error) => error.code)).toEqual(
      expect.arrayContaining(["invalid_value", "incompatible_patch"]),
    );
    expect(result.errors.some((error) =>
      error.path?.endsWith(".rows"),
    )).toBe(true);
    expect(result.errors[0].index).toBe(0);
  });

  it("rejects an empty or non-array batch", () => {
    expect(executeCanvasActions(draft(), []).errors[0].code).toBe(
      "invalid_action",
    );
    expect(executeCanvasActions(draft(), { type: "create" }).errors[0].code).toBe(
      "invalid_action",
    );
  });

  it("rejects out-of-range zoom", () => {
    const result = executeCanvasActions(draft(), [
      { type: "setViewport", zoom: 9 },
    ]);
    expect(result.errors[0].code).toBe("invalid_value");
  });
});

describe("atomic execution", () => {
  it("leaves the draft untouched when a later action fails", () => {
    const original = createObject("text", { x: 0, y: 0 }, 1);
    const initial = draft([original]);

    const result = executeCanvasActions(initial, [
      { type: "update", id: original.id, patch: { text: "changed" } },
      { type: "delete", ids: ["missing"] },
    ]);

    expect(result.ok).toBe(false);
    expect(result.objects).toBe(initial.objects);
    expect(result.connectors).toBe(initial.connectors);
    expect(result.errors[0]).toMatchObject({
      index: 1,
      code: "unknown_object",
    });
  });

  it("stops at the first semantic error", () => {
    const result = executeCanvasActions(draft(), [
      { type: "delete", ids: ["nope"] },
      { type: "delete", ids: ["also-nope"] },
    ]);

    expect(result.errors).toHaveLength(1);
  });
});

describe("write actions", () => {
  it("merges format patches and rejects fields of the wrong kind", () => {
    const heading = createObject("heading", { x: 0, y: 0 }, 1);

    const merged = executeCanvasActions(draft([heading]), [
      { type: "update", id: heading.id, patch: { format: { italic: true } } },
    ]);
    expect(merged.objects[0]).toMatchObject({ format: { italic: true } });

    const rejected = executeCanvasActions(draft([heading]), [
      {
        type: "update",
        id: heading.id,
        patch: { format: { bold: true }, rows: [["x"]] },
      },
    ]);
    expect(rejected.errors[0].code).toBe("incompatible_patch");
  });

  it("moves, formats, duplicates, and reorders in one batch", () => {
    const a = createObject("text", { x: 0, y: 0 }, 1);
    const b = createObject("text", { x: 200, y: 200 }, 2);

    const result = executeCanvasActions(draft([a, b]), [
      { type: "move", ids: [a.id], dx: 15, dy: -5 },
      { type: "format", ids: [a.id, b.id], format: { bold: true } },
      { type: "duplicate", ids: [a.id] },
      { type: "reorder", ids: [a.id], mode: "front" },
    ]);

    expect(result.ok).toBe(true);
    expect(result.objects).toHaveLength(3);
    expect(result.createdIds).toHaveLength(1);
    expect(result.objects.find((object) => object.id === a.id)).toMatchObject({
      x: 15,
      y: -5,
    });
    expect(
      result.objects.every(
        (object) =>
          object.type !== "text" || object.format.bold === true,
      ),
    ).toBe(true);
    expect(result.objects.find((object) => object.id === a.id)!.zIndex).toBe(
      Math.max(...result.objects.map((object) => object.zIndex)),
    );
  });

  it("groups with a label and ungroups again", () => {
    const a = createObject("text", { x: 0, y: 0 }, 1);
    const b = createObject("text", { x: 300, y: 100 }, 2);

    const grouped = executeCanvasActions(draft([a, b]), [
      { type: "group", ids: [a.id, b.id], label: "Cluster" },
    ]);
    const groupId = grouped.createdIds[0];
    expect(grouped.objects.find((object) => object.id === groupId)).toMatchObject({
      type: "group",
      label: "Cluster",
    });

    const ungrouped = executeCanvasActions(
      {
        objects: grouped.objects,
        connectors: grouped.connectors,
        viewport: grouped.viewport,
      },
      [{ type: "ungroup", ids: [groupId] }],
    );
    expect(ungrouped.ok).toBe(true);
    expect(ungrouped.objects.some((object) => object.type === "group")).toBe(
      false,
    );
    expect(
      ungrouped.objects.find((object) => object.id === a.id)?.parentId,
    ).toBeUndefined();
  });

  it("refuses to group a single object", () => {
    const a = createObject("text", { x: 0, y: 0 }, 1);
    const result = executeCanvasActions(draft([a]), [
      { type: "group", ids: [a.id] },
    ]);
    expect(result.errors[0].code).toBe("nothing_to_group");
  });

  it("connects and disconnects objects", () => {
    const a = createObject("text", { x: 0, y: 0 }, 1);
    const b = createObject("text", { x: 300, y: 0 }, 2);

    const connected = executeCanvasActions(draft([a, b]), [
      {
        type: "connect",
        from: a.id,
        to: b.id,
        label: "supports",
        fromHandle: "right",
      },
    ]);
    expect(connected.connectors).toHaveLength(1);
    expect(connected.connectors[0]).toMatchObject({
      source: a.id,
      target: b.id,
      label: "supports",
      sourceHandle: "right",
    });

    const duplicate = executeCanvasActions(connected, [
      { type: "connect", from: a.id, to: b.id, fromHandle: "right" },
    ]);
    expect(duplicate.errors[0].code).toBe("duplicate_connection");

    const self = executeCanvasActions(connected, [
      { type: "connect", from: a.id, to: a.id },
    ]);
    expect(self.errors[0].code).toBe("self_connection");

    const removed = executeCanvasActions(connected, [
      { type: "disconnect", ids: [connected.connectors[0].id] },
    ]);
    expect(removed.connectors).toHaveLength(0);
  });

  it("deletes objects with their descendants and connectors", () => {
    const a = createObject("text", { x: 0, y: 0 }, 1);
    const b = createObject("text", { x: 0, y: 0 }, 2);
    const connector = createConnector(a.id, b.id);

    const result = executeCanvasActions(draft([a, b], [connector]), [
      { type: "delete", ids: [a.id] },
    ]);

    expect(result.objects.map((object) => object.id)).toEqual([b.id]);
    expect(result.connectors).toEqual([]);
  });

  it("merges partial viewport updates", () => {
    const initial = draft();
    const result = executeCanvasActions(initial, [
      { type: "setViewport", x: 40, zoom: 1.5 },
    ]);

    expect(result.viewport).toEqual({ x: 40, y: 0, zoom: 1.5 });
    expect(initial.viewport).toEqual({ x: 0, y: 0, zoom: 1 });
  });
});

describe("layout and diagram actions", () => {
  it("aligns, distributes, and arranges objects", () => {
    const objects = [0, 1, 2, 3].map((index) =>
      createObject("shape", { x: index * 50, y: index * 30 }, index + 1),
    );

    const result = executeCanvasActions(
      draft(objects),
      [
        { type: "align", ids: objects.map((o) => o.id), axis: "horizontal", mode: "start" },
        { type: "arrange", ids: objects.map((o) => o.id), layout: "grid", columns: 2, gap: 10 },
      ],
      { measure: () => ({ width: 100, height: 60 }) },
    );

    expect(result.ok).toBe(true);
    expect(result.objects).toHaveLength(4);
    expect(result.objects[1].x).toBe(210);
    expect(result.objects[2].y).toBe(130);
  });

  it("creates a diagram as ordinary objects and connectors", () => {
    const result = executeCanvasActions(draft(), [
      {
        type: "createDiagram",
        x: 40,
        y: 80,
        nodes: [{ label: "A" }, { label: "B" }],
        links: [{ from: 0, to: 1, label: "then" }],
      },
    ]);

    expect(result.ok).toBe(true);
    expect(result.createdIds).toHaveLength(2);
    expect(result.connectors).toHaveLength(1);
    expect(result.objects[0]).toMatchObject({ label: "A", x: 40, y: 80 });
  });

  it("rejects unsafe image URLs", () => {
    const result = executeCanvasActions(draft(), [
      {
        type: "create",
        objects: [{ type: "image", x: 0, y: 0, src: "javascript:alert(1)" }],
      },
    ]);

    expect(result.ok).toBe(false);
    expect(result.errors[0].code).toBe("invalid_value");
    expect(result.errors[0].path).toContain(".src");
  });
});

describe("describeDocument", () => {
  it("exposes stable geometry and content for reading agents", () => {
    const document = createDocument("Reading test");
    const text = createObject("text", { x: 12, y: 34 }, 1, {
      text: "Hello",
    }) as TextObject;
    document.objects = [text];
    document.connectors = [];

    const view = describeDocument(document, [text.id]);

    expect(view).toMatchObject({
      documentId: document.id,
      title: "Reading test",
      selection: [text.id],
    });
    expect(view.objects[0]).toMatchObject({
      id: text.id,
      type: "text",
      x: 12,
      y: 34,
      width: 280,
      text: "Hello",
    });
    expect(view.connectors).toEqual([]);
  });
});
