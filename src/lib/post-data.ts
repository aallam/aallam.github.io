/** Raw post front matter tag fields. */
export interface PostTagFields {
  tags?: unknown;
}

/**
 * Normalize a front matter tag value into a string list.
 *
 * @param value A string, string array, or missing value.
 * @returns A string array preserving input order.
 */
export function normalizeTagValue(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }

  return [];
}

/**
 * Normalize the `tags` front matter field into an ordered, deduplicated list.
 *
 * @param fields Front matter tag fields.
 * @returns Normalized tag names.
 */
export function normalizePostTags(fields: PostTagFields): string[] {
  return Array.from(new Set(normalizeTagValue(fields.tags)));
}
