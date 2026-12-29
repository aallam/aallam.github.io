import { parse as parseYaml } from "yaml";

const FRONT_MATTER_PATTERN = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** Parsed front matter and Markdown body for a post source file. */
export interface ParsedPostSource {
  data: Record<string, unknown>;
  body: string;
}

/**
 * Parse the optional YAML front matter from a post Markdown source.
 *
 * @param source Raw post Markdown source.
 * @returns Front matter data and the remaining body text.
 */
export function parsePostSource(source: string): ParsedPostSource {
  const match = FRONT_MATTER_PATTERN.exec(source);
  if (!match) {
    return { data: {}, body: source };
  }

  let parsed: unknown;
  try {
    parsed = parseYaml(match[1]);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Unable to parse post front matter: ${detail}`, { cause: error });
  }

  const data =
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};

  return { data, body: source.slice(match[0].length) };
}
