/** Fence character and opening run length. */
export type Fence = [character: string, length: number];

function stripLineEnding(line: string): string {
  if (line.endsWith("\r\n")) {
    return line.slice(0, -2);
  }
  if (line.endsWith("\n")) {
    return line.slice(0, -1);
  }
  return line;
}

/**
 * Return the fence character and run length for an opening fence line.
 *
 * @param line A single Markdown line, with or without its line ending.
 * @returns The fence tuple, or null when the line does not open a fenced block.
 */
export function fenceOpening(line: string): Fence | null {
  const normalized = stripLineEnding(line);
  let markerStart = 0;
  while (markerStart < 3 && normalized[markerStart] === " ") {
    markerStart += 1;
  }

  const character = normalized[markerStart];
  if (character !== "`" && character !== "~") {
    return null;
  }

  let markerEnd = markerStart;
  while (normalized[markerEnd] === character) {
    markerEnd += 1;
  }

  const length = markerEnd - markerStart;
  if (length < 3) {
    return null;
  }

  if (character === "`" && normalized.slice(markerEnd).includes("`")) {
    return null;
  }

  return [character, length];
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
  const normalized = stripLineEnding(line);
  let markerStart = 0;
  while (markerStart < 3 && normalized[markerStart] === " ") {
    markerStart += 1;
  }

  let markerEnd = markerStart;
  while (normalized[markerEnd] === character) {
    markerEnd += 1;
  }

  if (markerEnd - markerStart < length) {
    return false;
  }

  for (let index = markerEnd; index < normalized.length; index += 1) {
    if (normalized[index] !== " " && normalized[index] !== "\t") {
      return false;
    }
  }
  return true;
}

type FencedLineState = "plain" | "opening" | "inside" | "closing";

interface FencedLine {
  line: string;
  state: FencedLineState;
}

function* textLines(text: string): Generator<string> {
  let start = 0;
  while (start < text.length) {
    const newlineIndex = text.indexOf("\n", start);
    if (newlineIndex === -1) {
      yield text.slice(start);
      return;
    }
    yield text.slice(start, newlineIndex + 1);
    start = newlineIndex + 1;
  }
}

function* fencedLines(text: string): Generator<FencedLine> {
  let fence: Fence | null = null;

  for (const line of textLines(text)) {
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
  return Array.from(fencedLines(text), ({ line, state }) => (state === "plain" ? line : "\n")).join(
    "",
  );
}
