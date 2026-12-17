import { describe, expect, it } from "vitest";
import { CANVAS_ACTION_TYPES } from "@/features/canvas/api/schema";
import type { CanvasDescription } from "@/features/canvas/api";
import { describeAgentError, parseGeminiResponse } from "./client";
import { buildCanvasContext, buildUserPrompt, SYSTEM_PROMPT } from "./prompt";
import { FOLIO_TOOLS, getFolioTools, TOOL_NAMES } from "./tools";
import { AgentError } from "./types";

const snapshot: CanvasDescription = {
  documentId: "doc-1",
  title: "Linear algebra",
  viewport: { x: 0, y: 0, zoom: 1 },
  selection: ["text-1"],
  objects: [
    {
      id: "text-1",
      type: "text",
      x: 40,
      y: 60,
      width: 280,
      height: 100,
      zIndex: 1,
      text: "Eigenvectors",
    },
  ],
  connectors: [],
};

describe("parseGeminiResponse", () => {
  it("extracts text and function calls", () => {
    const result = parseGeminiResponse({
      candidates: [
        {
          finishReason: "STOP",
          content: {
            role: "model",
            parts: [
              { text: "Working on it." },
              {
                functionCall: {
                  name: "apply_canvas_actions",
                  args: { actions: [{ type: "delete", ids: ["text-1"] }] },
                  id: "call-1",
                },
                thoughtSignature: "signature-1",
              },
            ],
          },
        },
      ],
    });

    expect(result.text).toBe("Working on it.");
    expect(result.finishReason).toBe("STOP");
    expect(result.calls).toHaveLength(1);
    expect(result.calls[0]).toMatchObject({
      name: "apply_canvas_actions",
      id: "call-1",
    });
    expect(result.calls[0].args.actions).toEqual([
      { type: "delete", ids: ["text-1"] },
    ]);
    expect(result.parts).toHaveLength(2);
    expect(result.parts[1].thoughtSignature).toBe("signature-1");
  });

  it("returns an empty result for a text-only answer", () => {
    const result = parseGeminiResponse({
      candidates: [{ content: { parts: [{ text: "Done." }] } }],
    });

    expect(result.text).toBe("Done.");
    expect(result.calls).toEqual([]);
  });

  it("reports blocked prompts and malformed responses", () => {
    expect(() =>
      parseGeminiResponse({ promptFeedback: { blockReason: "SAFETY" } }),
    ).toThrowError(/blocked/i);

    expect(() => parseGeminiResponse(null)).toThrowError(/unexpected/i);
  });
});

describe("tool declarations", () => {
  it("exposes the two Folio tools with all action types", () => {
    const declarations = FOLIO_TOOLS[0].functionDeclarations;
    expect(declarations.map((tool) => tool.name)).toEqual([
      TOOL_NAMES.describe,
      TOOL_NAMES.apply,
    ]);

    const apply = declarations[1];
    const actionType = apply.parameters.properties.actions.items.properties.type;
    expect(actionType.enum).toEqual([...CANVAS_ACTION_TYPES]);
    expect(apply.parameters.required).toEqual(["actions"]);
  });

  it("adds Google Search grounding only when enabled", () => {
    expect(getFolioTools(false)).toHaveLength(1);
    const enabled = getFolioTools(true);
    expect(enabled).toHaveLength(2);
    expect(enabled[1]).toEqual({ googleSearch: {} });
  });
});

describe("prompt", () => {
  it("includes the instruction and a compact canvas snapshot", () => {
    const prompt = buildUserPrompt("  Add a heading  ", snapshot);

    expect(prompt).toContain("Instruction: Add a heading");
    expect(prompt).toContain("<canvas>");
    expect(prompt).toContain('"title": "Linear algebra"');
    expect(prompt).toContain('"text": "Eigenvectors"');
    expect(SYSTEM_PROMPT).toContain("apply_canvas_actions");
  });

  it("clips long text and caps the object list", () => {
    const long = "x".repeat(500);
    const context = buildCanvasContext({
      ...snapshot,
      objects: [
        { ...snapshot.objects[0], text: long },
        ...Array.from({ length: 90 }, (_, index) => ({
          ...snapshot.objects[0],
          id: `extra-${index}`,
        })),
      ],
    });

    expect(context).toContain('"totalObjects": 91');
    expect(context).toContain("…");
    expect(context).not.toContain(long);
  });
});

describe("describeAgentError", () => {
  it("uses friendly messages for known errors", () => {
    expect(
      describeAgentError(new AgentError("missing_key", "Add a key")),
    ).toBe("Add a key");
    expect(describeAgentError(new Error("boom"))).toBe("boom");
    expect(describeAgentError("unknown")).toBe(
      "Something went wrong while talking to Gemini.",
    );
  });
});
