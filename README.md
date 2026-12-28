## [aallam.com](https://aallam.com)

Personal website, built with [Astro](https://astro.build) and TypeScript. Markdown articles remain in `_posts/`, and the design system uses Sass with the Indigo-derived editorial theme.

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

To run the unit and parity tests (these read `dist`, so build first):
```
npm run test:unit
```

To run strict TypeScript checking:
```
npm run typecheck
```

To build and run all checks:
```
npm run check
```
