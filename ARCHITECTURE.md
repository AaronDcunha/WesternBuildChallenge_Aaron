# Investor Marketplace architecture

The current implementation is a Vite client with React, strict TypeScript, and hash routing. [PLAN.md](PLAN.md) describes the data, financial, catalog, and alert layers planned for later phases.

| Path                     | Current responsibility                                             |
| ------------------------ | ------------------------------------------------------------------ |
| `src/main.tsx`           | Browser bootstrap and hash router.                                 |
| `src/app/`               | App shell, route composition, and navigation tests.                |
| `src/domain/properties/` | Normalized listings, pure batch validation, and diagnostics.       |
| `src/data/`              | Loads the bundled JSON through the catalog validation boundary.    |
| `src/components/ui/`     | Reusable presentation components that accept values through props. |
| `src/styles/theme.css`   | Shared semantic theme values.                                      |
| `src/styles/index.css`   | Tailwind integration, token mappings, and document-level styles.   |
| `src/dev/`               | Development-only theme preview.                                    |
| `tests/`                 | Vitest setup and Playwright tests against the production build.    |
| `data/`                  | Original synthetic input files.                                    |

The browser loads the app shell and resolves Browse, Shortlist, or the fallback route through the router. The initial Browse and Shortlist content is scaffolding. Layout and visual tokens can change without affecting navigation. The development preview currently displays the tokens live as `theme.css` changes. Interactive token editing comes with visual refinement.

`loadBundledCatalog()` delegates to `normalizeCatalog(unknown)` and returns listings plus structured diagnostics. The domain validator uses Zod to parse raw JSON fields individually. A listing requires a stable text ID and street address. Optional fields retain a null value and emit a diagnostic when missing or invalid. Financial schemas accept numeric inputs directly, and the listing carries each amount's availability reason into the later calculation layer. Diagnostics use one-based source rows. Repeated normalized rows collapse by ID. Conflicting rows quarantine that ID, and address matches across IDs produce a warning while retaining both properties.

TanStack Table, Recharts, and Zustand are included for planned features. Use shadcn/ui primitives when a real workflow calls for their behavior. The catalog adapter is verified through its public entry point and will feed the routed screens in B3 after the financial engine lands.

See [AGENTS.md](AGENTS.md) for import boundaries, naming, and test conventions.
