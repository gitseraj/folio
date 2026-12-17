import type { NodeProps } from "@xyflow/react";
import { useEffect, useRef } from "react";
import type { FolioNode } from "@/features/canvas/adapter";
import { canvasActions } from "@/features/canvas/actions";
import { OBJECT_MIN_SIZE } from "@/features/canvas/defaults";
import { formatToCss } from "@/features/canvas/textStyle";
import type { HeadingObject } from "@/features/canvas/types";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { NodeShell } from "./NodeShell";

export function HeadingNode({ id, data, selected }: NodeProps<FolioNode>) {
  const object = data.object as HeadingObject;
  const editing = useCanvasUIStore((state) => state.editingId === id);
  const inputRef = useRef<HTMLTextAreaElement>(null);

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
      type="heading"
      selected={selected}
      minWidth={OBJECT_MIN_SIZE.heading.width}
      minHeight={OBJECT_MIN_SIZE.heading.height}
    >
      {editing ? (
        <textarea
          ref={inputRef}
          className="folio-heading__input nodrag nowheel"
          style={formatToCss(object)}
          value={object.text}
          rows={Math.max(1, object.text.split("\n").length)}
          onChange={(event) =>
            canvasActions.updateText(id, event.target.value)
          }
          onBlur={() => canvasActions.finishEditing()}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              canvasActions.finishEditing();
            }
          }}
          spellCheck
        />
      ) : (
        <div
          className="folio-heading"
          style={formatToCss(object)}
          onDoubleClick={(event) => {
            event.stopPropagation();
            canvasActions.beginEditing(id);
          }}
        >
          {object.text || (
            <span className="folio-placeholder">Double-click to add a title</span>
          )}
        </div>
      )}
    </NodeShell>
  );
}
