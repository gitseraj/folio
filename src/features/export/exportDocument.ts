import { getObjectSize } from "@/features/canvas/operations";
import type { CanvasObject } from "@/features/canvas/types";
import type { FolioDocument } from "@/features/documents/types";

export type ExportFormat = "json" | "markdown" | "svg";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "folio-document"
  );
}

function textLines(object: CanvasObject): string[] {
  switch (object.type) {
    case "text":
    case "heading":
    case "shape":
      return (object.type === "shape" ? object.label : object.text).split("\n");
    case "list":
      return object.items.map((item) => `${item.text}`);
    case "table":
      return object.rows.map((row) => row.join(" | "));
    case "image":
      return [object.alt];
    case "group":
      return object.label ? [object.label] : [];
  }
}

export function documentToMarkdown(document: FolioDocument): string {
  const lines = [`# ${document.title}`, ""];

  for (const object of document.objects) {
    const content = textLines(object).filter(Boolean);
    if (content.length === 0) continue;

    if (object.type === "heading") {
      lines.push(`${"#".repeat(Math.min(object.level + 1, 6))} ${content[0]}`);
    } else if (object.type === "list") {
      for (const item of content) lines.push(`- ${item}`);
    } else if (object.type === "table") {
      lines.push(content.join("\n"));
    } else {
      lines.push(content.join("\n"));
    }
    lines.push("");
  }

  return `${lines.join("\n").trim()}\n`;
}

export function documentToSvg(document: FolioDocument): string {
  const padding = 40;
  const boxes = document.objects.map((object) => {
    const size = getObjectSize(object);
    return { object, x: object.x, y: object.y, ...size };
  });

  const minX = boxes.length ? Math.min(...boxes.map((box) => box.x)) - padding : 0;
  const minY = boxes.length ? Math.min(...boxes.map((box) => box.y)) - padding : 0;
  const maxX = boxes.length
    ? Math.max(...boxes.map((box) => box.x + box.width)) + padding
    : 800;
  const maxY = boxes.length
    ? Math.max(...boxes.map((box) => box.y + box.height)) + padding
    : 600;

  const byId = new Map(boxes.map((box) => [box.object.id, box]));

  const edges = document.connectors
    .map((connector) => {
      const source = byId.get(connector.source);
      const target = byId.get(connector.target);
      if (!source || !target) return "";

      const x1 = source.x + source.width / 2;
      const y1 = source.y + source.height / 2;
      const x2 = target.x + target.width / 2;
      const y2 = target.y + target.height / 2;

      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#6b7280" stroke-width="1.4" marker-end="url(#folio-arrow)"/>`;
    })
    .join("");

  const shapes = boxes
    .filter((box) => box.object.type !== "group")
    .map((box) => {
      const { object, x, y, width, height } = box;
      let frame = "";

      if (object.type === "shape") {
        if (object.shape === "ellipse") {
          frame = `<ellipse cx="${x + width / 2}" cy="${y + height / 2}" rx="${width / 2}" ry="${height / 2}" fill="${escapeXml(object.fill ?? "none")}" stroke="#6b7280" stroke-width="1.2"/>`;
        } else if (object.shape === "diamond") {
          frame = `<polygon points="${x + width / 2},${y} ${x + width},${y + height / 2} ${x + width / 2},${y + height} ${x},${y + height / 2}" fill="none" stroke="#6b7280" stroke-width="1.2"/>`;
        } else {
          frame = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" fill="none" stroke="#6b7280" stroke-width="1.2"/>`;
        }
      } else if (object.type === "image") {
        frame = `<image href="${escapeXml(object.src)}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet"/>`;
      } else if (object.type === "table") {
        const rows = object.rows.length;
        const columns = Math.max(...object.rows.map((row) => row.length), 1);
        const cellW = width / columns;
        const cellH = height / rows;
        const grid = [
          ...Array.from({ length: rows + 1 }, (_, index) =>
            `<line x1="${x}" y1="${y + index * cellH}" x2="${x + width}" y2="${y + index * cellH}" stroke="#d1d5db"/>`,
          ),
          ...Array.from({ length: columns + 1 }, (_, index) =>
            `<line x1="${x + index * cellW}" y1="${y}" x2="${x + index * cellW}" y2="${y + height}" stroke="#d1d5db"/>`,
          ),
        ].join("");
        const cells = object.rows
          .flatMap((row, rowIndex) =>
            row.map((cell, columnIndex) =>
              `<text x="${x + columnIndex * cellW + 6}" y="${y + rowIndex * cellH + cellH / 2 + 4}" font-size="12" fill="#111827">${escapeXml(cell)}</text>`,
            ),
          )
          .join("");
        frame = `${grid}${cells}`;
      }

      const fontSize =
        object.type === "heading" ? object.level === 1 ? 28 : object.level === 2 ? 22 : 18 : 14;
      const text = textLines(object)
        .map(
          (line, index) =>
            `<tspan x="${x}" y="${y + 20 + index * (fontSize + 6)}">${escapeXml(line)}</tspan>`,
        )
        .join("");

      return `${frame}<text font-family="Inter, Arial, sans-serif" font-size="${fontSize}" fill="#111827">${text}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${maxX - minX}" height="${maxY - minY}" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}">
  <defs>
    <marker id="folio-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7280"/>
    </marker>
  </defs>
  <rect x="${minX}" y="${minY}" width="${maxX - minX}" height="${maxY - minY}" fill="#ffffff"/>
  ${edges}
  ${shapes}
</svg>`;
}

export function documentToExport(
  document: FolioDocument,
  format: ExportFormat,
): { content: string; mime: string; extension: string } {
  switch (format) {
    case "json":
      return {
        content: JSON.stringify(document, null, 2),
        mime: "application/json",
        extension: "json",
      };
    case "markdown":
      return {
        content: documentToMarkdown(document),
        mime: "text/markdown",
        extension: "md",
      };
    case "svg":
      return {
        content: documentToSvg(document),
        mime: "image/svg+xml",
        extension: "svg",
      };
  }
}

export function downloadDocument(
  document: FolioDocument,
  format: ExportFormat,
): void {
  const { content, mime, extension } = documentToExport(document, format);
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = `${slugify(document.title)}.${extension}`;
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
