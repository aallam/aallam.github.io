/** Fence character and opening run length. */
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

type FencedLineState = "plain" | "opening" | "inside" | "closing";

interface FencedLine {
  line: string;
  state: FencedLineState;
}

function* fencedLines(text: string): Generator<FencedLine> {
  let fence: Fence | null = null;

  for (const line of text.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    if (fence) {
      if (isFenceClosing(line, fence)) {
        yield { line, state: "closing" };
        fence = null;
        continue;
      }

      yield { line, state: "inside" };
      continue;
    }

    const opening = fenceOpening(line);
    if (opening) {
      fence = opening;
      yield { line, state: "opening" };
      continue;
    }

    yield { line, state: "plain" };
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
 * @returns Text with fenced code removed while preserving line count.
 */
export function stripFencedBlocks(text: string): string {
  return Array.from(fencedLines(text), ({ line, state }) =>
    state === "plain" ? line : "\n",
  ).join("");
}
