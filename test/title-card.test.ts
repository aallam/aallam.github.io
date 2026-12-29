import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { generatePostCards } from "../src/lib/post-card-generator.ts";
import { renderPostTitleCard } from "../src/lib/post-title-card.ts";
import type { PostTitleCardInput } from "../src/lib/post-title-card.ts";
import { readSiteContractFixture } from "./helpers/site-contract-fixture.ts";

const rootDir = process.cwd();
const fixture = readSiteContractFixture(rootDir);
const DATE = new Date(Date.UTC(2026, 11, 20));

function renderCard(overrides: Partial<PostTitleCardInput> = {}): string {
  return renderPostTitleCard({
    title: "A & B",
    description: "Description <detail>",
    date: DATE,
    siteLabel: "aallam.com",
    readTimeMinutes: 5,
    ...overrides,
  });
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function titleLines(svg: string): string[] {
  return Array.from(
    svg.matchAll(/<text[^>]*font-family="'Iowan Old Style'[^"]*"[^>]*>(.*?)<\/text>/gm),
    (match) => decodeEntities(match[1]),
  );
}

function subtitleLines(svg: string): string[] {
  return Array.from(svg.matchAll(/<text[^>]*font-size="21"[^>]*>(.*?)<\/text>/gm), (match) =>
    decodeEntities(match[1]),
  );
}

test("renders escaped title, description, meta, and read time", () => {
  const svg = renderCard();

  assert.match(svg, /<title id="title">A &amp; B<\/title>/);
  assert.match(svg, /A &amp; B\. Description &lt;detail&gt;/);
  assert.match(svg, /MOUAAD AALLAM · DECEMBER 2026/);
  assert.match(svg, /aallam\.com/);
  assert.match(svg, /5 min read/);
});

test("long unbroken title is truncated within the card budget", () => {
  const svg = renderCard({
    title: "Supercalifragilisticexpialidocious",
    description: "",
    readTimeMinutes: null,
  });
  const lines = titleLines(svg);

  assert.ok(lines.length > 0);
  assert.ok(
    lines.every((line) => line.length <= 18),
    `lines: ${JSON.stringify(lines)}`,
  );
  assert.ok(lines.some((line) => line.endsWith("…")));
  assert.ok(!lines.some((line) => line.length === 34));
  assert.doesNotMatch(svg, /min read/);
});

test("three-line fallback omits subtitle", () => {
  const svg = renderCard({
    title: "alpha beta gamma delta epsilon zeta eta theta iota kappa",
    description: "SECRET_SUBTITLE",
  });

  assert.equal(titleLines(svg).length, 3);
  assert.deepEqual(subtitleLines(svg), []);
});

test("long subtitle is truncated to two lines", () => {
  const svg = renderCard({
    title: "Short Title",
    description: Array.from({ length: 30 }, () => "description").join(" "),
  });
  const lines = subtitleLines(svg);

  assert.ok(lines.length <= 2);
  assert.ok(
    lines.every((line) => line.length <= 60),
    `lines: ${JSON.stringify(lines)}`,
  );
});

function createTempProject() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "title-cards-"));
  const sourceDir = path.join(tempDir, "src", "content", "blog");
  const binDir = path.join(tempDir, "bin");
  const logPath = path.join(tempDir, "rasterizer.log");
  fs.mkdirSync(sourceDir, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });

  const postPath = path.join(sourceDir, "example.md");
  fs.writeFileSync(
    postPath,
    "---\ntitle: Example Title\ndate: '2026-12-20T00:00:00Z'\ndescription: Example description\n---\nBody\n",
  );

  const rasterizerPath = path.join(binDir, "rsvg-convert");
  fs.writeFileSync(
    rasterizerPath,
    `#!/bin/sh
out=""
while [ "$#" -gt 0 ]; do
  if [ "$1" = "-o" ]; then
    out="$2"
    shift 2
  else
    shift
  fi
done
printf 'png' > "$out"
printf 'called\\n' >> '${logPath.replace(/'/g, "'\\''")}'
`,
  );
  fs.chmodSync(rasterizerPath, 0o755);

  return { tempDir, sourceDir, binDir, logPath, postPath };
}

