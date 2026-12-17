const MAX_IMAGE_URL_LENGTH = 4_000_000;

/**
 * Only schemes that can safely be used as an image source are accepted.
 * This keeps `javascript:` and other active-content URLs out of documents.
 */
export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_URL_LENGTH) return false;

  if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(trimmed)) return true;
  if (/^blob:/i.test(trimmed)) return true;

  try {
    const base =
      typeof window !== "undefined" ? window.location.href : undefined;
    const url = new URL(trimmed, base);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
