import { MarkerType, type Edge, type Node } from "@xyflow/react";
import { getMeasuredSize } from "./measurements";
import { getObjectSize } from "./operations";
import type { CanvasConnector, CanvasObject } from "./types";

export interface FolioNodeData extends Record<string, unknown> {
  object: CanvasObject;
}

export type FolioNode = Node<FolioNodeData, CanvasObject["type"]>;
export type FolioEdge = Edge<Record<string, unknown>, "smoothstep">;

/**
 * The Folio document model is renderer-agnostic. This adapter is the only
 * place that knows how it maps onto React Flow nodes and edges.
 */
export function objectsToNodes(
  objects: CanvasObject[],
  selection: string[],
): FolioNode[] {
  const selected = new Set(selection);
  const ordered = [...objects].sort((a, b) => {
    const depthA = a.parentId ? 1 : 0;
    const depthB = b.parentId ? 1 : 0;
    if (depthA !== depthB) return depthA - depthB;
    return a.zIndex - b.zIndex;
  });

  return ordered.map((object) => {
    const size = getObjectSize(object, getMeasuredSize(object.id));

    return {
      id: object.id,
      type: object.type,
      position: { x: object.x, y: object.y },
      data: { object },
      parentId: object.parentId,
      extent: object.parentId ? "parent" : undefined,
      selected: selected.has(object.id),
      zIndex: object.zIndex,
      // Explicit dimensions let React Flow initialize nodes on the first
      // render, so edges can resolve their handles without waiting for a
      // resize observation.
      width: size.width,
      height: size.height,
      style: { width: size.width, height: size.height },
      className: `folio-node-host folio-node-host--${object.type}`,
    };
  });
}

export function connectorsToEdges(
  connectors: CanvasConnector[],
  selection: string[],
): FolioEdge[] {
  const selected = new Set(selection);

  return connectors.map((connector) => ({
    id: connector.id,
    source: connector.source,
    target: connector.target,
    sourceHandle: connector.sourceHandle ?? undefined,
    targetHandle: connector.targetHandle ?? undefined,
    type: "smoothstep",
    selected: selected.has(connector.id),
    label: connector.label,
    markerEnd: connector.arrow
      ? {
          type: MarkerType.ArrowClosed,
          width: 14,
          height: 14,
          color: "var(--text-tertiary)",
        }
      : undefined,
    style: {
      stroke: "var(--text-tertiary)",
      strokeWidth: 1.4,
    },
    labelStyle: {
      fill: "var(--text-secondary)",
      fontSize: 11,
    },
    labelBgStyle: {
      fill: "var(--surface)",
    },
  }));
}
