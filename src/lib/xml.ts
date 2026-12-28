/**
 * Escape text for XML element content and attributes.
 *
 * @param value Raw text.
 * @returns XML-escaped text using named entities.
 */
export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Remove HTML tags from a rendered or front matter string.
 *
 * @param value Text or HTML.
 * @returns Text without tags.
 */
export function stripHtmlTags(value: string): string {
  return value.replace(/<[^>]*>/g, "");
}

/**
 * Collapse whitespace runs to single spaces and trim.
 *
 * @param value Raw text.
 * @returns Normalized text.
 */
export function normalizeWhitespaceText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}
