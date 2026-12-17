import { CANVAS_ACTION_TYPES } from "@/features/canvas/api/schema";

const ACTIONS_DESCRIPTION = `Apply one or more typed canvas actions atomically. Either every action succeeds or none do.
Coordinates are canvas-space pixels with the origin at the top-left; x grows right, y grows down.
Use ids from describe_canvas (or from createdIds in an earlier call) — never invent an id.
Action shapes:
- create: { type: "create", objects: [{ type: "text"|"heading"|"list"|"table"|"shape"|"image", x, y, ...content }] }
  content fields: text, level (1-3 for heading), items (string[] for list), rows (string[][] for table), shape ("rectangle"|"ellipse"|"diamond"), label (shape), src/alt/fit (image), and format ({bold,italic,underline,fontSize,color,align,lineHeight}).
- update: { type: "update", id, patch: { ...any content or x/y/width/height/format field } }
- delete: { type: "delete", ids: string[] }
- duplicate: { type: "duplicate", ids: string[] }
- move: { type: "move", ids: string[], dx, dy }
- group: { type: "group", ids: string[], label? } — needs at least two objects
- ungroup: { type: "ungroup", ids: string[] }
- reorder: { type: "reorder", ids: string[], mode: "front"|"back" }
- format: { type: "format", ids: string[], format: {...} }
- align: { type: "align", ids, axis: "horizontal"|"vertical", mode: "start"|"center"|"end" }
- distribute: { type: "distribute", ids, direction: "horizontal"|"vertical", gap? } — needs at least three objects
- arrange: { type: "arrange", ids, layout: "row"|"column"|"grid", columns?, gap? } — use this to lay out several objects tidily
- createDiagram: { type: "createDiagram", x, y, nodes: [{label, kind?: "shape"|"text"}], links?: [{from, to, label?}], layout?: "horizontal"|"vertical"|"grid", gap? } — link from/to are zero-based node indices
- connect: { type: "connect", from, to, fromHandle?, toHandle?, label?, arrow? } — handles are "top"|"right"|"bottom"|"left"
- disconnect: { type: "disconnect", ids: string[] } — connector ids
- setViewport: { type: "setViewport", x?, y?, zoom? } — zoom between 0.2 and 2.5
Do not send fields that do not apply to an object's type.`;

const ACTION_SCHEMA = {
  type: "object",
  properties: {
    type: {
      type: "string",
      enum: [...CANVAS_ACTION_TYPES],
      description: "The action to perform.",
    },
    objects: {
      type: "array",
      description: "Object descriptions for a create action.",
      items: { type: "object" },
    },
    id: { type: "string", description: "A single object id for update." },
    ids: {
      type: "array",
      items: { type: "string" },
      description: "Object or connector ids.",
    },
    patch: { type: "object", description: "Fields to change for update." },
    format: { type: "object", description: "Text format fields." },
    dx: { type: "number" },
    dy: { type: "number" },
    mode: {
      type: "string",
      enum: ["front", "back", "start", "center", "end"],
    },
    from: { type: "string" },
    to: { type: "string" },
    fromHandle: { type: "string", enum: ["top", "right", "bottom", "left"] },
    toHandle: { type: "string", enum: ["top", "right", "bottom", "left"] },
    label: { type: "string" },
    arrow: { type: "boolean" },
    axis: { type: "string", enum: ["horizontal", "vertical"] },
    direction: { type: "string", enum: ["horizontal", "vertical"] },
    layout: { type: "string", enum: ["row", "column", "grid", "horizontal", "vertical"] },
    columns: { type: "integer" },
    gap: { type: "number" },
    nodes: { type: "array", items: { type: "object" } },
    links: { type: "array", items: { type: "object" } },
    x: { type: "number" },
    y: { type: "number" },
    zoom: { type: "number" },
  },
  required: ["type"],
} as const;

/** Gemini function declarations. Keep this in sync with the action schema. */
export const FOLIO_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "describe_canvas",
        description:
          "Read the current canvas: object ids, types, positions, sizes, text, selection, connectors, and viewport. Call this before referring to existing objects.",
        parameters: { type: "object", properties: {} },
      },
      {
        name: "apply_canvas_actions",
        description: ACTIONS_DESCRIPTION,
        parameters: {
          type: "object",
          properties: {
            actions: {
              type: "array",
              description: "The actions to apply as one undoable batch.",
              items: ACTION_SCHEMA,
            },
          },
          required: ["actions"],
        },
      },
    ],
  },
] as const;

/** Google Search grounding is opt-in because some API plans do not include it. */
export function getFolioTools(webGrounding: boolean) {
  return webGrounding
    ? [...FOLIO_TOOLS, { googleSearch: {} }]
    : [...FOLIO_TOOLS];
}

/** OpenAI-compatible tool schema (used by Groq). */
export function getOpenAITools() {
  return [
    {
      type: "function" as const,
      function: {
        name: "describe_canvas",
        description:
          "Read the current canvas: object ids, types, positions, sizes, text, selection, connectors, and viewport. Call this before referring to existing objects.",
        parameters: { type: "object", properties: {} },
      },
    },
    {
      type: "function" as const,
      function: {
        name: "apply_canvas_actions",
        description: ACTIONS_DESCRIPTION,
        parameters: {
          type: "object",
          properties: {
            actions: {
              type: "array",
              description: "The actions to apply as one undoable batch.",
              items: ACTION_SCHEMA,
            },
          },
          required: ["actions"],
        },
      },
    },
  ];
}

export const TOOL_NAMES = {
  describe: "describe_canvas",
  apply: "apply_canvas_actions",
} as const;
