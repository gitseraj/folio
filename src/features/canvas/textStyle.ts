import type { CSSProperties } from "react";
import { textDefaults } from "./defaults";
import type { TextualObject } from "./types";

export function formatToCss(
  object: TextualObject,
  extra?: CSSProperties,
): CSSProperties {
  const defaults = textDefaults(object);
  const format = object.format;

  return {
    fontSize: `${format.fontSize ?? defaults.fontSize}px`,
    lineHeight: format.lineHeight ?? defaults.lineHeight,
    fontWeight: format.bold ? 700 : defaults.weight,
    fontStyle: format.italic ? "italic" : undefined,
    textDecoration: format.underline ? "underline" : undefined,
    color: format.color,
    textAlign: format.align,
    ...extra,
  };
}
