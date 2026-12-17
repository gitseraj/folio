import type { NodeProps } from "@xyflow/react";
import { Plus } from "lucide-react";
import type { FolioNode } from "@/features/canvas/adapter";
import { canvasActions } from "@/features/canvas/actions";
import { OBJECT_MIN_SIZE } from "@/features/canvas/defaults";
import { formatToCss } from "@/features/canvas/textStyle";
import type { TableObject } from "@/features/canvas/types";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { cx } from "@/lib/cx";
import { NodeShell } from "./NodeShell";

export function TableNode({ id, data, selected }: NodeProps<FolioNode>) {
  const object = data.object as TableObject;
  const editing = useCanvasUIStore((state) => state.editingId === id);
  const textStyle = formatToCss(object);

  return (
    <NodeShell
      id={id}
      type="table"
      selected={selected}
      minWidth={OBJECT_MIN_SIZE.table.width}
      minHeight={OBJECT_MIN_SIZE.table.height}
    >
      <div
        className={cx("folio-table-wrap", editing && "is-editing")}
        onDoubleClick={(event) => {
          event.stopPropagation();
          canvasActions.beginEditing(id);
        }}
      >
        <table className="folio-table" style={textStyle}>
          <tbody>
            {object.rows.map((cells, rowIndex) => (
              <tr key={rowIndex}>
                {cells.map((cell, columnIndex) => {
                  const isHeader =
                    (object.headerRow && rowIndex === 0) ||
                    (object.headerColumn && columnIndex === 0);
                  const Cell = isHeader ? "th" : "td";

                  return (
                    <Cell
                      key={columnIndex}
                      className={cx(
                        isHeader && "is-header",
                        object.headerColumn &&
                          columnIndex === 0 &&
                          "is-header-column",
                      )}
                    >
                      {editing ? (
                        <input
                          className="folio-table__input nodrag"
                          autoFocus={rowIndex === 0 && columnIndex === 0}
                          value={cell}
                          onChange={(event) =>
                            canvasActions.updateTableCell(
                              id,
                              rowIndex,
                              columnIndex,
                              event.target.value,
                            )
                          }
                          onPointerDown={(event) => event.stopPropagation()}
                          onKeyDown={(event) => {
                            if (event.key === "Escape") {
                              event.preventDefault();
                              canvasActions.finishEditing();
                            }
                          }}
                          spellCheck
                        />
                      ) : cell ? (
                        cell
                      ) : (
                        <span className="folio-placeholder"> </span>
                      )}
                    </Cell>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        {editing ? (
          <div className="folio-table__actions nodrag">
            <button
              type="button"
              className="folio-table__action"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => canvasActions.addTableRow(id)}
            >
              <Plus size={11} strokeWidth={2} />
              Row
            </button>
            <button
              type="button"
              className="folio-table__action"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => canvasActions.addTableColumn(id)}
            >
              <Plus size={11} strokeWidth={2} />
              Column
            </button>
          </div>
        ) : null}
      </div>
    </NodeShell>
  );
}
