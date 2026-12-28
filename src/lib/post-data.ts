/** Raw singular/plural tag fields accepted from legacy post front matter. */
export interface PostTagFields {
  tag?: unknown;
  tags?: unknown;
}

/**
 * Normalize a legacy front matter tag value into a string list.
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
 * Combine legacy `tag` and `tags` front matter fields into one ordered, deduplicated list.
 *
 * @param fields Front matter tag fields.
 * @returns Normalized tag names.
 */
export function normalizePostTags(fields: PostTagFields): string[] {
  const combined = [...normalizeTagValue(fields.tag), ...normalizeTagValue(fields.tags)];
  return Array.from(new Set(combined));
}
