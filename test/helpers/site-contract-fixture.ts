import fs from "node:fs";
import path from "node:path";
import type { AtomEntry, HtmlContract, RssEntry } from "./contract-extract.ts";

/** A post entry captured in the site contract fixture. */
export interface SitePostFixture {
  url: string;
  title: string;
  date: string;
  displayDate: string;
}

/** A generated post card captured in the site contract fixture. */
export interface SiteCardFixture {
  imageUrl: string;
  readTimeLabel: string;
}

/** Checked-in contract shared by route, feed, SEO, and card tests. */
export interface SiteContractFixture {
  routes: Record<string, HtmlContract>;
  posts: Record<string, SitePostFixture>;
  feeds: {
    "feed.xml": AtomEntry[];
    "feed-gsoc.xml": RssEntry[];
  };
  sitemap: string[];
  postCards: Record<string, SiteCardFixture>;
  staticFiles: string[];
}

/**
 * Read and type the checked-in site contract fixture.
 *
 * @param rootDir Repository root directory.
 * @returns Parsed site contract fixture.
 */
export function readSiteContractFixture(rootDir: string): SiteContractFixture {
  return JSON.parse(
    fs.readFileSync(path.join(rootDir, "test", "fixtures", "site-contract.json"), "utf8"),
  ) as SiteContractFixture;
}
