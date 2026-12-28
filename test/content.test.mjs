import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { formatIsoDate, formatPostDate, parseLegacyPostDate } from "../src/lib/dates.ts";
import { normalizePostTags, normalizeTagValue } from "../src/lib/post-data.ts";
import { parsePostSource } from "../src/lib/post-source.ts";
import { legacyPostUrl } from "../src/lib/urls.ts";

const rootDir = process.cwd();
const fixture = JSON.parse(
  fs.readFileSync(path.join(rootDir, "test", "fixtures", "jekyll-parity.json"), "utf8"),
);

function rawFrontMatterDate(sourcePath) {
  const source = fs.readFileSync(path.join(rootDir, sourcePath), "utf8");
  const frontMatter = source.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/)?.[1] ?? "";
  const match = frontMatter.match(/^date:\s*(.+?)\s*$/m);
  return match ? match[1].replace(/^['"]|['"]$/g, "") : undefined;
}

test("every legacy post source path maps to its fixture URL", () => {
  const entries = Object.entries(fixture.postRoutes);

  assert.equal(entries.length, 43);

  for (const [sourceKey, expected] of entries) {
    assert.equal(
      legacyPostUrl(`_posts/${sourceKey}`),
      expected.url,
      `unexpected URL for ${sourceKey}`,
    );
  }
});

test("legacy post dates match the fixture display dates", () => {
  for (const [sourceKey, expected] of Object.entries(fixture.postRoutes)) {
    const date = parseLegacyPostDate(expected.sourcePath, rawFrontMatterDate(expected.sourcePath));

    assert.equal(formatIsoDate(date), expected.date, `unexpected ISO date for ${sourceKey}`);
    assert.equal(
      formatPostDate(date, "long"),
      expected.displayDate,
      `unexpected display date for ${sourceKey}`,
    );
  }
});

test("filename dates and short date format match legacy output", () => {
  const date = parseLegacyPostDate("_posts/2016-04-06-hello-world.md");

  assert.equal(formatIsoDate(date), "2016-04-06");
  assert.equal(formatPostDate(date, "long"), "Wednesday. April 06, 2016");
  assert.equal(formatPostDate(date, "short"), "Apr 06 2016");
});

test("front matter dates override filename dates with UTC wall-clock time", () => {
  const date = parseLegacyPostDate(
    "_posts/2019-08-08-java-virtual-machine-architecture.md",
    "2019-08-08 16:16",
  );

  assert.equal(formatIsoDate(date), "2019-08-08");
  assert.equal(formatPostDate(date, "long"), "Thursday. August 08, 2019");
  assert.equal(date.toISOString(), "2019-08-08T16:16:00.000Z");
});

test("fractional and naive front matter timestamps are parsed as UTC in every timezone", () => {
  const value = "2020-01-01T12:00:00.000";
  const script = `import { parseLegacyPostDate } from "./src/lib/dates.ts"; console.log(parseLegacyPostDate("_posts/example.md", ${JSON.stringify(value)}).toISOString());`;

  for (const timezone of ["UTC", "America/Los_Angeles", "Asia/Tokyo"]) {
    const output = execFileSync(
      process.execPath,
      ["--import", "tsx", "--input-type=module", "-e", script],
      { cwd: rootDir, env: { ...process.env, TZ: timezone }, encoding: "utf8" },
    ).trim();
    assert.equal(output, "2020-01-01T12:00:00.000Z", `unexpected parse in ${timezone}`);
  }

  assert.equal(
    parseLegacyPostDate("_posts/example.md", "2020-01-01T12:00:00.000-05:00").toISOString(),
    "2020-01-01T17:00:00.000Z",
  );
});

test("invalid front matter dates fail with the source path", () => {
  assert.throws(
    () => parseLegacyPostDate("_posts/2020-01-01-broken.md", "not-a-date"),
    /_posts\/2020-01-01-broken\.md/,
  );
});

test("tag normalization supports tags arrays, strings, missing values, and duplicates", () => {
  assert.deepEqual(normalizePostTags({ tags: ["Java", "JVM"] }), ["Java", "JVM"]);
  assert.deepEqual(normalizePostTags({ tags: "TLA+" }), ["TLA+"]);
  assert.deepEqual(normalizePostTags({}), []);
  assert.deepEqual(normalizePostTags({ tags: ["Java", "Java", "Kotlin"] }), ["Java", "Kotlin"]);
  assert.deepEqual(normalizeTagValue("Configuration"), ["Configuration"]);
  assert.deepEqual(normalizeTagValue(["Configuration", "Kubernetes"]), ["Configuration", "Kubernetes"]);
});

test("post front matter omits legacy Jekyll-only fields", () => {
  for (const [sourceKey, post] of Object.entries(fixture.postRoutes)) {
    const parsed = parsePostSource(fs.readFileSync(path.join(rootDir, post.sourcePath), "utf8"));

    assert.ok(Array.isArray(parsed.data.tags), `${sourceKey} should declare tags as a list`);
    assert.equal("layout" in parsed.data, false, `${sourceKey} should omit layout`);
    assert.equal("tag" in parsed.data, false, `${sourceKey} should use tags`);
    assert.equal("jemoji" in parsed.data, false, `${sourceKey} should omit jemoji`);
  }
});

test("parsePostSource extracts front matter and preserves the body", () => {
  const source = "---\ntitle: Example\ntags:\n- Java\n---\nBody\n";
  const parsed = parsePostSource(source);

  assert.deepEqual(parsed.data, { title: "Example", tags: ["Java"] });
  assert.equal(parsed.body, "Body\n");
});

test("parsePostSource preserves leading blank lines in the body", () => {
  assert.equal(parsePostSource("---\ntitle: Example\n---\n\nBody\n").body, "\nBody\n");
});

test("parsePostSource handles missing front matter and rejects invalid YAML", () => {
  assert.deepEqual(parsePostSource("Body only\n"), { data: {}, body: "Body only\n" });
  assert.throws(() => parsePostSource("---\ntitle: [unclosed\n---\nBody\n"), /front matter/i);
});
