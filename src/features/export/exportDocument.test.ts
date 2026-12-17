import { describe, expect, it } from "vitest";
import { createDocument } from "@/features/documents/model";
import { createObject } from "@/features/canvas/operations";
import {
  documentToExport,
  documentToMarkdown,
  documentToSvg,
} from "./exportDocument";

describe("exportDocument", () => {
  it("produces a re-importable JSON document", () => {
    const document = createDocument("Linear algebra");
    document.objects = [
      createObject("text", { x: 10, y: 20 }, 1, { text: "Eigenvectors" }),
    ];

    const result = documentToExport(document, "json");
    expect(result.extension).toBe("json");
    expect(JSON.parse(result.content)).toMatchObject({ title: "Linear algebra" });
  });

  it("renders a markdown outline", () => {
    const document = createDocument("Notes");
    const list = createObject("list", { x: 0, y: 0 }, 2);
    if (list.type === "list") {
      list.items = [
        { id: "1", text: "First" },
        { id: "2", text: "Second" },
      ];
    }
    document.objects = [
      createObject("heading", { x: 0, y: 0 }, 1, { text: "Vectors" }),
      list,
    ];

    const markdown = documentToMarkdown(document);
    expect(markdown).toContain("# Notes");
    expect(markdown).toContain("## Vectors");
    expect(markdown).toContain("- First");
  });

  it("escapes user text in SVG output", () => {
    const document = createDocument("XSS");
    document.objects = [
      createObject("text", { x: 0, y: 0 }, 1, {
        text: '<script>alert("x")</script>',
      }),
    ];

    const svg = documentToSvg(document);
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).not.toContain("<script>");
  });

  it("includes connectors between existing objects", () => {
    const document = createDocument("Graph");
    const a = createObject("shape", { x: 0, y: 0 }, 1, { text: "A" });
    const b = createObject("shape", { x: 300, y: 0 }, 2, { text: "B" });
    document.objects = [a, b];
    document.connectors = [
      { id: "c1", source: a.id, target: b.id, arrow: true, createdAt: 1, updatedAt: 1 },
    ];

    const svg = documentToSvg(document);
    expect(svg).toContain("<line");
    expect(svg).toContain("folio-arrow");
  });
});
