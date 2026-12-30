# Investor Marketplace architecture

The app uses React, Vite, strict TypeScript, and hash routing. A static host serves the app and synthetic sample. The browser owns file import, listing edits, and persistence. [PLAN.md](PLAN.md) records the requirements, and [DECISIONS.md](DECISIONS.md) records the hosting choice.

| Path                                                      | Responsibility                                                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/app/`                                                | Route composition and the app boundary for the active workspace.                          |
| `src/domain/properties/`                                  | Listing fields, pure normalization, import parsing, diagnostics, and snapshot validation. |
| `src/domain/finance/`                                     | Assumptions, strategy calculations, sensitivity, and rankings.                            |
| `src/data/`                                               | IndexedDB transactions, sample workspace, and cross-tab snapshot refresh.                 |
| `src/features/catalog/`                                   | Import preview and confirmation, download, searchable inventory, and listing edits.       |
| `src/features/browse/`                                    | Hash query, TanStack row model, filters, and responsive results.                          |
| `src/features/property-detail/` and `src/features/deals/` | Detail breakdown, sensitivity, chart components, and listing summary.                     |
| `src/features/shortlist/`                                 | Save/remove, saved properties, and comparison views.                                      |
| `src/features/assumptions/` and `src/state/`              | Shared scenario controls, Zustand state, and versioned browser preferences.               |
| `src/domain/search/` and `src/features/saved-searches/`   | Shared match rules, saved search snapshots, and the inbox.                                |
| `src/components/` and `src/styles/`                       | Reusable UI, layout components, and theme tokens.                                         |
| `src/dev/`, `tests/`, and `data/`                         | Theme preview, tests, and the original synthetic sources.                                 |

`App.tsx` composes the shell and pages through shared layout and UI components. Use named props for layout and presentation options and semantic values from `theme.css`. Feature-specific styling stays with the feature. See [AGENTS.md](AGENTS.md) for naming, import boundaries, and test conventions.

## Mobile layout and listing navigation

Browse renders cards at narrow widths and a sortable table at wider widths. Both consume the same row model and use the shared shortlist button. Search and strategy are visible, and the filter dialog edits the same applied filter state. The five values in `theme.css` feed semantic text, surface, control, and chart tokens. Keep the application’s component styles unlayered so they take precedence over Tailwind’s layered resets. The public theme preview synchronizes the color pickers and editable hex fields with the in-memory palette. An invalid draft leaves the last valid color applied and blocks export. Leaving the preview restores the stylesheet values.

Listing links keep an ordinary property URL and carry the current in-app location in history state. The router keeps that page mounted behind a native dialog, so dismissing the popup restores the same results, scroll position, and link focus. A direct property URL uses the same header, decision dashboard, and disclosures. Chart components render sensitivity from the domain sampler and scenario comparisons from the same evaluator as the decision figures. The popup keeps its scenario and assumptions local. Saved-search and alert links retain their saved evaluation settings.

Browse extends the property link's click area across each row and card. The bookmark is a separate button above that area. The recommended rank is a desktop column and a mobile badge. A shared result component uses the theme's gain and loss colors for signed outcomes across Browse, Deal Detail, and comparison. Theme Preview labels the five editable palette inputs by their roles and offers Reset to restore the stylesheet defaults.

## Private catalog

A file picker supplies files to the browser’s import parser. `normalizeCatalog(unknown)` uses Zod to validate fields independently and returns normalized rows plus diagnostics. Invalid or absent amounts stay unavailable. Equivalent duplicates collapse by ID, conflicting IDs stay out of the catalog, and duplicate addresses are advisory. Only supported source fields are stored.

The app boundary loads the active workspace from IndexedDB and shares one normalized snapshot across routes. The bundled sample is the starting workspace for an empty browser. The import planner prepares an ID-based merge or a complete replacement and shows the counts before saving. A merge can skip matching IDs or patch only their valid supplied fields. A replacement assigns a new workspace ID and shortlist. A merge keeps the workspace ID and advances the revision of changed listings. IndexedDB validates the expected version and writes in one transaction. BroadcastChannel sends a change notification so other tabs read the committed snapshot from the browser database.

The catalog feature previews the same pure import plan it sends to storage. The plan separates rows rejected or collapsed within the file from existing IDs skipped during the merge. The preview subtitle adds both counts, and the merge breakdown shows skipped matches. Equivalent updates are omitted, so an import with no effective changes writes no revision and broadcasts no catalog change.

The public build blocks runtime connection requests and form submissions. Export creates a local JSON download of current listing fields and IDs. Browse query state and deep links use URL fragments. Private searches and listing IDs may appear in a copied URL fragment. The catalog itself is stored by site origin and browser profile.

## Screening

The finance domain evaluates a normalized listing with validated assumptions and a scenario. It returns unrounded metrics and explicit reasons for unavailable figures. The ranker orders eligible listings by strategy return, profit or NOI, then stable ID. Browse feeds those results through TanStack’s filters and optional column sorting before rendering table and cards. A Browse rank on Deal Detail is tied to the catalog revision, scenario, strategy, and assumptions. The same evaluator feeds the exact numbers and lazy-loaded Recharts visuals.

[marketplace-config.ts](src/domain/marketplace-config.ts) owns source bounds, finance defaults, ranges, and stress multipliers. Browser-local preferences and shortlist state use Zustand with versioned storage. The shortlist persists listing IDs per catalog, and applied assumptions persist per browser and site. Compare selections and the active scenario belong to the current session.

## Saved searches and alerts

Browse and alerts use the same pure match predicate. A saved search stores its complete Browse criteria, including sort for reruns, and its own strategy, scenario, and assumption snapshot. Browse reruns use the saved ID in the URL fragment. Unsaved revisions stay in that history entry. A separate search revision protects against concurrent edits.

The browser checks affected listings before and after each successful local catalog change. A transition into an enabled match set adds one alert per search, listing ID, and listing revision. Alerts retain their triggering settings and read marker. The catalog write and alert append share one IndexedDB transaction, so a successful change survives reload with its alerts. A workspace version advances for search and alert writes, and the catalog revision advances for listing changes. Tabs use the workspace version to adopt updates in order. The database upgrade retains older catalog rows and shortlist keys.
