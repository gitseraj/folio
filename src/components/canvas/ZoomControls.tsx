import { useReactFlow, useViewport } from "@xyflow/react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { canvasActions } from "@/features/canvas/actions";

export function ZoomControls() {
  const { zoomIn, zoomOut, fitView, zoomTo } = useReactFlow();
  const { zoom } = useViewport();

  return (
    <div
      className="zoom-controls"
      role="group"
      aria-label="Zoom"
      onPointerDown={() => canvasActions.finishEditing()}
    >
      <button
        type="button"
        className="zoom-controls__button"
        aria-label="Zoom out"
        title="Zoom out"
        onClick={() => zoomOut({ duration: 160 })}
      >
        <Minus size={15} strokeWidth={1.9} />
      </button>

      <button
        type="button"
        className="zoom-controls__value"
        aria-label="Reset zoom to 100%"
        title="Reset zoom to 100%"
        onClick={() => zoomTo(1, { duration: 180 })}
      >
        {Math.round(zoom * 100)}%
      </button>

      <button
        type="button"
        className="zoom-controls__button"
        aria-label="Zoom in"
        title="Zoom in"
        onClick={() => zoomIn({ duration: 160 })}
      >
        <Plus size={15} strokeWidth={1.9} />
      </button>

      <span className="zoom-controls__divider" aria-hidden="true" />

      <button
        type="button"
        className="zoom-controls__button"
        aria-label="Fit canvas"
        title="Fit canvas"
        onClick={() => fitView({ padding: 0.2, duration: 240 })}
      >
        <Maximize2 size={15} strokeWidth={1.9} />
      </button>
    </div>
  );
}
