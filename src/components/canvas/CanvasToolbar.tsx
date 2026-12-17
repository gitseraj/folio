import {
  Heading1,
  ImagePlus,
  List,
  Square,
  Table2,
  Type,
} from "lucide-react";
import { canvasActions } from "@/features/canvas/actions";
import type { CanvasObjectType } from "@/features/canvas/types";

export type AddObjectType = Exclude<CanvasObjectType, "group">;

interface CanvasToolbarProps {
  onAdd: (type: AddObjectType) => void;
  onAddImage: () => void;
}

const TOOLS: Array<{
  type: AddObjectType;
  label: string;
  icon: typeof Type;
}> = [
  { type: "text", label: "Text", icon: Type },
  { type: "heading", label: "Heading", icon: Heading1 },
  { type: "list", label: "List", icon: List },
  { type: "table", label: "Table", icon: Table2 },
  { type: "shape", label: "Shape", icon: Square },
];

export function CanvasToolbar({ onAdd, onAddImage }: CanvasToolbarProps) {
  return (
    <div
      className="canvas-toolbar"
      role="toolbar"
      aria-label="Add to canvas"
      onPointerDown={() => canvasActions.finishEditing()}
    >
      {TOOLS.map((tool) => {
        const Icon = tool.icon;

        return (
          <button
            key={tool.type}
            type="button"
            className="canvas-toolbar__button"
            title={`Add ${tool.label.toLowerCase()}`}
            aria-label={`Add ${tool.label.toLowerCase()}`}
            onClick={() => onAdd(tool.type)}
          >
            <Icon size={16} strokeWidth={1.75} />
          </button>
        );
      })}

      <span className="canvas-toolbar__divider" aria-hidden="true" />

      <button
        type="button"
        className="canvas-toolbar__button"
        title="Add image"
        aria-label="Add image"
        onClick={onAddImage}
      >
        <ImagePlus size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}
