import { siteConfig } from "../config";

function defaultBase(): string {
  return normalizeBase(process.env.BASE_PATH || "/");
}

function hasSchemeOrProtocolRelative(value: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value);
}

/**
 * Normalize a deployment base path to either `/` or `/<prefix>/`.
 *
 * @param value Raw base path such as `/`, `preview`, `/preview`, or `/preview/`.
 * @returns A leading and trailing slash-prefixed base path.
 */
export function normalizeBase(value: string): string {
  const trimmed = value.trim();

  if (!trimmed || trimmed === "/") {
    return "/";
  }

  const withoutLeading = trimmed.replace(/^\/+/, "").replace(/\/+$/, "");
  return withoutLeading ? `/${withoutLeading}/` : "/";
}

/**
 * Prefix an internal site path with the configured base path.
 *
 * External URLs, protocol-relative URLs, fragments, and absolute URLs are returned unchanged.
 * Relative asset and page paths are normalized to a leading slash before the base is applied.
 *
 * @param path Internal site path or URL.
 * @param base Normalized or unnormalized base path.
 * @returns The path prefixed with the base path exactly once.
 */
export function withBase(path: string, base = defaultBase()): string {
  if (path.startsWith("#") || hasSchemeOrProtocolRelative(path)) {
    return path;
  }

  const normalizedBase = normalizeBase(base);
  const relativePath = path.startsWith("./") ? path.slice(2) : path;
  const normalizedPath = (relativePath.startsWith("/") ? relativePath : `/${relativePath}`).replace(
    /\/{2,}/g,
    "/",
  );

  if (normalizedBase === "/") {
    return normalizedPath;
  }

  if (normalizedPath === "/") {
    return normalizedBase;
  }

  const baseWithoutTrailingSlash = normalizedBase.slice(0, -1);
  if (
    normalizedPath === baseWithoutTrailingSlash ||
    normalizedPath.startsWith(normalizedBase)
  ) {
    return normalizedPath;
  }

  return `${baseWithoutTrailingSlash}${normalizedPath}`;
}

/**
 * Build an absolute production URL for an internal site path.
 *
 * The configured base path is applied before prefixing the site origin.
 *
 * @param path Internal site path or an already absolute external URL.
 * @param base Base path used for internal paths.
 * @returns An absolute URL.
 */
export function absoluteUrl(path: string, base = defaultBase()): string {
  if (hasSchemeOrProtocolRelative(path)) {
    return path;
  }

  const origin = siteConfig.url.replace(/\/+$/, "");
  return `${origin}${withBase(path, base)}`;
}

/**
 * Encode a share-link query value while keeping legacy-compatible path characters readable.
 *
 * @param value Raw share text or URL.
 * @returns URI-encoded query value with query delimiters escaped.
 */
export function encodeShareQueryValue(value: string): string {
  return encodeURI(value).replace(/[&?#]/g, (character) => encodeURIComponent(character));
}

/**
 * Derive the legacy Jekyll URL slug from a post source path.
 *
 * Jekyll's `/:title/` permalink drops the filename date prefix and slugifies the remaining title,
 * so punctuation such as `reactivex:-rxjava` becomes `reactivex-rxjava`.
 *
 * @param sourcePath Path to a post Markdown file, relative or absolute.
 * @returns The published post slug without surrounding slashes.
 */
export function legacyPostSlug(sourcePath: string): string {
  const filename = sourcePath.replace(/\\/g, "/").split("/").pop() ?? sourcePath;
  const title = filename.replace(/\.(?:md|markdown)$/i, "").replace(/^\d{4}-\d{2}-\d{2}-/, "");

  return title
    .toLowerCase()
    .replace(/[^\p{M}\p{L}\p{Nd}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizePostPermalink(permalink: string, sourcePath: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(permalink) || permalink.startsWith("//")) {
    throw new Error(`Unsupported post permalink for ${sourcePath}: ${permalink}`);
  }

  const path = permalink.replace(/^\/+|\/+$/g, "");
  if (!path) {
    throw new Error(`Unsupported post permalink for ${sourcePath}: ${permalink}`);
  }

  return `/${path}/`;
}

/**
 * Convert a root-relative post URL into the Astro catch-all route parameter.
 *
 * @param url Root-relative post URL such as `/custom-post/`.
 * @returns The route parameter without surrounding slashes.
 */
export function postRouteParam(url: string): string {
  return url.replace(/^\/+|\/+$/g, "");
}

/**
 * Derive the legacy published URL for a post source path.
 *
 * @param sourcePath Path to a post Markdown file, relative or absolute.
 * @param permalink Optional front matter permalink path.
 * @returns A root-relative post URL with a trailing slash.
 */
export function legacyPostUrl(sourcePath: string, permalink?: string): string {
  const normalizedPermalink = permalink?.trim();
  if (normalizedPermalink) {
    return normalizePostPermalink(normalizedPermalink, sourcePath);
  }

  return `/${legacyPostSlug(sourcePath)}/`;
}

/**
 * Derive the legacy Jekyll document ID for a post source path.
 *
 * Unlike the URL slug, Jekyll's document ID preserves punctuation from the filename after
 * removing the date prefix and extension.
 *
 * @param sourcePath Path to a post Markdown file, relative or absolute.
 * @returns A root-relative document ID without a trailing slash.
 */
export function legacyPostId(sourcePath: string): string {
  const filename = sourcePath.replace(/\\/g, "/").split("/").pop() ?? sourcePath;
  const legacyTitle = filename
    .replace(/\.(?:md|markdown)$/i, "")
    .replace(/^\d{4}-\d{2}-\d{2}-/, "");
  return `/${legacyTitle}`;
}
