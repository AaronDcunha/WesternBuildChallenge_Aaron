# Investor Marketplace architecture

The current implementation is a Vite client with React, strict TypeScript, and hash routing. [PLAN.md](PLAN.md) describes the data, financial, catalog, and alert layers planned for later phases.

| Path                     | Current responsibility                                                          |
| ------------------------ | ------------------------------------------------------------------------------- |
| `src/main.tsx`           | Browser bootstrap and hash router.                                              |
| `src/app/`               | App shell, route composition, and navigation tests.                             |
| `src/domain/properties/` | Normalized listings, pure batch validation, and diagnostics.                    |
| `src/domain/finance/`    | Validated screening assumptions, strategy calculations, scenarios, and ranking. |
| `src/data/`              | Loads the bundled JSON through the catalog validation boundary.                 |
| `src/components/ui/`     | Reusable presentation components that accept values through props.              |
| `src/styles/theme.css`   | Shared semantic theme values.                                                   |
| `src/styles/index.css`   | Tailwind integration, token mappings, and document-level styles.                |
| `src/dev/`               | Development-only theme preview.                                                 |
| `tests/`                 | Vitest setup and Playwright tests against the production build.                 |
| `data/`                  | Original synthetic input files.                                                 |

The browser loads the app shell and resolves Browse, Shortlist, or the fallback route through the router. The initial Browse and Shortlist content is scaffolding. Layout and visual tokens can change without affecting navigation. The development preview currently displays the tokens live as `theme.css` changes. Interactive token editing comes with visual refinement.

`loadBundledCatalog()` delegates to `normalizeCatalog(unknown)` and returns listings plus structured diagnostics. The domain validator uses Zod to parse raw JSON fields individually. A listing requires a stable text ID and street address. Optional fields retain a null value and emit a diagnostic when missing or invalid. Financial schemas accept numeric inputs directly, and the listing carries each amount's availability reason into the later calculation layer. Diagnostics use one-based source rows. Repeated normalized rows collapse by ID. Conflicting rows quarantine that ID, and address matches across IDs produce a warning while retaining both properties.

The finance domain takes normalized listings and Zod-validated assumptions. Its evaluator returns unrounded metrics, with an explicit issue when an input is unavailable or the result cannot be represented. Each scenario starts from the source estimates. Ranking takes the caller's filtered batch and evaluates it once per listing before ordering by return, estimated profit or NOI, and stable ID. The integration tests call these entry points with the bundled catalog. B3 will connect them to Browse and Deal Detail.

[marketplace-config.ts](src/domain/marketplace-config.ts) is the code-level source for catalog bounds, assumption ranges, screening defaults, and scenario multipliers. The catalog validator and financial engine share the listing amount ceiling. The catalog validator also uses the configured bathroom count and build-year bounds. The assumptions schema reads its finance bounds from the same file and validates the configured defaults. If defaults or scenarios change, reconcile the worked examples and expected catalog results with the new settings.

TanStack Table, Recharts, and Zustand are included for planned features. Use shadcn/ui primitives when a real workflow calls for their behavior.

See [AGENTS.md](AGENTS.md) for import boundaries, naming, and test conventions.