function rasterizerCalls(logPath: string): number {
  return fs.existsSync(logPath)
    ? fs.readFileSync(logPath, "utf8").trim().split("\n").filter(Boolean).length
    : 0;
}

test("generates cards and reuses unchanged output", () => {
  const { tempDir, binDir, logPath, postPath } = createTempProject();
  const pathEnv = `${binDir}${path.delimiter}${process.env.PATH ?? ""}`;

  try {
    const first = generatePostCards({ rootDir: tempDir, pathEnv });
    const cacheDir = path.join(tempDir, ".astro-cache", "post-title-cards");
    const pngPath = path.join(cacheDir, "example.png");
    const svgPath = path.join(cacheDir, "example.svg");
    const destinationPng = path.join(
      tempDir,
      "public",
      "assets",
      "images",
      "generated",
      "posts",
      "example.png",
    );

    assert.equal(rasterizerCalls(logPath), 1);
    assert.ok(fs.existsSync(pngPath));
    assert.match(fs.readFileSync(svgPath, "utf8"), /Example Title/);
    assert.ok(fs.existsSync(destinationPng));
    assert.equal(first[0].imageUrl, "/assets/images/generated/posts/example.png");

    const pngMtime = fs.statSync(pngPath).mtimeMs;
    generatePostCards({ rootDir: tempDir, pathEnv });

    assert.equal(rasterizerCalls(logPath), 1);
    assert.equal(fs.statSync(pngPath).mtimeMs, pngMtime);

    fs.writeFileSync(
      postPath,
      "---\ntitle: Changed Title\ndate: '2026-12-20T00:00:00Z'\ndescription: Example description\n---\nBody\n",
    );
    generatePostCards({ rootDir: tempDir, pathEnv });

    assert.equal(rasterizerCalls(logPath), 2);
    assert.match(fs.readFileSync(svgPath, "utf8"), /Changed Title/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("missing PNG is rasterized even when SVG is unchanged", () => {
  const { tempDir, binDir, logPath } = createTempProject();
  const pathEnv = `${binDir}${path.delimiter}${process.env.PATH ?? ""}`;
  const cacheDir = path.join(tempDir, ".astro-cache", "post-title-cards");
  const pngPath = path.join(cacheDir, "example.png");

  try {
    generatePostCards({ rootDir: tempDir, pathEnv });
    fs.rmSync(pngPath);
    generatePostCards({ rootDir: tempDir, pathEnv });

    assert.equal(rasterizerCalls(logPath), 2);
    assert.ok(fs.existsSync(pngPath));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("failed rasterization leaves a consistent cache for retry", () => {
  const { tempDir, binDir, postPath } = createTempProject();
  const pathEnv = `${binDir}${path.delimiter}${process.env.PATH ?? ""}`;
  const cacheDir = path.join(tempDir, ".astro-cache", "post-title-cards");
  const svgPath = path.join(cacheDir, "example.svg");
  const pngPath = path.join(cacheDir, "example.png");
  const destinationPng = path.join(
    tempDir,
    "public",
    "assets",
    "images",
    "generated",
    "posts",
    "example.png",
  );
  const failureMarker = path.join(tempDir, "fail-rasterizer");
  const rasterizerPath = path.join(binDir, "rsvg-convert");
  const quotedMarker = failureMarker.replace(/'/g, "'\\''");

  try {
    generatePostCards({ rootDir: tempDir, pathEnv });
    const oldSvg = fs.readFileSync(svgPath, "utf8");
    const oldPng = fs.readFileSync(pngPath);
    const oldDestination = fs.readFileSync(destinationPng);

    fs.writeFileSync(
      postPath,
      "---\ntitle: Changed Title\ndate: '2026-12-20T00:00:00Z'\ndescription: Changed description\n---\nBody\n",
    );
    fs.writeFileSync(
      rasterizerPath,
      `#!/bin/sh
if [ -f '${quotedMarker}' ]; then
  echo "rasterizer failed" >&2
  exit 1
fi
out=""
while [ "$#" -gt 0 ]; do
  if [ "$1" = "-o" ]; then
    out="$2"
    shift 2
  else
    shift
  fi
done
printf 'new-png' > "$out"
`,
    );
    fs.chmodSync(rasterizerPath, 0o755);
    fs.writeFileSync(failureMarker, "1");

    assert.throws(
      () => generatePostCards({ rootDir: tempDir, pathEnv }),
      /failed to generate social card/,
    );
    assert.equal(fs.readFileSync(svgPath, "utf8"), oldSvg);
    assert.deepEqual(fs.readFileSync(pngPath), oldPng);
    assert.deepEqual(fs.readFileSync(destinationPng), oldDestination);

    fs.rmSync(failureMarker);
    const retry = generatePostCards({ rootDir: tempDir, pathEnv });

    assert.equal(retry[0].rasterized, true);
    assert.match(fs.readFileSync(svgPath, "utf8"), /Changed Title/);
    assert.equal(fs.readFileSync(pngPath, "utf8"), "new-png");
    assert.equal(fs.readFileSync(destinationPng, "utf8"), "new-png");
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("rejects non-string card metadata with the source path", () => {
  const { tempDir, postPath } = createTempProject();

  try {
    fs.writeFileSync(
      postPath,
      "---\ntitle:\n  - not\n  - text\ndate: '2026-12-20T00:00:00Z'\ndescription: Example description\n---\nBody\n",
    );
    assert.throws(
      () => generatePostCards({ rootDir: tempDir, pathEnv: "" }),
      /src\/content\/blog\/example\.md/,
    );

    fs.writeFileSync(
      postPath,
      "---\ntitle: Example Title\ndate: '2026-12-20T00:00:00Z'\ndescription:\n  nested: value\n---\nBody\n",
    );
    assert.throws(
      () => generatePostCards({ rootDir: tempDir, pathEnv: "" }),
      /src\/content\/blog\/example\.md/,
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("rasterizer lookup is lazy and missing rasterizer fails clearly", () => {
  const { tempDir, binDir, logPath, postPath } = createTempProject();
  const pathEnv = `${binDir}${path.delimiter}${process.env.PATH ?? ""}`;

  try {
    generatePostCards({ rootDir: tempDir, pathEnv });
    assert.equal(rasterizerCalls(logPath), 1);

    assert.doesNotThrow(() => {
      generatePostCards({ rootDir: tempDir, pathEnv: "" });
    });

    fs.writeFileSync(
      postPath,
      "---\ntitle: Needs Rasterizer\ndate: '2026-12-20T00:00:00Z'\ndescription: Example description\n---\nBody\n",
    );
    assert.throws(
      () => generatePostCards({ rootDir: tempDir, pathEnv: "" }),
      /rsvg-convert is required to generate default post social cards/,
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("generated cards match fixture filenames, dimensions, and read-time labels", () => {
  const destinationDir = path.join(rootDir, "public", "assets", "images", "generated", "posts");
  const cacheDir = path.join(rootDir, ".astro-cache", "post-title-cards");
  for (const [filename, card] of Object.entries(fixture.postCards)) {
    const pngPath = path.join(destinationDir, filename);
    const svgPath = path.join(cacheDir, `${filename.replace(/\.png$/, ".svg")}`);

    assert.ok(fs.existsSync(pngPath), `missing ${filename}`);
    assert.ok(fs.existsSync(svgPath), `missing SVG for ${filename}`);
    assert.equal(card.imageUrl, `/assets/images/generated/posts/${filename}`);

    const png = fs.readFileSync(pngPath);
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);

    const svg = fs.readFileSync(svgPath, "utf8");
    assert.match(svg, /width="1200" height="630" viewBox="0 0 1200 630"/);
    const match = card.readTimeLabel.match(/(\d+) min read/);
    assert.ok(match, `invalid fixture label for ${filename}`);
    assert.match(svg, new RegExp(`${match[1]} min read`));

    const basename = filename.replace(/\.png$/, "");
    const post = fixture.posts[basename];
    assert.ok(post, `no contract post for ${basename}`);
    assert.equal(
      card.readTimeLabel,
      `${fixture.routes[post.url].readingTime} min read`,
      `card read time drifted from the post page for ${filename}`,
    );
  }

  assert.equal(Object.keys(fixture.postCards).length, 6);
});
