import type { NodeProps } from "@xyflow/react";
import { useEffect, useRef } from "react";
import type { FolioNode } from "@/features/canvas/adapter";
import { canvasActions } from "@/features/canvas/actions";
import { OBJECT_MIN_SIZE } from "@/features/canvas/defaults";
import { formatToCss } from "@/features/canvas/textStyle";
import type { TextObject } from "@/features/canvas/types";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { NodeShell } from "./NodeShell";

export function TextNode({ id, data, selected }: NodeProps<FolioNode>) {
  const object = data.object as TextObject;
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
      type="text"
      selected={selected}
      minWidth={OBJECT_MIN_SIZE.text.width}
      minHeight={OBJECT_MIN_SIZE.text.height}
    >
      {editing ? (
        <textarea
          ref={inputRef}
          className="folio-text__input nodrag nowheel"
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
          className="folio-text__content"
          style={formatToCss(object)}
          onDoubleClick={(event) => {
            event.stopPropagation();
            canvasActions.beginEditing(id);
          }}
        >
          {object.text || (
            <span className="folio-placeholder">Double-click to write</span>
          )}
        </div>
      )}
    </NodeShell>
  );
}
