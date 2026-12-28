import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { siteConfig } from "../src/config.ts";
import { parseLegacyPostDate } from "../src/lib/dates.ts";
import { parsePostSource } from "../src/lib/post-source.ts";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  renderPostTitleCard,
} from "../src/lib/post-title-card.ts";
import { readingTimeMinutes } from "../src/lib/reading-time.ts";

const DEFAULT_CACHE_DIR = ".astro-cache/post-title-cards";
const DEFAULT_DESTINATION_DIR = "public/assets/images/generated/posts";

/** One post that needs a generated default social card. */
export interface PostCardSource {
  sourcePath: string;
  filename: string;
  title: string;
  description: string;
  date: Date;
  readTimeMinutes: number | null;
}

/** Result metadata for one generated post card. */
export interface GeneratedPostCard {
  filename: string;
  imageUrl: string;
  pngPath: string;
  svgPath: string;
  rasterized: boolean;
}

/** Options for the reusable card generator entry point. */
export interface GeneratePostCardsOptions {
  rootDir?: string;
  cacheDir?: string;
  destinationDir?: string;
  pathEnv?: string;
  posts?: PostCardSource[];
}

function walkMarkdownFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .flatMap((entry) => {
      if (entry.name.startsWith(".")) {
        return [];
      }
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        return walkMarkdownFiles(fullPath);
      }
      return entry.isFile() && entry.name.endsWith(".md") ? [fullPath] : [];
    })
    .sort((left, right) => left.localeCompare(right));
}

function frontMatterString(
  data: Record<string, unknown>,
  key: "title" | "description",
  sourcePath: string,
): string {
  const value = data[key];
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value === "string") {
    return value;
  }

  throw new Error(`Post ${sourcePath} has a non-string ${key} front matter value`);
}

/**
 * Load posts that do not define an explicit front matter image.
 *
 * @param rootDir Repository root containing `_posts/`.
 * @returns Ordered card source records for generated social cards.
 */
export function loadPostCardSources(rootDir: string): PostCardSource[] {
  const postsDir = path.join(rootDir, "_posts");

  return walkMarkdownFiles(postsDir).flatMap((sourcePath) => {
    const source = fs.readFileSync(sourcePath, "utf8");
    const { data, body } = parsePostSource(source);
    if (Object.hasOwn(data, "image")) {
      return [];
    }

    const filename = `${path.basename(sourcePath, path.extname(sourcePath))}.png`;

    return [
      {
        sourcePath,
        filename,
        title: frontMatterString(data, "title", sourcePath),
        description: frontMatterString(data, "description", sourcePath),
        date: parseLegacyPostDate(sourcePath, data.date),
        readTimeMinutes: siteConfig.readTime ? readingTimeMinutes(body) : null,
      },
    ];
  });
}

function findRasterizer(pathEnv = process.env.PATH ?? ""): string {
  for (const directory of pathEnv.split(path.delimiter)) {
    if (!directory) {
      continue;
    }
    const candidate = path.join(directory, "rsvg-convert");
    try {
      if (fs.statSync(candidate).isFile()) {
        fs.accessSync(candidate, fs.constants.X_OK);
        return candidate;
      }
    } catch {
      // Keep looking through PATH.
    }
  }

  throw new Error("rsvg-convert is required to generate default post social cards");
}

