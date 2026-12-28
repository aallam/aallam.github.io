import { stripFencedBlocks } from "./markdown-fences";

const WORDS_PER_MINUTE = 180;
const WORD_PATTERN = /\b[\p{L}\p{N}_'-]+\b/gu;
const NON_PROSE_BLOCK_PATTERN = /<(script|style|pre|code|svg)\b[^>]*>[\s\S]*?<\/\1>/gi;
const COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
const INLINE_CODE_PATTERN = /(`+)([\s\S]*?)\1/g;

function removeMarkdownImages(text: string): string {
  let result = "";
  let index = 0;
  while (index < text.length) {
    const start = text.indexOf("![", index);
    if (start === -1) {
      result += text.slice(index);
      break;
    }
    const altEnd = text.indexOf("]", start + 2);
    if (altEnd === -1 || text[altEnd + 1] !== "(") {
      result += text.slice(index, start + 1);
      index = start + 1;
      continue;
    }
    const destinationEnd = text.indexOf(")", altEnd + 2);
    if (destinationEnd <= altEnd + 2) {
      result += text.slice(index, start + 1);
      index = start + 1;
      continue;
    }
    result += text.slice(index, start);
    index = destinationEnd + 1;
  }
  return result;
}

function replaceMarkdownLinks(text: string): string {
  let result = "";
  let index = 0;
  while (index < text.length) {
    const start = text.indexOf("[", index);
    if (start === -1) {
      result += text.slice(index);
      break;
    }
    const labelEnd = text.indexOf("]", start + 1);
    if (labelEnd <= start + 1 || text[labelEnd + 1] !== "(") {
      result += text.slice(index, start + 1);
      index = start + 1;
      continue;
    }
    const destinationEnd = text.indexOf(")", labelEnd + 2);
    if (destinationEnd <= labelEnd + 2) {
      result += text.slice(index, start + 1);
      index = start + 1;
      continue;
    }
    result += text.slice(index, start) + text.slice(start + 1, labelEnd);
    index = destinationEnd + 1;
  }
  return result;
}

function removeHtmlTags(text: string): string {
  let result = "";
  let index = 0;
  while (index < text.length) {
    const start = text.indexOf("<", index);
    if (start === -1) {
      result += text.slice(index);
      break;
    }
    const end = text.indexOf(">", start + 1);
    if (end === -1) {
      result += text.slice(index);
      break;
    }
    result += text.slice(index, start);
    index = end + 1;
  }
  return result;
}

/**
 * Count prose words using the site's reading-time algorithm.
 *
 * Fenced code, inline code, images, HTML non-prose blocks, comments, and HTML tags are excluded;
 * Markdown link labels are kept.
 *
 * @param content Markdown or rendered HTML text.
 * @returns The number of counted prose words.
 */
export function wordCount(content: string): number {
  let text = content.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
  text = stripFencedBlocks(text);
  text = text.replace(INLINE_CODE_PATTERN, " ");
  text = text.replace(NON_PROSE_BLOCK_PATTERN, " ");
  text = text.replace(COMMENT_PATTERN, " ");
  text = removeMarkdownImages(text);
  text = replaceMarkdownLinks(text);
  text = removeHtmlTags(text);
  return Array.from(text.matchAll(WORD_PATTERN)).length;
}

/**
 * Estimate reading time in minutes with a one-minute floor.
 *
 * @param content Markdown or rendered HTML text.
 * @returns Reading time minutes.
 */
export function readingTimeMinutes(content: string): number {
  return Math.max(Math.floor(wordCount(content) / WORDS_PER_MINUTE), 1);
}
