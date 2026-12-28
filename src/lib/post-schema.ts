import { z } from "astro/zod";

const flag = z.boolean().default(false);

/**
 * Front matter contract for one blog post in `src/content/blog/`.
 *
 * Dates must be explicit UTC ISO 8601 values in source files. Unknown fields are rejected so
 * invalid front matter cannot quietly accumulate.
 */
export const postSchema = z
  .object({
    title: z.string().min(1),
    description: z.string().default(""),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    category: z.array(z.string()).default([]),
    image: z.string().optional(),
    archived: flag,
    unlisted: flag,
    noindex: flag,
    blog: flag,
    projects: flag,
    star: flag,
    series: z.string().optional(),
    mermaid: flag,
    headerImage: flag,
    readingTime: z.number().int().positive().optional(),
  })
  .strict();

/** Validated front matter values for one blog post. */
export type PostFrontMatter = z.infer<typeof postSchema>;