function generatePng(rasterizer: string, svgPath: string, pngPath: string): void {
  const result = spawnSync(
    rasterizer,
    [svgPath, "-w", String(CARD_WIDTH), "-h", String(CARD_HEIGHT), "-o", pngPath],
    { encoding: "utf8" },
  );

  if (result.error) {
    if ((result.error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error("rsvg-convert is required to generate default post social cards");
    }
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(
      `failed to generate social card for ${svgPath}: ${result.stderr ?? ""}`,
    );
  }
}

/**
 * Generate and rasterize missing or changed default post title cards.
 *
 * SVG and PNG caches live under `.astro-cache/post-title-cards/`; current PNGs are synced into
 * `public/assets/images/generated/posts/` for the Astro build.
 *
 * @param options Optional paths and post overrides used by tests.
 * @returns Metadata for every generated card.
 */
function renderCardSvg(post: PostCardSource, siteLabel: string): string {
  return renderPostTitleCard({
    title: post.title,
    description: post.description,
    date: post.date,
    siteLabel,
    readTimeMinutes: post.readTimeMinutes,
  });
}

function updateCardCache(params: {
  basename: string;
  svg: string;
  svgPath: string;
  pngPath: string;
  cacheDir: string;
  index: number;
  getRasterizer: () => string;
}): boolean {
  const { basename, svg, svgPath, pngPath, cacheDir, index, getRasterizer } = params;
  const svgChanged = !fs.existsSync(svgPath) || fs.readFileSync(svgPath, "utf8") !== svg;
  if (!svgChanged && fs.existsSync(pngPath)) {
    return false;
  }

  const rasterizer = getRasterizer();
  const tempSvgPath = path.join(cacheDir, `.${basename}.${process.pid}.${index}.tmp.svg`);
  const tempPngPath = path.join(cacheDir, `.${basename}.${process.pid}.${index}.tmp.png`);
  if (svgChanged) {
    fs.writeFileSync(tempSvgPath, svg);
  }

  try {
    generatePng(rasterizer, svgChanged ? tempSvgPath : svgPath, tempPngPath);
    fs.renameSync(tempPngPath, pngPath);
    if (svgChanged) {
      fs.renameSync(tempSvgPath, svgPath);
    }
    return true;
  } finally {
    fs.rmSync(tempSvgPath, { force: true });
    fs.rmSync(tempPngPath, { force: true });
  }
}

function syncDestinationPng(destinationPng: string, cachedPngPath: string): void {
  const cachedPng = fs.readFileSync(cachedPngPath);
  if (
    !fs.existsSync(destinationPng) ||
    !cachedPng.equals(fs.readFileSync(destinationPng))
  ) {
    fs.writeFileSync(destinationPng, cachedPng);
  }
}

export function generatePostCards(
  options: GeneratePostCardsOptions = {},
): GeneratedPostCard[] {
  const rootDir = options.rootDir ?? process.cwd();
  const cacheDir = path.resolve(rootDir, options.cacheDir ?? DEFAULT_CACHE_DIR);
  const destinationDir = path.resolve(
    rootDir,
    options.destinationDir ?? DEFAULT_DESTINATION_DIR,
  );
  const posts = options.posts ?? loadPostCardSources(rootDir);
  const siteLabel = new URL(siteConfig.url).host;

  fs.mkdirSync(cacheDir, { recursive: true });
  fs.mkdirSync(destinationDir, { recursive: true });

  let rasterizer: string | null = null;
  const getRasterizer = () => (rasterizer ??= findRasterizer(options.pathEnv));
  const generated: GeneratedPostCard[] = [];

  for (const [index, post] of posts.entries()) {
    const basename = path.basename(post.filename, ".png");
    const svgPath = path.join(cacheDir, `${basename}.svg`);
    const pngPath = path.join(cacheDir, `${basename}.png`);
    const rasterized = updateCardCache({
      basename,
      svg: renderCardSvg(post, siteLabel),
      svgPath,
      pngPath,
      cacheDir,
      index,
      getRasterizer,
    });
    const destinationPng = path.join(destinationDir, post.filename);
    syncDestinationPng(destinationPng, pngPath);

    generated.push({
      filename: post.filename,
      imageUrl: `/assets/images/generated/posts/${post.filename}`,
      pngPath: destinationPng,
      svgPath,
      rasterized,
    });
  }

  const expected = new Set(generated.map((card) => card.filename));
  for (const entry of fs.readdirSync(destinationDir)) {
    if (entry.endsWith(".png") && !expected.has(entry)) {
      fs.rmSync(path.join(destinationDir, entry));
    }
  }

  return generated;
}

const invokedPath = process.argv[1];
if (
  invokedPath &&
  pathToFileURL(path.resolve(invokedPath)).href === import.meta.url
) {
  try {
    const cards = generatePostCards();
    console.log(`Generated ${cards.length} post title cards.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
