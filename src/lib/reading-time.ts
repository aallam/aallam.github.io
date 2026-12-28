import { stripFencedBlocks } from "./markdown-fences";

const WORDS_PER_MINUTE = 180;
const WORD_PATTERN = /\b[\p{L}\p{N}_'-]+\b/gu;
const NON_PROSE_BLOCK_PATTERN = /<(script|style|pre|code|svg)\b[^>]*>[\s\S]*?<\/\1>/gi;
const COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
const INLINE_CODE_PATTERN = /(`+)([\s\S]*?)\1/g;
const MARKDOWN_IMAGE_PATTERN = /!\[[^\]]*\]\([^)]+\)/g;
const MARKDOWN_LINK_PATTERN = /\[([^\]]+)\]\([^)]+\)/g;
const HTML_TAG_PATTERN = /<[^>]+>/g;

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
  let text = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  text = stripFencedBlocks(text);
  text = text.replace(INLINE_CODE_PATTERN, " ");
  text = text.replace(NON_PROSE_BLOCK_PATTERN, " ");
  text = text.replace(COMMENT_PATTERN, " ");
  text = text.replace(MARKDOWN_IMAGE_PATTERN, " ");
  text = text.replace(MARKDOWN_LINK_PATTERN, "$1");
  text = text.replace(HTML_TAG_PATTERN, " ");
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
