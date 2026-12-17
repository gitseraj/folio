import type { NodeProps } from "@xyflow/react";
import { useEffect, useRef } from "react";
import type { FolioNode } from "@/features/canvas/adapter";
import { canvasActions } from "@/features/canvas/actions";
import type { GroupObject } from "@/features/canvas/types";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { NodeShell } from "./NodeShell";

export function GroupNode({ id, data, selected }: NodeProps<FolioNode>) {
  const object = data.object as GroupObject;
  const editing = useCanvasUIStore((state) => state.editingId === id);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [editing]);

  return (
    <NodeShell
      id={id}
      type="group"
      selected={selected}
      minWidth={80}
      minHeight={60}
    >
      <div
        className="folio-group"
        onDoubleClick={(event) => {
          event.stopPropagation();
          canvasActions.beginEditing(id);
        }}
      >
        {editing ? (
          <input
            ref={inputRef}
            className="folio-group__input nodrag"
            value={object.label ?? ""}
            placeholder="Group"
            onChange={(event) =>
              canvasActions.updateGroupLabel(id, event.target.value)
            }
            onBlur={() => canvasActions.finishEditing()}
            onKeyDown={(event) => {
              if (event.key === "Escape" || event.key === "Enter") {
                event.preventDefault();
                canvasActions.finishEditing();
              }
            }}
            onPointerDown={(event) => event.stopPropagation()}
          />
        ) : (
          <span className="folio-group__label">
            {object.label || "Group"}
          </span>
        )}
      </div>
    </NodeShell>
  );
}
