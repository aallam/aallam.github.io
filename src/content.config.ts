import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const rawStringList = z.union([z.string(), z.array(z.string())]).nullish();

const flag = z
  .boolean()
  .nullish()
  .transform((value) => value === true);

const optionalString = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined);

const blog = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./_posts" }),
  schema: z
    .object({
      title: z.string(),
      description: z.string().default(""),
      layout: optionalString,
      date: z
        .union([z.string(), z.date()])
        .nullish()
        .transform((value) => value ?? undefined),
      tag: rawStringList,
      tags: rawStringList,
      category: rawStringList,
      image: optionalString,
      archived: flag,
      unlisted: flag,
      noindex: flag,
      blog: flag,
      projects: flag,
      star: flag,
      series: optionalString,
      mermaid: flag,
      headerImage: flag,
      jemoji: optionalString,
      permalink: optionalString,
    })
    .catchall(z.unknown()),
});

/** Content collections loaded by Astro. */
export const collections = { blog };
