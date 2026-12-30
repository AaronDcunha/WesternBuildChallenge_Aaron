# Investor Marketplace architecture

The current implementation is a Vite client with React, strict TypeScript, and hash routing. [PLAN.md](PLAN.md) describes the data, financial, catalog, and alert layers planned for later phases.

| Path                            | Current responsibility                                                         |
| ------------------------------- | ------------------------------------------------------------------------------ |
| `src/main.tsx`                  | Browser bootstrap and hash router.                                             |
| `src/app/`                      | App shell, route composition, and navigation tests.                            |
| `src/domain/properties/`        | Normalized listings, pure batch validation, and diagnostics.                   |
| `src/domain/finance/`           | Validated assumptions, strategy calculations, sensitivity, and ranking.        |
| `src/features/browse/`          | URL query, TanStack row model, filters, and responsive result views.           |
| `src/features/property-detail/` | Listing lookup, scenario breakdown, and sensitivity controls and exact values. |
| `src/features/shortlist/`       | Shared save/remove, saved properties, and comparison rows and selection UI.    |
| `src/features/assumptions/`     | Shared assumptions editor and scenario controls.                               |
| `src/features/deals/`           | Strategy controls, listing summary, and shared financial charts.               |
| `src/state/`                    | Scoped Zustand stores and versioned browser storage validation.                |
| `src/data/`                     | Loads the bundled JSON through the catalog validation boundary.                |
| `src/components/ui/`            | Reusable presentation components that accept values through props.             |
| `src/components/layout/`        | Marketplace shell, navigation, and vertical layout primitives.                 |
| `src/styles/components.css`     | Shared shell, layout, and UI rules backed by theme tokens.                     |
| `src/styles/theme.css`          | Shared semantic theme values.                                                  |
| `src/styles/index.css`          | Tailwind integration, token mappings, and document-level styles.               |
| `src/dev/`                      | Development-only theme preview.                                                |
| `tests/`                        | Vitest setup and Playwright tests against the production build.                |
| `data/`                         | Original synthetic input files.                                                |

The browser loads the app shell and resolves Browse, Property Detail, Shortlist, or the fallback route through the hash router. These screens share the bundled catalog loaded at the app boundary. The development preview currently displays the tokens live as `theme.css` changes. Interactive token editing comes with visual refinement.

`App.tsx` supplies the app title, navigation links, and routed content to `AppShell`. Pages compose shared layout and controls with named options such as stack gap, panel density, and text tone. Adjust global values in `theme.css`, shared component rules in `components.css`, and feature-specific layout in the feature stylesheet. The route files are linted for direct styling props.

`loadBundledCatalog()` delegates to `normalizeCatalog(unknown)` and returns listings plus structured diagnostics. The domain validator uses Zod to parse raw JSON fields individually. A listing requires a stable text ID and street address. Optional fields retain a null value and emit a diagnostic when missing or invalid. Financial schemas accept numeric inputs directly, and the listing carries each amount's availability reason into the later calculation layer. Diagnostics use one-based source rows. Repeated normalized rows collapse by ID. Conflicting rows quarantine that ID, and address matches across IDs produce a warning while retaining both properties.

The finance domain takes normalized listings and Zod-validated assumptions. Its evaluator returns unrounded metrics, with an explicit issue when an input is unavailable or the result cannot be represented. Each scenario starts from the source estimates. The ranker evaluates its batch once per listing before ordering by return, estimated profit or NOI, and stable ID.

Browse starts from the order recommended for the active scenario and assumptions. TanStack applies URL filters and optional column sorting. Removing rows preserves the relative recommended order and recalculates visible rank numbers. Desktop table and mobile cards share the resulting rows and field formatters. Missing costs and returns remain excluded from their respective numeric filters. Detail uses the same evaluator for its Base and stress figures and the current scenario breakdown. The Browse rank remains visible while its original scenario, strategy, and assumptions still match. Scroll restoration is keyed to the browser history entry.

[marketplace-config.ts](src/domain/marketplace-config.ts) is the code-level source for catalog bounds, assumption ranges, screening defaults, and scenario multipliers. The catalog validator and financial engine share the listing amount ceiling. The catalog validator also uses the configured bathroom count and build-year bounds. The assumptions schema reads its finance bounds from the same file and validates the configured defaults. If defaults or scenarios change, reconcile the worked examples and expected catalog results with the new settings.

Two Zustand stores are scoped to the app and hydrated before its routes render. Both use the same versioned browser storage boundary with independent keys and Zod payload validation. The shortlist persists IDs in most-recent-first order and resolves current listing facts and statuses on each render. Screening preferences persist the applied assumptions and default strategy. An explicit URL strategy takes precedence. The selected scenario and compare IDs live in session state. An unsupported storage version is preserved. After a failed initial read, changes stay in memory until reload to protect any unseen data. Failed writes keep the in-memory edits and can retry on the next real change. Tabs keep their own session state and simultaneous writes to the same origin use the most recent write.

Browse and Shortlist share the listing summary, and Browse, Deal Detail, and Shortlist reuse the save/remove control and the screening form. The sensitivity series varies one modeled USD input by calling the finance evaluator for each point. The comparison model prepares chart series and exact values together. Recharts is lazy-loaded for the financial charts, with theme tokens for series colors and exact data available in HTML next to each chart.

See [AGENTS.md](AGENTS.md) for import boundaries, naming, and test conventions.
