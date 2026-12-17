import { describe, expect, it } from "vitest";
import {
  alignObjects,
  applyNodeChangesToObjects,
  applyTextFormat,
  arrangeObjects,
  createConnector,
  createDiagram,
  createObject,
  deleteObjects,
  distributeObjects,
  duplicateObjects,
  getCommonTextFormat,
  groupObjects,
  moveObjectsBy,
  normalizeViewport,
  reorderObjects,
  ungroupObjects,
} from "./operations";
import type { CanvasObject, TextualObject } from "./types";

function text(id: string, x = 0, y = 0, zIndex = 1): CanvasObject {
  return {
    ...(createObject("text", { x, y }, zIndex, { text: id }) as CanvasObject),
    id,
  };
}

describe("createObject", () => {
  it("builds typed defaults for every object kind", () => {
    const heading = createObject("heading", { x: 10, y: 20 }, 3);
    const list = createObject("list", { x: 0, y: 0 }, 1, {
      listStyle: "check",
    });
    const shape = createObject("shape", { x: 0, y: 0 }, 1, {
      shape: "ellipse",
    });

    expect(heading).toMatchObject({ type: "heading", x: 10, y: 20, zIndex: 3 });
    expect(list.type === "list" && list.items).toHaveLength(2);
    expect(list.type === "list" && list.listStyle).toBe("check");
    expect(shape.type === "shape" && shape.shape).toBe("ellipse");
  });

  it("gives every object a distinct id", () => {
    const ids = new Set(
      Array.from({ length: 20 }, () =>
        createObject("text", { x: 0, y: 0 }, 1).id,
      ),
    );
    expect(ids.size).toBe(20);
  });
});

describe("deleteObjects", () => {
  it("removes descendants and dangling connectors", () => {
    const group: CanvasObject = {
      id: "group",
      type: "group",
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      zIndex: 1,
      createdAt: 1,
      updatedAt: 1,
    };
    const child = { ...text("child", 10, 10, 2), parentId: "group" };
    const loose = text("loose", 200, 200, 3);
    const connector = createConnector("child", "loose");

    const result = deleteObjects(
      [group, child, loose],
      [connector],
      ["group"],
    );

    expect(result.objects.map((object) => object.id)).toEqual(["loose"]);
    expect(result.connectors).toEqual([]);
  });

  it("is a no-op for unknown ids", () => {
    const objects = [text("a")];
    expect(deleteObjects(objects, [], ["missing"]).objects).toBe(objects);
  });
});

describe("duplicateObjects", () => {
  it("clones the subtree, offsets roots, and rewires internal connectors", () => {
    const a = text("a", 0, 0, 1);
    const b = text("b", 40, 0, 2);
    const connector = createConnector("a", "b");

    const result = duplicateObjects([a, b], [connector], ["a", "b"]);

    expect(result.objects).toHaveLength(4);
    expect(result.newIds).toHaveLength(2);

    const [newAId, newBId] = result.newIds;
    const newA = result.objects.find((object) => object.id === newAId);
    expect(newA).toMatchObject({ x: 24, y: 24, zIndex: 4 });

    expect(result.connectors).toHaveLength(2);
    const clone = result.connectors[1];
    expect(clone.id).not.toBe(connector.id);
    expect(clone.source).toBe(newAId);
    expect(clone.target).toBe(newBId);
  });

  it("does not duplicate a child separately from its group", () => {
    const group: CanvasObject = {
      id: "g",
      type: "group",
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      zIndex: 1,
      createdAt: 1,
      updatedAt: 1,
    };
    const child = { ...text("child", 10, 10, 2), parentId: "g" };

    const result = duplicateObjects([group, child], [], ["g", "child"]);

    expect(result.objects).toHaveLength(4);
    expect(result.newIds).toHaveLength(1);

    const clonedChild = result.objects[3];
    expect(clonedChild.parentId).toBe(result.newIds[0]);
    expect(clonedChild.x).toBe(10);
  });
});

describe("group and ungroup", () => {
  it("wraps selection in a group and restores absolute positions", () => {
    const a = text("a", 100, 100, 1);
    const b = text("b", 300, 200, 2);

    const grouped = groupObjects([a, b], ["a", "b"]);
    expect(grouped).not.toBeNull();
    const group = grouped!.objects.find((object) => object.id === grouped!.groupId);
    expect(group).toMatchObject({ type: "group", x: 76, y: 76 });
    expect(group!.width).toBe(528);

    const child = grouped!.objects.find((object) => object.id === "a");
    expect(child).toMatchObject({ parentId: grouped!.groupId, x: 24, y: 24 });

    const ungrouped = ungroupObjects(grouped!.objects, [grouped!.groupId]);
    expect(ungrouped).not.toBeNull();
    expect(ungrouped!.childIds.sort()).toEqual(["a", "b"]);
    expect(
      ungrouped!.objects.find((object) => object.id === "a"),
    ).toMatchObject({ x: 100, y: 100, parentId: undefined });
  });

  it("refuses to group a single object", () => {
    expect(groupObjects([text("a")], ["a"])).toBeNull();
    expect(ungroupObjects([text("a")], ["a"])).toBeNull();
  });
});

