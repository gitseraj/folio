import { Upload } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { canvasActions } from "@/features/canvas/actions";
import { isSafeImageUrl } from "@/lib/url";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { useDocumentStore } from "@/features/documents/documentStore";
import type { ImageObject } from "@/features/canvas/types";
import "./ImageDialog.css";

interface ImageDialogProps {
  position: { x: number; y: number };
}

interface SelectedFile {
  name: string;
  data: string;
}

export function ImageDialog({ position }: ImageDialogProps) {
  const targetId = useCanvasUIStore((state) => state.imageDialogTargetId);
  const closeImageDialog = useCanvasUIStore(
    (state) => state.closeImageDialog,
  );
  const document = useDocumentStore(
    (state) => state.documents[state.activeDocumentId],
  );

  const target = targetId
    ? document.objects.find(
        (object): object is ImageObject =>
          object.id === targetId && object.type === "image",
      )
    : undefined;

  const [url, setUrl] = useState(target?.sourceUrl ?? "");
  const [alt, setAlt] = useState(target?.alt ?? "");
  const [file, setFile] = useState<SelectedFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) {
      setFile(null);
      return;
    }

    if (selected.size > 3_000_000) {
      setError("Choose an image under 3 MB so it fits in local storage.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setFile({
        name: selected.name,
        data: typeof reader.result === "string" ? reader.result : "",
      });
      setError(null);
    };
    reader.onerror = () => {
      setError("That file could not be read.");
    };
    reader.readAsDataURL(selected);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedUrl = url.trim();
    const src = file?.data || trimmedUrl;

    if (!src) {
      setError("Paste an image URL or choose a file.");
      return;
    }

    if (!isSafeImageUrl(src)) {
      setError("Use an http(s), data:image, or blob: URL.");
      return;
    }

    const image = {
      src,
      alt: alt.trim() || "Inserted image",
      sourceUrl: file ? undefined : trimmedUrl,
    };

    if (target) {
      canvasActions.replaceImage(target.id, image);
    } else {
      canvasActions.addImage(position, image);
    }

    closeImageDialog();
  };

  return (
    <Modal
      title={target ? "Replace image" : "Add image"}
      onClose={closeImageDialog}
    >
      <form className="image-dialog" onSubmit={handleSubmit}>
        <label className="image-dialog__field">
          <span className="image-dialog__label">Image URL</span>
          <input
            className="image-dialog__input"
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              setError(null);
            }}
            autoFocus
          />
        </label>

        <div className="image-dialog__or" aria-hidden="true">
          <span>or</span>
        </div>

        <div className="image-dialog__upload-row">
          <label className="image-dialog__upload">
            <Upload size={14} strokeWidth={1.9} />
            Choose image
            <input
              className="image-dialog__file"
              type="file"
              accept="image/*"
              onChange={handleFile}
            />
          </label>

          {file ? (
            <button
              type="button"
              className="image-dialog__remove"
              onClick={() => setFile(null)}
            >
              Remove {file.name}
            </button>
          ) : (
            <span className="image-dialog__hint">PNG, JPG, GIF, or WebP</span>
          )}
        </div>

        <label className="image-dialog__field">
          <span className="image-dialog__label">Alt text</span>
          <input
            className="image-dialog__input"
            type="text"
            placeholder="Describe the image"
            value={alt}
            onChange={(event) => setAlt(event.target.value)}
          />
        </label>

        {error ? (
          <p className="image-dialog__error" role="alert">
            {error}
          </p>
        ) : null}

        <footer className="image-dialog__footer">
          <button
            type="button"
            className="image-dialog__button"
            onClick={closeImageDialog}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="image-dialog__button image-dialog__button--primary"
          >
            {target ? "Replace" : "Insert"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
