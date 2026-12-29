## [aallam.com](https://aallam.com)

Personal website, built with [Astro](https://astro.build) and TypeScript. Markdown articles live in `src/content/blog/`, and the design system uses modern CSS with custom properties and an editorial theme.

Requirements: Node 24 and `rsvg-convert` from librsvg for generated post title cards.

To run locally:

```
npm install
npm run dev
```

To build:

```
npm run build
```

Astro generates post title cards automatically during `astro dev` and `astro build`.

To run the unit and contract tests (these read `dist`, so build first):

```
npm run test:unit
```

To run strict TypeScript and `.astro` checking:

```
npm run typecheck
```

To build and run all checks:

```
npm run check
```
