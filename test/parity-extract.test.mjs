import test from "node:test";
import assert from "node:assert/strict";
import { extractRssEntries } from "../scripts/lib/parity-extract.mjs";

test("RSS extraction strips HTML after decoding XML entities", () => {
  const rss = `<?xml version="1.0"?>
<rss><channel><item>
  <title>Hello &amp; world</title>
  <description>&lt;p&gt;Hello &amp;amp; world&lt;/p&gt;</description>
  <pubDate>Mon, 28 Dec 2026 10:00:00 +0000</pubDate>
  <link>https://aallam.com/example/</link>
  <guid>https://aallam.com/example/</guid>
</item></channel></rss>`;

  const [entry] = extractRssEntries(rss);

  assert.equal(entry.description, "Hello & world");
  assert.equal(entry.title, "Hello & world");
});
