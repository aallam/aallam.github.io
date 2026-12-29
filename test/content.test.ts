import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { formatIsoDate, formatPostDate } from "../src/lib/dates.ts";
import { postSchema } from "../src/lib/post-schema.ts";
import { parsePostSource } from "../src/lib/post-source.ts";
import { postUrl } from "../src/lib/urls.ts";
import { readSiteContractFixture } from "./helpers/site-contract-fixture.ts";

const rootDir = process.cwd();
const fixture = readSiteContractFixture(rootDir);

function readPost(id: string) {
  const sourcePath = path.join(rootDir, "src", "content", "blog", `${id}.md`);
  const source = fs.readFileSync(sourcePath, "utf8");
  const parsed = parsePostSource(source);
  return { sourcePath, ...parsed };
}

test("every post ID maps to its content file, URL, and contract display date", () => {
  const entries = Object.entries(fixture.posts);

  assert.equal(entries.length, 6);
  assert.equal(
    fs
      .readdirSync(path.join(rootDir, "src", "content", "blog"))
      .filter((file) => file.endsWith(".md")).length,
    6,
  );

  for (const [id, expected] of entries) {
    assert.ok(!id.includes("/") && !id.includes(":"), `${id} should be a clean slug`);
    assert.equal(postUrl(id), expected.url, `unexpected URL for ${id}`);
    assert.ok(
      fs.existsSync(path.join(rootDir, "src", "content", "blog", `${id}.md`)),
      `missing content file for ${id}`,
    );

    const { data, body } = readPost(id);
    assert.ok(body.length > 0, `${id} should have a body`);
    const parsed = postSchema.parse(data);

    assert.equal(formatIsoDate(parsed.date), expected.date, `unexpected ISO date for ${id}`);
    assert.equal(
      formatPostDate(parsed.date, "long"),
      expected.displayDate,
      `unexpected display date for ${id}`,
    );
    assert.ok(Array.isArray(parsed.tags), `${id} should have a tag list`);
  }
});

test("short dates use the site date format", () => {
  const date = postSchema.parse({ title: "Example", date: "2016-04-06T00:00:00Z" }).date;

  assert.equal(formatIsoDate(date), "2016-04-06");
  assert.equal(formatPostDate(date, "long"), "Wednesday. April 06, 2016");
  assert.equal(formatPostDate(date, "short"), "Apr 06 2016");
});

test("explicit UTC dates parse identically in every host timezone", () => {
  const script = `import { postSchema } from "./src/lib/post-schema.ts"; console.log(postSchema.parse({ title: "Example", date: "2020-01-01T12:00:00.000Z" }).date.toISOString());`;

  for (const timezone of ["UTC", "America/Los_Angeles", "Asia/Tokyo"]) {
    const output = execFileSync(
      process.execPath,
      ["--import", "tsx", "--input-type=module", "-e", script],
      { cwd: rootDir, env: { ...process.env, TZ: timezone }, encoding: "utf8" },
    ).trim();
    assert.equal(output, "2020-01-01T12:00:00.000Z", `unexpected parse in ${timezone}`);
  }
});

test("post schema applies defaults and rejects invalid front matter", () => {
  const minimal = postSchema.parse({
    title: "Example",
    date: "2020-01-01T12:00:00Z",
  });

  assert.equal(minimal.description, "");
  assert.deepEqual(minimal.tags, []);
  assert.deepEqual(minimal.category, []);
  for (const flag of [
    "archived",
    "unlisted",
    "noindex",
    "blog",
    "projects",
    "star",
    "mermaid",
    "headerImage",
  ] as const) {
    assert.equal(minimal[flag], false, `${flag} should default to false`);
  }

  assert.throws(
    () => postSchema.parse({ title: "Example", date: "2020-01-01T12:00:00Z", unknown: true }),
    /unrecognized key/i,
  );
  assert.throws(() => postSchema.parse({ date: "2020-01-01T12:00:00Z" }));
  assert.throws(() => postSchema.parse({ title: "Example" }));
  assert.throws(() =>
    postSchema.parse({ title: "Example", date: "2020-01-01T12:00:00Z", readingTime: 0 }),
  );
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
