# DineFlow brand and responsive design update

- Reworked the DineFlow identity around an abstract D + flowing-line symbol. The mark is intentionally category-neutral and works for restaurants, cafes, bakeries, food trucks, grocery and retail counters.
- Updated the shared Logo component so the same mark is used in the marketing header, footer and POS sidebar.
- Updated the main SVG wordmark and browser favicon.
- Regenerated the 192px, 512px and maskable PWA icons from the same favicon mark.
- Added subtle brand hover motion, card glow/hover polish and responsive motion rules. Reduced-motion preferences are respected.
- Preserved existing app routes, POS workflows, Supabase schema and owner contact details.

Build note: typecheck could not complete in this environment because the provided node_modules directory is incomplete (missing type packages). Run `npm ci` then `npm run typecheck` and `npm run build` after extracting.
