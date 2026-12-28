/** Fence character and opening run length, matching the legacy Markdown fence rules. */
export type Fence = [character: string, length: number];

const OPENING_PATTERN = /^ {0,3}(`{3,}|~{3,})(.*)$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Return the fence character and run length for an opening fence line.
 *
 * @param line A single Markdown line, with or without its line ending.
 * @returns The fence tuple, or null when the line does not open a fenced block.
 */
export function fenceOpening(line: string): Fence | null {
  const normalized = line.replace(/\r?\n$/, "");
  const match = normalized.match(OPENING_PATTERN);
  if (!match) {
    return null;
  }

  const marker = match[1];
  if (marker[0] === "`" && match[2].includes("`")) {
    return null;
  }

  return [marker[0], marker.length];
}

/**
 * Check whether a line closes the given fenced code block.
 *
 * @param line A single Markdown line, with or without its line ending.
 * @param fence The opening fence character and minimum length.
 * @returns True when the line closes the fence.
 */
export function isFenceClosing(line: string, fence: Fence): boolean {
  const [character, length] = fence;
  const normalizedLine = line.replace(/\r?\n$/, "");
  const pattern = new RegExp(`^ {0,3}${escapeRegExp(character)}{${length},}[ \\t]*$`);
  return pattern.test(normalizedLine);
}

/** Options for stripping fenced code blocks from Markdown or rendered text. */
export interface StripFencedBlocksOptions {
  /** Return true to keep the body lines of the fence whose opening line matches. */
  keepContent?: (openingLine: string) => boolean;
}

type FencedLineState = "plain" | "opening" | "inside" | "closing";

interface FencedLine {
  line: string;
  state: FencedLineState;
  openingLine: string;
}

function* fencedLines(text: string): Generator<FencedLine> {
  let fence: Fence | null = null;
  let openingLine = "";

  for (const line of text.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    if (fence) {
      if (isFenceClosing(line, fence)) {
        yield { line, state: "closing", openingLine };
        fence = null;
        openingLine = "";
        continue;
      }

      yield { line, state: "inside", openingLine };
      continue;
    }

    const opening = fenceOpening(line);
    if (opening) {
      fence = opening;
      openingLine = line;
      yield { line, state: "opening", openingLine };
      continue;
    }

    yield { line, state: "plain", openingLine: "" };
  }
}

/**
 * Return true when Markdown contains a fenced code block.
 *
 * @param text Markdown or rendered text.
 * @returns Whether any line starts a fenced block.
 */
export function hasFencedCodeBlock(text: string): boolean {
  for (const entry of fencedLines(text)) {
    if (entry.state === "opening") {
      return true;
    }
  }

  return false;
}

/**
 * Replace fenced code blocks, including their fence lines, with blank lines.
 *
 * @param text Markdown or rendered text.
 * @param options Optional policy for preserving selected fence bodies.
 * @returns Text with excluded fence content removed while preserving line count.
 */
export function stripFencedBlocks(
  text: string,
  options: StripFencedBlocksOptions = {},
): string {
  return Array.from(fencedLines(text), ({ line, state, openingLine }) => {
    if (state === "plain") {
      return line;
    }

    if (state === "inside" && options.keepContent?.(openingLine)) {
      return line;
    }

    return "\n";
  }).join("");
}
