import type { NodeProps } from "@xyflow/react";
import { Check } from "lucide-react";
import { useRef, type KeyboardEvent } from "react";
import type { FolioNode } from "@/features/canvas/adapter";
import { canvasActions } from "@/features/canvas/actions";
import { OBJECT_MIN_SIZE } from "@/features/canvas/defaults";
import { formatToCss } from "@/features/canvas/textStyle";
import type { ListItem, ListObject } from "@/features/canvas/types";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { cx } from "@/lib/cx";
import { NodeShell } from "./NodeShell";

export function ListNode({ id, data, selected }: NodeProps<FolioNode>) {
  const object = data.object as ListObject;
  const editing = useCanvasUIStore((state) => state.editingId === id);
  const containerRef = useRef<HTMLDivElement>(null);
  const textStyle = formatToCss(object);

  const focusItem = (itemId: string) => {
    requestAnimationFrame(() => {
      const input = containerRef.current?.querySelector<HTMLInputElement>(
        `[data-item-id="${itemId}"]`,
      );
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    });
  };

  const handleItemKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
    item: ListItem,
    index: number,
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      const nextId = canvasActions.addListItem(id, item.id);
      if (nextId) focusItem(nextId);
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      canvasActions.finishEditing();
      return;
    }

    if (event.key === "Backspace" && item.text.length === 0) {
      if (object.items.length <= 1) return;
      event.preventDefault();
      const previous = object.items[index - 1] ?? object.items[index + 1];
      canvasActions.removeListItem(id, item.id);
      if (previous) focusItem(previous.id);
    }
  };

  const marker = (item: ListItem, index: number) => {
    if (object.listStyle === "check") {
      return (
        <button
          type="button"
          className={cx(
            "folio-list__check nodrag",
            item.checked && "is-checked",
          )}
          aria-label={item.checked ? "Mark incomplete" : "Mark complete"}
          aria-pressed={Boolean(item.checked)}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            canvasActions.toggleListItem(id, item.id, !editing);
          }}
        >
          {item.checked ? <Check size={10} strokeWidth={3} /> : null}
        </button>
      );
    }

    return (
      <span className="folio-list__marker" aria-hidden="true">
        {object.listStyle === "number" ? `${index + 1}.` : "•"}
      </span>
    );
  };

  return (
    <NodeShell
      id={id}
      type="list"
      selected={selected}
      minWidth={OBJECT_MIN_SIZE.list.width}
      minHeight={OBJECT_MIN_SIZE.list.height}
    >
      <div
        ref={containerRef}
        className={cx("folio-list", editing && "is-editing")}
        style={textStyle}
        onDoubleClick={(event) => {
          event.stopPropagation();
          canvasActions.beginEditing(id);
        }}
      >
        {object.items.map((item, index) => (
          <div
            key={item.id}
            className={cx(
              "folio-list__item",
              object.listStyle === "check" &&
                item.checked &&
                "is-complete",
            )}
          >
            {marker(item, index)}
            {editing ? (
              <input
                className="folio-list__input nodrag"
                data-item-id={item.id}
                autoFocus={index === 0}
                value={item.text}
                onChange={(event) =>
                  canvasActions.updateListItem(id, item.id, event.target.value)
                }
                onKeyDown={(event) =>
                  handleItemKeyDown(event, item, index)
                }
                onPointerDown={(event) => event.stopPropagation()}
                spellCheck
              />
            ) : (
              <span className="folio-list__text">
                {item.text || (
                  <span className="folio-placeholder">List item</span>
                )}
              </span>
            )}
          </div>
        ))}

        {editing ? (
          <button
            type="button"
            className="folio-list__add nodrag"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => {
              const nextId = canvasActions.addListItem(id);
              if (nextId) focusItem(nextId);
            }}
          >
            Add item
          </button>
        ) : null}
      </div>
    </NodeShell>
  );
}
