import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BringToFront,
  Copy,
  Group,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  SendToBack,
  Trash2,
  Underline,
  Ungroup,
} from "lucide-react";
import { useMemo } from "react";
import { useDocumentStore } from "@/features/documents/documentStore";
import { canvasActions, getSelectedConnectors, getSelectedObjects, getTextualSelection } from "@/features/canvas/actions";
import {
  FONT_SIZE_OPTIONS,
  SHAPE_FILLS,
  TEXT_COLORS,
} from "@/features/canvas/defaults";
import { getCommonTextFormat } from "@/features/canvas/operations";
import type {
  HeadingObject,
  ImageObject,
  ListObject,
  ShapeObject,
  TextAlign,
} from "@/features/canvas/types";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { cx } from "@/lib/cx";

export function SelectionToolbar() {
  const document = useDocumentStore(
    (state) => state.documents[state.activeDocumentId],
  );
  const selection = useCanvasUIStore((state) => state.selection);

  const selectedObjects = useMemo(
    () => getSelectedObjects(document, selection),
    [document, selection],
  );
  const selectedConnectors = useMemo(
    () => getSelectedConnectors(document, selection),
    [document, selection],
  );
  const textual = useMemo(
    () => getTextualSelection(selectedObjects),
    [selectedObjects],
  );

  if (selectedObjects.length === 0 && selectedConnectors.length === 0) {
    return null;
  }

  const common = getCommonTextFormat(textual);
  const headings = selectedObjects.filter(
    (object): object is HeadingObject => object.type === "heading",
  );
  const lists = selectedObjects.filter(
    (object): object is ListObject => object.type === "list",
  );
  const shapes = selectedObjects.filter(
    (object): object is ShapeObject => object.type === "shape",
  );
  const images = selectedObjects.filter(
    (object): object is ImageObject => object.type === "image",
  );

  const allHeadings =
    selectedObjects.length > 0 && headings.length === selectedObjects.length;
  const allLists =
    selectedObjects.length > 0 && lists.length === selectedObjects.length;
  const allShapes =
    selectedObjects.length > 0 && shapes.length === selectedObjects.length;
  const allImages =
    selectedObjects.length > 0 && images.length === selectedObjects.length;

  const headingLevel =
    allHeadings && headings.every((heading) => heading.level === headings[0].level)
      ? headings[0].level
      : "";
  const listStyle =
    allLists && lists.every((list) => list.listStyle === lists[0].listStyle)
      ? lists[0].listStyle
      : "";
  const shapeKind =
    allShapes && shapes.every((shape) => shape.shape === shapes[0].shape)
      ? shapes[0].shape
      : "";
  const imageFit =
    allImages && images.every((image) => image.fit === images[0].fit)
      ? images[0].fit
      : "";

  const align = (value: TextAlign) =>
    canvasActions.applyFormat({ align: value });

  return (
    <div
      className="selection-toolbar"
      role="toolbar"
      aria-label="Selection actions"
      onPointerDown={() => canvasActions.finishEditing()}
    >
      {textual.length > 0 ? (
        <>
          <button
            type="button"
            className="selection-toolbar__button"
            aria-label="Bold"
            title="Bold"
            aria-pressed={Boolean(common.bold)}
            onClick={() =>
              canvasActions.applyFormat({ bold: !common.bold })
            }
          >
            <Bold size={15} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="selection-toolbar__button"
            aria-label="Italic"
            title="Italic"
            aria-pressed={Boolean(common.italic)}
            onClick={() =>
              canvasActions.applyFormat({ italic: !common.italic })
            }
          >
            <Italic size={15} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="selection-toolbar__button"
            aria-label="Underline"
            title="Underline"
            aria-pressed={Boolean(common.underline)}
            onClick={() =>
              canvasActions.applyFormat({ underline: !common.underline })
            }
          >
            <Underline size={15} strokeWidth={2} />
          </button>

          <select
            className="selection-toolbar__select"
            aria-label="Font size"
            title="Font size"
            value={common.fontSize ?? ""}
            onChange={(event) =>
              canvasActions.applyFormat({
                fontSize: event.target.value
                  ? Number(event.target.value)
                  : undefined,
              })
            }
          >
            <option value="">Size</option>
            {FONT_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>

          <select
            className="selection-toolbar__select selection-toolbar__select--color"
            aria-label="Text color"
            title="Text color"
            value={common.color ?? ""}
            onChange={(event) =>
              canvasActions.applyFormat({
                color: event.target.value || undefined,
              })
            }
          >
            {TEXT_COLORS.map((color) => (
              <option key={color.label} value={color.value ?? ""}>
                {color.label}
              </option>
            ))}
          </select>

          <span className="selection-toolbar__divider" aria-hidden="true" />

          <button
            type="button"
            className={cx(
              "selection-toolbar__button",
              common.align === "left" && "is-active",
            )}
            aria-label="Align left"
            title="Align left"
            aria-pressed={common.align === "left"}
            onClick={() => align("left")}
          >
            <AlignLeft size={15} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            className={cx(
              "selection-toolbar__button",
              common.align === "center" && "is-active",
            )}
            aria-label="Align center"
            title="Align center"
            aria-pressed={common.align === "center"}
            onClick={() => align("center")}
          >
            <AlignCenter size={15} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            className={cx(
              "selection-toolbar__button",
              common.align === "right" && "is-active",
            )}
            aria-label="Align right"
            title="Align right"
            aria-pressed={common.align === "right"}
            onClick={() => align("right")}
          >
            <AlignRight size={15} strokeWidth={1.9} />
          </button>
        </>
      ) : null}

      {allHeadings ? (
        <>
          <span className="selection-toolbar__divider" aria-hidden="true" />
          <select
            className="selection-toolbar__select"
            aria-label="Heading level"
            title="Heading level"
            value={headingLevel}
            onChange={(event) => {
              const level = Number(event.target.value) as 1 | 2 | 3;
              if (!level) return;
              canvasActions.applyToSelected((object) =>
                object.type === "heading"
                  ? { ...object, level, updatedAt: Date.now() }
                  : object,
              );
            }}
          >
            <option value="">Heading</option>
            <option value="1">H1</option>
            <option value="2">H2</option>
            <option value="3">H3</option>
          </select>
        </>
      ) : null}

      {allLists ? (
        <>
          <span className="selection-toolbar__divider" aria-hidden="true" />
          {(
            [
              { value: "bullet", label: "Bulleted list", icon: List },
              { value: "number", label: "Numbered list", icon: ListOrdered },
              { value: "check", label: "Checklist", icon: ListChecks },
            ] as const
          ).map((option) => {
            const Icon = option.icon;

            return (
              <button
                key={option.value}
                type="button"
                className={cx(
                  "selection-toolbar__button",
                  listStyle === option.value && "is-active",
                )}
                aria-label={option.label}
                title={option.label}
                aria-pressed={listStyle === option.value}
                onClick={() =>
                  canvasActions.applyToSelected((object) =>
                    object.type === "list"
                      ? {
                          ...object,
                          listStyle: option.value,
                          updatedAt: Date.now(),
                        }
                      : object,
                  )
                }
              >
                <Icon size={15} strokeWidth={1.9} />
              </button>
            );
          })}
        </>
      ) : null}

      {allShapes ? (
        <>
          <span className="selection-toolbar__divider" aria-hidden="true" />
          <select
            className="selection-toolbar__select"
            aria-label="Shape"
            title="Shape"
            value={shapeKind}
            onChange={(event) => {
              const shape = event.target.value;
              if (!shape) return;
              canvasActions.applyToSelected((object) =>
                object.type === "shape"
                  ? {
                      ...object,
                      shape: shape as ShapeObject["shape"],
                      updatedAt: Date.now(),
                    }
                  : object,
              );
            }}
          >
            <option value="">Shape</option>
            <option value="rectangle">Rectangle</option>
            <option value="ellipse">Ellipse</option>
            <option value="diamond">Diamond</option>
          </select>

          <select
            className="selection-toolbar__select"
            aria-label="Shape fill"
            title="Shape fill"
            value={
              shapes.every((shape) => shape.fill === shapes[0].fill)
                ? shapes[0].fill ?? "none"
                : ""
            }
            onChange={(event) => {
              const value = event.target.value;
              const fill = value === "none" ? null : value || null;
              canvasActions.applyToSelected((object) =>
                object.type === "shape"
                  ? { ...object, fill, updatedAt: Date.now() }
                  : object,
              );
            }}
          >
            <option value="">Fill</option>
            {SHAPE_FILLS.map((fill) => (
              <option key={fill.label} value={fill.value ?? "none"}>
                {fill.label}
              </option>
            ))}
          </select>
        </>
      ) : null}

      {allImages ? (
        <>
          <span className="selection-toolbar__divider" aria-hidden="true" />
          <select
            className="selection-toolbar__select"
            aria-label="Image fit"
            title="Image fit"
            value={imageFit}
            onChange={(event) => {
              const fit = event.target.value as ImageObject["fit"];
              if (!fit) return;
              canvasActions.applyToSelected((object) =>
                object.type === "image"
                  ? { ...object, fit, updatedAt: Date.now() }
                  : object,
              );
            }}
          >
            <option value="">Fit</option>
            <option value="contain">Contain</option>
            <option value="cover">Cover</option>
          </select>
        </>
      ) : null}

      {selectedObjects.length > 0 ? (
        <>
          <span className="selection-toolbar__divider" aria-hidden="true" />

          <button
            type="button"
            className="selection-toolbar__button"
            aria-label="Duplicate"
            title="Duplicate"
            onClick={() => canvasActions.duplicateSelection()}
          >
            <Copy size={15} strokeWidth={1.9} />
          </button>

          <button
            type="button"
            className="selection-toolbar__button"
            aria-label="Group"
            title="Group"
            disabled={selectedObjects.length < 2}
            onClick={() => canvasActions.groupSelection()}
          >
            <Group size={15} strokeWidth={1.9} />
          </button>

          <button
            type="button"
            className="selection-toolbar__button"
            aria-label="Ungroup"
            title="Ungroup"
            disabled={!selectedObjects.some((object) => object.type === "group")}
            onClick={() => canvasActions.ungroupSelection()}
          >
            <Ungroup size={15} strokeWidth={1.9} />
          </button>

          <button
            type="button"
            className="selection-toolbar__button"
            aria-label="Bring to front"
            title="Bring to front"
            onClick={() => canvasActions.reorderSelection("front")}
          >
            <BringToFront size={15} strokeWidth={1.9} />
          </button>

          <button
            type="button"
            className="selection-toolbar__button"
            aria-label="Send to back"
            title="Send to back"
            onClick={() => canvasActions.reorderSelection("back")}
          >
            <SendToBack size={15} strokeWidth={1.9} />
          </button>
        </>
      ) : null}

      <span className="selection-toolbar__divider" aria-hidden="true" />

      <button
        type="button"
        className="selection-toolbar__button selection-toolbar__button--danger"
        aria-label="Delete selection"
        title="Delete"
        onClick={() => canvasActions.deleteSelection()}
      >
        <Trash2 size={15} strokeWidth={1.9} />
      </button>
    </div>
  );
}
