import { describe, expect, it } from "vitest";
import {
  getDocument,
  useDocumentStore,
} from "@/features/documents/documentStore";
import { createDocument } from "@/features/documents/model";
import { useHistoryStore } from "../historyStore";
import { useCanvasUIStore } from "../uiStore";
import { applyCanvasActions } from "./apply";
import { describeCanvas } from "./inspect";

function setup() {
  const document = createDocument("API integration");
  useHistoryStore.getState().reset(document.id);
  useDocumentStore.setState((state) => ({
    documents: { ...state.documents, [document.id]: document },
    activeDocumentId: document.id,
  }));
  useCanvasUIStore.getState().resetInteraction();
  return document;
}

describe("applyCanvasActions", () => {
  it("commits a batch as one undo step and selects what it created", () => {
    const document = setup();

    const result = applyCanvasActions(document.id, [
      {
        type: "create",
        objects: [
          { type: "text", x: 0, y: 0, text: "First" },
          { type: "heading", x: 0, y: 100, text: "Second", level: 2 },
        ],
      },
      { type: "setViewport", zoom: 1.2 },
    ]);

    expect(result.ok).toBe(true);
    expect(result.applied).toBe(2);
    expect(getDocument(document.id)?.objects).toHaveLength(2);
    expect(useCanvasUIStore.getState().selection).toEqual(result.createdIds);
    expect(useHistoryStore.getState().records[document.id].past).toHaveLength(1);

    useDocumentStore.getState().undo(document.id);
    expect(getDocument(document.id)?.objects).toHaveLength(0);
  });

  it("leaves store and history untouched on a rejected batch", () => {
    const document = setup();
    const before = getDocument(document.id)!.objects;

    const result = applyCanvasActions(document.id, [
      { type: "create", objects: [{ type: "text", x: 0, y: 0 }] },
      { type: "delete", ids: ["missing"] },
    ]);

    expect(result.ok).toBe(false);
    expect(result.errors[0]).toMatchObject({
      index: 1,
      code: "unknown_object",
    });
    expect(getDocument(document.id)!.objects).toBe(before);
    expect(useHistoryStore.getState().records[document.id]?.past ?? []).toHaveLength(0);
  });

  it("reports a missing document", () => {
    const result = applyCanvasActions("does-not-exist", [
      { type: "create", objects: [{ type: "text", x: 0, y: 0 }] },
    ]);

    expect(result.ok).toBe(false);
    expect(result.errors[0].code).toBe("document_not_found");
  });

  it("applies viewport changes without creating an undo step", () => {
    const document = setup();

    const result = applyCanvasActions(document.id, [
      { type: "setViewport", x: 20, y: -10, zoom: 1.4 },
    ]);

    expect(result.ok).toBe(true);
    expect(getDocument(document.id)?.viewport).toEqual({
      x: 20,
      y: -10,
      zoom: 1.4,
    });
    expect(useHistoryStore.getState().records[document.id]?.past ?? []).toHaveLength(0);
  });

  it("feeds the read model from the live store", () => {
    const document = setup();

    const result = applyCanvasActions(document.id, [
      {
        type: "create",
        objects: [{ type: "text", x: 5, y: 7, text: "Visible" }],
      },
    ]);

    const view = describeCanvas(document.id);
    expect(view?.documentId).toBe(document.id);
    expect(view?.objects).toHaveLength(1);
    expect(view?.objects[0]).toMatchObject({ x: 5, y: 7, text: "Visible" });
    expect(view?.selection).toEqual(result.createdIds);
  });
});
