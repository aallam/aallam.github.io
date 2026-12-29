import { fileURLToPath } from "node:url";
import type { AstroIntegration, AstroIntegrationLogger } from "astro";
import { generatePostCards } from "../lib/post-card-generator.ts";

/**
 * Generate default social cards for posts before dev and build runs.
 *
 * The repository root comes from Astro's resolved config so the integration
 * does not depend on the location of the config file that imports it.
 *
 * @returns Astro integration that generates and syncs post title cards.
 */
export function postTitleCards(): AstroIntegration {
  let rootDir: string | undefined;

  const generate = (logger: AstroIntegrationLogger) => {
    if (!rootDir) {
      throw new Error("post-title-cards: astro:config:done must run before card generation");
    }

    logger.info("Generating post title cards");
    generatePostCards({ rootDir });
  };

  return {
    name: "post-title-cards",
    hooks: {
      "astro:config:done": ({ config }) => {
        rootDir = fileURLToPath(config.root);
      },
      "astro:server:setup": ({ logger }) => generate(logger),
      "astro:build:start": ({ logger }) => generate(logger),
    },
  };
}
