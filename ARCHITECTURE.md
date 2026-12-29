# Investor Marketplace architecture

The current implementation is a Vite client with React, strict TypeScript, and hash routing. [PLAN.md](PLAN.md) describes the data, financial, catalog, and alert layers planned for later phases.

| Path                   | Current responsibility                                             |
| ---------------------- | ------------------------------------------------------------------ |
| `src/main.tsx`         | Browser bootstrap and hash router.                                 |
| `src/app/`             | App shell, route composition, and navigation tests.                |
| `src/components/ui/`   | Reusable presentation components that accept values through props. |
| `src/styles/theme.css` | Shared semantic theme values.                                      |
| `src/styles/index.css` | Tailwind integration, token mappings, and document-level styles.   |
| `src/dev/`             | Development-only theme preview.                                    |
| `tests/`               | Vitest setup and Playwright tests against the production build.    |
| `data/`                | Original synthetic input files.                                    |

The browser loads the app shell and resolves Browse, Shortlist, or the fallback route through the router. The initial Browse and Shortlist content is scaffolding. Layout and visual tokens can change without affecting navigation. The development preview currently displays the tokens live as `theme.css` changes. Interactive token editing comes with visual refinement.

TanStack Table, Recharts, and Zustand are included for planned features. Use shadcn/ui primitives when a real workflow calls for their behavior. Add domain calculations and dataset normalization before wiring these dependencies into the routed feature screens.

See [AGENTS.md](AGENTS.md) for import boundaries, naming, and test conventions.
