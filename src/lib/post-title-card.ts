export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const BRAND_LABEL = "MOUAAD AALLAM";
const SERIF_FONT_FAMILY = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";
const SANS_FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const TITLE_COLOR = "#111111";
const META_COLOR = "#8E8E8E";
const SUBTITLE_COLOR = "#5A5A5A";
const HAIRLINE_COLOR = "#E6E3DC";
const META_X = 100;
const META_Y = 112;
const ORNAMENT_Y = 144;
const FOOTER_LINE_Y = 560;
const FOOTER_Y = 594;
const SUBTITLE_FONT_SIZE = 21;
const SUBTITLE_LINE_HEIGHT = 32;
const SUBTITLE_MAX_LINES = 2;
const SUBTITLE_MAX_CHARS = 60;

interface TitleLayout {
  max_lines?: number;
  max_chars?: number;
  font_size: number;
  line_height: number;
  first_line_y: number;
  subtitle_gap: number;
}

const TITLE_LAYOUTS: TitleLayout[] = [
  {
    max_lines: 1,
    max_chars: 13,
    font_size: 112,
    line_height: 112,
    first_line_y: 340,
    subtitle_gap: 108,
  },
  {
    max_lines: 2,
    max_chars: 16,
    font_size: 98,
    line_height: 96,
    first_line_y: 300,
    subtitle_gap: 74,
  },
  {
    max_lines: 3,
    max_chars: 18,
    font_size: 80,
    line_height: 78,
    first_line_y: 250,
    subtitle_gap: 58,
  },
];

const MONTH_NAMES = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

/** Input data required to render a post social card. */
export interface PostTitleCardInput {
  title: string;
  description: string;
  date: Date;
  siteLabel: string;
  readTimeMinutes: number | null;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function ellipsize(text: string, maxChars: number): string {
  if (text.length <= maxChars) {
    return text;
  }
  if (maxChars <= 1) {
    return text.slice(0, maxChars);
  }
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

function wrapWordLines(words: string[], maxChars: number, truncate: boolean): string[] {
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const displayWord = truncate ? ellipsize(word, maxChars) : word;
    const candidate = current.length === 0 ? displayWord : `${current} ${displayWord}`;

    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current.length > 0) {
        lines.push(current);
      }
      current = displayWord;
    }
  }

  if (current.length > 0) {
    lines.push(current);
  }

  return lines;
}

function truncateWrappedLines(lines: string[], maxLines: number, maxChars: number): string[] {
  const overflow = lines.slice(maxLines - 1).join(" ");
  const trimmed = lines.slice(0, maxLines);
  trimmed[trimmed.length - 1] = ellipsize(overflow, maxChars);
  return trimmed;
}

function wrapWords(
  text: string,
  maxLines: number,
  maxChars: number,
  truncate = false,
): string[] | null {
  const words = text.length === 0 ? [] : text.split(" ");
  if (words.length === 0) {
    return [];
  }
  if (!truncate && words.some((word) => word.length > maxChars)) {
    return null;
  }

  const lines = wrapWordLines(words, maxChars, truncate);
  if (lines.length <= maxLines) {
    return lines;
  }
  if (!truncate) {
    return null;
  }

  return truncateWrappedLines(lines, maxLines, maxChars);
}

function wrappedTitleLines(title: string): [string[], TitleLayout] {
  const normalized = title.replace(/\s+/g, " ").trim();

  for (const layout of TITLE_LAYOUTS) {
    const lines = wrapWords(normalized, layout.max_lines ?? 1, layout.max_chars ?? 1);
    if (lines) {
      return [lines, layout];
    }
  }

  const fallbackLayout: TitleLayout = {
    font_size: 76,
    line_height: 74,
    first_line_y: 252,
    subtitle_gap: 54,
  };
  return [wrapWords(normalized, 3, 18, true) ?? [], fallbackLayout];
}

function subtitleBlock(description: string, layout: TitleLayout, titleLineCount: number): string {
  const normalized = description.replace(/\s+/g, " ").trim();
  if (normalized.length === 0 || titleLineCount > 2) {
    return "";
  }

  const lines = wrapWords(normalized, SUBTITLE_MAX_LINES, SUBTITLE_MAX_CHARS, true) ?? [];
  const startY =
    layout.first_line_y + (titleLineCount - 1) * layout.line_height + layout.subtitle_gap;

  return lines
    .map((line, index) => {
      const y = startY + index * SUBTITLE_LINE_HEIGHT;
      return `<text x="100" y="${y}" font-family="${SANS_FONT_FAMILY}" font-size="${SUBTITLE_FONT_SIZE}" fill="${SUBTITLE_COLOR}" font-weight="400">${escapeHtml(line)}</text>`;
    })
    .join("\n      ");
}

function metaLabel(date: Date): string {
  return `${BRAND_LABEL} · ${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function readTimeBlock(minutes: number | null): string {
  if (minutes === null) {
    return "";
  }

  return `<text x="1100" y="${FOOTER_Y}" font-family="${SANS_FONT_FAMILY}" font-size="14" fill="${META_COLOR}" font-weight="400" text-anchor="end">
  ${escapeHtml(`${minutes} min read`)}
</text>`;
}

/**
 * Render the complete social card SVG for one post.
 *
 * The layout, typography, colors, wrapping rules, and read-time footer match the established
 * title-card design.
 *
 * @param input Post card metadata.
 * @returns The complete SVG document with a trailing newline.
 */
export function renderPostTitleCard(input: PostTitleCardInput): string {
  const [titleLines, layout] = wrappedTitleLines(input.title);
  const titleMarkup = titleLines
    .map((line, index) => {
      const y = layout.first_line_y + index * layout.line_height;
      return `<text x="100" y="${y}" font-family="${SERIF_FONT_FAMILY}" font-size="${layout.font_size}" font-weight="500" fill="${TITLE_COLOR}" letter-spacing="-0.028em">${escapeHtml(line)}</text>`;
    })
    .join("\n      ");
  const subtitleMarkup = subtitleBlock(input.description, layout, titleLines.length);
  const readTimeMarkup = readTimeBlock(input.readTimeMinutes);
  const accessibilityDescription = [input.title, input.description]
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
    .join(". ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-labelledby="title desc">
  <title id="title">${escapeHtml(input.title)}</title>
  <desc id="desc">${escapeHtml(accessibilityDescription)}</desc>
  <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="#FFFFFF" />
  <text x="${META_X}" y="${META_Y}" font-family="${SANS_FONT_FAMILY}" font-size="12" fill="${META_COLOR}" letter-spacing="0.28em" font-weight="500">
    ${escapeHtml(metaLabel(input.date))}
  </text>
  <rect x="${META_X}" y="${ORNAMENT_Y}" width="28" height="2" fill="${TITLE_COLOR}" />
  ${titleMarkup}
  ${subtitleMarkup}
  <line x1="${META_X}" y1="${FOOTER_LINE_Y}" x2="1100" y2="${FOOTER_LINE_Y}" stroke="${HAIRLINE_COLOR}" stroke-width="1" />
  <text x="${META_X}" y="${FOOTER_Y}" font-family="${SANS_FONT_FAMILY}" font-size="15" fill="${TITLE_COLOR}" font-weight="500">
    ${escapeHtml(input.siteLabel)}
  </text>
  ${readTimeMarkup}
</svg>
`;
}
