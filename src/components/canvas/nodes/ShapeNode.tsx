import type { NodeProps } from "@xyflow/react";
import { useEffect, useRef } from "react";
import type { FolioNode } from "@/features/canvas/adapter";
import { canvasActions } from "@/features/canvas/actions";
import { OBJECT_MIN_SIZE } from "@/features/canvas/defaults";
import { formatToCss } from "@/features/canvas/textStyle";
import type { ShapeObject } from "@/features/canvas/types";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { NodeShell } from "./NodeShell";

function ShapeGraphic({ object }: { object: ShapeObject }) {
  const fill = object.fill ?? "transparent";
  const common = {
    fill,
    stroke: object.stroke,
    strokeWidth: 1.4,
    vectorEffect: "non-scaling-stroke" as const,
  };

  return (
    <svg
      className="folio-shape__graphic"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {object.shape === "ellipse" ? (
        <ellipse cx="50" cy="50" rx="49" ry="49" {...common} />
      ) : object.shape === "diamond" ? (
        <polygon points="50,1 99,50 50,99 1,50" {...common} />
      ) : (
        <rect x="1" y="1" width="98" height="98" rx="4" {...common} />
      )}
    </svg>
  );
}

export function ShapeNode({ id, data, selected }: NodeProps<FolioNode>) {
  const object = data.object as ShapeObject;
  const editing = useCanvasUIStore((state) => state.editingId === id);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, [editing]);

  return (
    <NodeShell
      id={id}
      type="shape"
      selected={selected}
      minWidth={OBJECT_MIN_SIZE.shape.width}
      minHeight={OBJECT_MIN_SIZE.shape.height}
    >
      <div
        className="folio-shape"
        onDoubleClick={(event) => {
          event.stopPropagation();
          canvasActions.beginEditing(id);
        }}
      >
        <ShapeGraphic object={object} />

        {editing ? (
          <input
            ref={inputRef}
            className="folio-shape__input nodrag"
            style={formatToCss(object, { textAlign: "center" })}
            value={object.label}
            placeholder="Label"
            onChange={(event) =>
              canvasActions.updateShapeLabel(id, event.target.value)
            }
            onBlur={() => canvasActions.finishEditing()}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                canvasActions.finishEditing();
              }
            }}
            onPointerDown={(event) => event.stopPropagation()}
          />
        ) : (
          <span
            className="folio-shape__label"
            style={formatToCss(object, { textAlign: "center" })}
          >
            {object.label || (
              <span className="folio-placeholder">Label</span>
            )}
          </span>
        )}
      </div>
    </NodeShell>
  );
}
