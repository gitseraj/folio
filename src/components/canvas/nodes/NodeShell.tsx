import { Handle, NodeResizer, Position } from "@xyflow/react";
import type { ReactNode } from "react";
import { useDocumentStore } from "@/features/documents/documentStore";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import type { CanvasObject } from "@/features/canvas/types";
import { cx } from "@/lib/cx";
import "./nodes.css";

const HANDLES = [
  { id: "top", position: Position.Top },
  { id: "right", position: Position.Right },
  { id: "bottom", position: Position.Bottom },
  { id: "left", position: Position.Left },
] as const;

interface NodeShellProps {
  id: string;
  type: CanvasObject["type"];
  selected: boolean;
  minWidth: number;
  minHeight: number;
  className?: string;
  children: ReactNode;
}

export function NodeShell({
  id,
  type,
  selected,
  minWidth,
  minHeight,
  className,
  children,
}: NodeShellProps) {
  const documentId = useDocumentStore((state) => state.activeDocumentId);
  const beginHistory = useDocumentStore((state) => state.beginHistory);
  const commitHistory = useDocumentStore((state) => state.commitHistory);
  const editing = useCanvasUIStore((state) => state.editingId === id);

  return (
    <div
      className={cx(
        "folio-node",
        `folio-node--${type}`,
        selected && "is-selected",
        editing && "is-editing",
        className,
      )}
      data-node-id={id}
    >
      <NodeResizer
        isVisible={selected && !editing}
        minWidth={minWidth}
        minHeight={minHeight}
        lineClassName="folio-resize-line"
        handleClassName="folio-resize-handle"
        onResizeStart={() => beginHistory(documentId)}
        onResizeEnd={() => commitHistory(documentId)}
      />

      <div className="folio-node__body">{children}</div>

      {HANDLES.map((handle) => (
        <Handle
          key={handle.id}
          id={handle.id}
          type="source"
          position={handle.position}
          className="folio-handle"
          isConnectable={!editing}
        />
      ))}
    </div>
  );
}
