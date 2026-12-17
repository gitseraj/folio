import type { NodeProps } from "@xyflow/react";
import { ImagePlus } from "lucide-react";
import type { FolioNode } from "@/features/canvas/adapter";
import { OBJECT_MIN_SIZE } from "@/features/canvas/defaults";
import type { ImageObject } from "@/features/canvas/types";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { cx } from "@/lib/cx";
import { NodeShell } from "./NodeShell";

export function ImageNode({ id, data, selected }: NodeProps<FolioNode>) {
  const object = data.object as ImageObject;
  const openImageDialog = useCanvasUIStore((state) => state.openImageDialog);

  return (
    <NodeShell
      id={id}
      type="image"
      selected={selected}
      minWidth={OBJECT_MIN_SIZE.image.width}
      minHeight={OBJECT_MIN_SIZE.image.height}
    >
      <div
        className={cx("folio-image", !object.src && "is-empty")}
        onDoubleClick={(event) => {
          event.stopPropagation();
          openImageDialog(id);
        }}
      >
        {object.src ? (
          <img
            src={object.src}
            alt={object.alt}
            draggable={false}
            style={{ objectFit: object.fit }}
          />
        ) : (
          <div className="folio-image__placeholder">
            <ImagePlus size={20} strokeWidth={1.5} />
            <span>Double-click to add an image</span>
          </div>
        )}
      </div>
    </NodeShell>
  );
}