describe("ordering and movement", () => {
  it("reorders to front and back", () => {
    const objects = [text("a", 0, 0, 1), text("b", 0, 0, 2), text("c", 0, 0, 3)];

    const front = reorderObjects(objects, ["a"], "front");
    expect(front.find((object) => object.id === "a")!.zIndex).toBe(3);

    const back = reorderObjects(objects, ["c"], "back");
    expect(back.find((object) => object.id === "c")!.zIndex).toBe(1);
  });

  it("nudges only selected objects and skips nested children", () => {
    const group: CanvasObject = {
      id: "g",
      type: "group",
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      zIndex: 1,
      createdAt: 1,
      updatedAt: 1,
    };
    const child = { ...text("child", 10, 10, 2), parentId: "g" };
    const loose = text("loose", 0, 0, 3);

    const moved = moveObjectsBy([group, child, loose], ["g", "child", "loose"], 5, 5);

    expect(moved.find((object) => object.id === "g")).toMatchObject({ x: 5, y: 5 });
    expect(moved.find((object) => object.id === "child")).toMatchObject({ x: 10, y: 10 });
    expect(moved.find((object) => object.id === "loose")).toMatchObject({ x: 5, y: 5 });
  });
});

describe("formatting", () => {
  it("merges patches into textual objects only", () => {
    const a = text("a");
    const image = createObject("image", { x: 0, y: 0 }, 2);

    const next = applyTextFormat([a, image], ["a", "image"], {
      bold: true,
      color: "#2563eb",
    });

    const nextA = next.find((object) => object.id === "a") as TextualObject;
    expect(nextA.format).toEqual({ bold: true, color: "#2563eb" });
    expect(next.find((object) => object.id === image.id)).toBe(image);
  });

  it("reports only shared format values", () => {
    const a = applyTextFormat([text("a")], ["a"], { bold: true, align: "left" });
    const b = applyTextFormat([text("b")], ["b"], { align: "left" });

    const common = getCommonTextFormat([
      a[0] as TextualObject,
      b[0] as TextualObject,
    ]);

    expect(common).toEqual({ align: "left" });
  });
});

describe("node changes", () => {
  it("persists positions and resize dimensions with attributes", () => {
    const a = text("a", 0, 0, 1);

    const moved = applyNodeChangesToObjects([a], [
      { id: "a", type: "position", position: { x: 12, y: 8 } },
      {
        id: "a",
        type: "dimensions",
        dimensions: { width: 320, height: 90 },
        setAttributes: true,
      },
    ]);

    expect(moved[0]).toMatchObject({ x: 12, y: 8, width: 320, height: 90 });
  });

  it("ignores measurement-only dimension changes", () => {
    const a = text("a");
    const next = applyNodeChangesToObjects([a], [
      {
        id: "a",
        type: "dimensions",
        dimensions: { width: 999, height: 999 },
      },
    ]);

    expect(next[0]).toBe(a);
  });
});

describe("layout operations", () => {
  it("aligns objects to a shared edge", () => {
    const a = createObject("shape", { x: 10, y: 50 }, 1);
    const b = createObject("shape", { x: 200, y: 120 }, 2);

    const aligned = alignObjects([a, b], [a.id, b.id], "horizontal", "start");

    expect(aligned.every((object) => object.x === 10)).toBe(true);
  });

  it("distributes objects with an explicit gap", () => {
    const objects = [0, 1, 2].map((index) =>
      createObject("shape", { x: index * 100, y: 0 }, index + 1),
    );

    const spread = distributeObjects(
      objects,
      objects.map((object) => object.id),
      "horizontal",
      30,
    );

    expect(spread.map((object) => object.x)).toEqual([0, 230, 460]);
  });

  it("arranges objects in a grid", () => {
    const objects = [0, 1, 2, 3].map((index) =>
      createObject("shape", { x: index * 10, y: 0 }, index + 1),
    );

    const arranged = arrangeObjects(
      objects,
      objects.map((object) => object.id),
      "grid",
      { columns: 2, gap: 20 },
    );

    expect(arranged.map((object) => ({ x: object.x, y: object.y }))).toEqual([
      { x: 0, y: 0 },
      { x: 220, y: 0 },
      { x: 0, y: 140 },
      { x: 220, y: 140 },
    ]);
  });
});

describe("createDiagram", () => {
  it("builds labelled nodes and rewires links between them", () => {
    const result = createDiagram(
      { x: 50, y: 60 },
      "horizontal",
      20,
      [
        { label: "Start" },
        { label: "Step", kind: "text" },
        { label: "End" },
      ],
      [
        { from: 0, to: 1, label: "next" },
        { from: 1, to: 2 },
      ],
      1,
    );

    expect(result.objects).toHaveLength(3);
    expect(result.connectors).toHaveLength(2);
    expect(result.objectIds).toHaveLength(3);
    expect(result.objects[0]).toMatchObject({ type: "shape", label: "Start" });
    expect(result.objects[1]).toMatchObject({ type: "text", text: "Step" });
    expect(result.connectors[0]).toMatchObject({
      source: result.objectIds[0],
      target: result.objectIds[1],
      label: "next",
    });
    expect(result.objects[1].x).toBe(50 + 280 + 20);
  });
});

describe("normalizeViewport", () => {
  it("falls back to a safe viewport", () => {
    expect(normalizeViewport(undefined)).toEqual({ x: 0, y: 0, zoom: 1 });
    expect(normalizeViewport({ x: 5, zoom: 0 })).toEqual({
      x: 5,
      y: 0,
      zoom: 1,
    });
  });
});
