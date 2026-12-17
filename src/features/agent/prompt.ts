import type { CanvasDescription } from "@/features/canvas/api";

export const SYSTEM_PROMPT = `You are Folio, an editor for an infinite canvas.
The user sends a short instruction. You may inspect the canvas and change it only through the provided tools.
The canvas snapshot attached to the instruction is current, so you usually do not need to call describe_canvas first.
Place new objects in empty space, away from existing objects, using canvas pixel coordinates (origin at top-left, x right, y down).
Group related changes into a single apply_canvas_actions batch. Prefer arrange, align, or distribute over many separate move actions. Build flowcharts and graphs with createDiagram. For current facts or image URLs, use web grounding and add image objects with a sourceUrl. Never claim a change happened unless the tool result says ok:true.
If a batch is rejected, read the errors, correct the actions, and retry at most twice.
Finish with one or two short sentences describing what you did. Do not describe the tool calls themselves.`;

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** A compact, deterministic read model for the model's context. */
export function buildCanvasContext(snapshot: CanvasDescription): string {
  const objects = snapshot.objects.slice(0, 80).map((object) => ({
    id: object.id,
    type: object.type,
    x: object.x,
    y: object.y,
    width: object.width,
    height: object.height,
    ...(object.parentId ? { parentId: object.parentId } : {}),
    ...(object.text !== undefined ? { text: clip(object.text, 160) } : {}),
    ...(object.label !== undefined ? { label: clip(object.label, 160) } : {}),
    ...(object.level !== undefined ? { level: object.level } : {}),
    ...(object.listStyle !== undefined ? { listStyle: object.listStyle } : {}),
    ...(object.shape !== undefined ? { shape: object.shape } : {}),
    ...(object.src !== undefined ? { src: clip(object.src, 120) } : {}),
  }));

  return JSON.stringify(
    {
      documentId: snapshot.documentId,
      title: snapshot.title,
      viewport: snapshot.viewport,
      selection: snapshot.selection,
      totalObjects: snapshot.objects.length,
      objects,
      connectors: snapshot.connectors.slice(0, 100),
    },
    null,
    2,
  );
}

export function buildUserPrompt(
  instruction: string,
  snapshot: CanvasDescription,
): string {
  return `Instruction: ${clip(instruction.trim(), 4000)}\n\n<canvas>\n${buildCanvasContext(snapshot)}\n</canvas>`;
}
