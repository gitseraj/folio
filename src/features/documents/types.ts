import type {
  CanvasConnector,
  CanvasObject,
  Viewport,
} from "@/features/canvas/types";

/**
 * The persisted document model. Canvas content is deliberately plain data so
 * the renderer can be replaced without touching storage or document logic.
 */
export interface FolioDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  objects: CanvasObject[];
  connectors: CanvasConnector[];
  viewport: Viewport;
}
