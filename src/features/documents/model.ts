import { createId } from "@/lib/id";
import { DEFAULT_VIEWPORT } from "@/features/canvas/defaults";
import { normalizeViewport } from "@/features/canvas/operations";
import type {
  CanvasConnector,
  CanvasObject,
  Viewport,
} from "@/features/canvas/types";
import type { FolioDocument } from "./types";

export const DEFAULT_DOCUMENT_TITLE = "Untitled";
export const MAX_TITLE_LENGTH = 120;

/**
 * Titles are single-line, trimmed, and never empty. This keeps the document
 * switcher and future exports predictable.
 */
export function normalizeTitle(input: string): string {
  const collapsed = input.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) return DEFAULT_DOCUMENT_TITLE;
  return collapsed.slice(0, MAX_TITLE_LENGTH);
}

export function createDocument(title?: string): FolioDocument {
  const now = Date.now();

  return {
    id: createId(),
    title: normalizeTitle(title ?? DEFAULT_DOCUMENT_TITLE),
    createdAt: now,
    updatedAt: now,
    objects: [],
    connectors: [],
    viewport: { ...DEFAULT_VIEWPORT },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isObjectLike(value: unknown): value is CanvasObject {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    typeof value.type === "string" &&
    typeof value.x === "number" &&
    typeof value.y === "number" &&
    typeof value.zIndex === "number"
  );
}

function isConnectorLike(value: unknown): value is CanvasConnector {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    typeof value.source === "string" &&
    typeof value.target === "string"
  );
}

/**
 * Phase 1 documents only contained metadata. Normalizing on read keeps those
 * documents usable and makes future schema additions forgiving.
 */
export function normalizeDocument(value: unknown): FolioDocument {
  const raw = isRecord(value) ? value : {};
  const now = Date.now();
  const createdAt =
    typeof raw.createdAt === "number" ? raw.createdAt : now;
  const updatedAt =
    typeof raw.updatedAt === "number" ? raw.updatedAt : createdAt;
  const objects = Array.isArray(raw.objects)
    ? raw.objects.filter(isObjectLike)
    : [];
  const connectors = Array.isArray(raw.connectors)
    ? raw.connectors.filter(isConnectorLike)
    : [];

  return {
    id: typeof raw.id === "string" ? raw.id : createId(),
    title: normalizeTitle(
      typeof raw.title === "string" ? raw.title : DEFAULT_DOCUMENT_TITLE,
    ),
    createdAt,
    updatedAt,
    objects,
    connectors,
    viewport: normalizeViewport(
      isRecord(raw.viewport)
        ? (raw.viewport as Partial<Viewport>)
        : undefined,
    ),
  };
}

export function normalizeDocuments(
  value: unknown,
): Record<string, FolioDocument> {
  if (!isRecord(value)) return {};

  const result: Record<string, FolioDocument> = {};

  for (const [key, document] of Object.entries(value)) {
    const normalized = normalizeDocument(document);
    result[key] = normalized;
  }

  return result;
}
