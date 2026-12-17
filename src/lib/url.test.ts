import { describe, expect, it } from "vitest";
import { isSafeImageUrl } from "./url";

describe("isSafeImageUrl", () => {
  it("accepts web, data-image, and blob URLs", () => {
    expect(isSafeImageUrl("https://example.com/a.png")).toBe(true);
    expect(isSafeImageUrl("http://localhost:5173/a.png")).toBe(true);
    expect(isSafeImageUrl("data:image/png;base64,AAAA")).toBe(true);
    expect(isSafeImageUrl("blob:https://example.com/id")).toBe(true);
  });

  it("rejects active content and empty values", () => {
    expect(isSafeImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeImageUrl("data:text/html;base64,AAAA")).toBe(false);
    expect(isSafeImageUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeImageUrl("")).toBe(false);
  });
});
