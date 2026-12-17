import { beforeEach, describe, expect, it } from "vitest";
import { useHistoryStore } from "@/features/canvas/historyStore";
import { createDocument } from "./model";
import { useDocumentStore } from "./documentStore";

describe("document management", () => {
  beforeEach(() => {
    const document = createDocument("Original");
    useHistoryStore.getState().reset(document.id);
    useDocumentStore.setState({
      documents: { [document.id]: document },
      activeDocumentId: document.id,
    });
  });

  it("duplicates the active document into a new one", () => {
    const originalId = useDocumentStore.getState().activeDocumentId;
    const copyId = useDocumentStore.getState().duplicateDocument(originalId);

    expect(copyId).not.toBe(originalId);
    expect(useDocumentStore.getState().activeDocumentId).toBe(copyId);
    expect(
      useDocumentStore.getState().documents[copyId!].title,
    ).toBe("Original copy");
  });

  it("deletes a document and keeps a valid active document", () => {
    const id = useDocumentStore.getState().activeDocumentId;
    useDocumentStore.getState().deleteDocument(id);

    const state = useDocumentStore.getState();
    expect(state.documents[id]).toBeUndefined();
    expect(state.documents[state.activeDocumentId]).toBeDefined();
  });

  it("imports a normalized document", () => {
    const id = useDocumentStore.getState().importDocument({
      title: "  Imported doc  ",
      objects: [
        {
          id: "o1",
          type: "text",
          x: 10,
          y: 20,
          zIndex: 1,
          text: "Hello",
        },
      ],
    });

    const imported = useDocumentStore.getState().documents[id!];
    expect(imported.title).toBe("Imported doc");
    expect(imported.objects).toHaveLength(1);
    expect(useDocumentStore.getState().activeDocumentId).toBe(id);
  });
});
