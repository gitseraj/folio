import { describe, expect, it } from "vitest";
import {
  createDocument,
  DEFAULT_DOCUMENT_TITLE,
  MAX_TITLE_LENGTH,
  normalizeTitle,
} from "./model";

describe("normalizeTitle", () => {
  it("trims, collapses whitespace, and caps length", () => {
    expect(normalizeTitle("  Vector   spaces  ")).toBe("Vector spaces");
    expect(normalizeTitle("   ")).toBe(DEFAULT_DOCUMENT_TITLE);
    expect(normalizeTitle("x".repeat(MAX_TITLE_LENGTH + 20))).toHaveLength(
      MAX_TITLE_LENGTH,
    );
  });
});

describe("createDocument", () => {
  it("creates distinct, normalized documents with timestamps", () => {
    const first = createDocument("  Linear algebra ");
    const second = createDocument();

    expect(first.id).not.toBe(second.id);
    expect(first.title).toBe("Linear algebra");
    expect(second.title).toBe(DEFAULT_DOCUMENT_TITLE);
    expect(first.createdAt).toBeGreaterThan(0);
    expect(first.updatedAt).toBe(first.createdAt);
  });
});
