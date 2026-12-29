# Investor Marketplace

Investor Marketplace helps Maya review a batch of property listings and identify three fix-and-flip or buy-and-hold leads worth investigating.

## Getting started

Use Node.js 24 LTS and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The development-only theme preview is at `/#/dev/theme`. Shared theme values are in [theme.css](src/styles/theme.css).

## Checks

```sh
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

Install Playwright Chromium once before running the desktop and mobile browser smoke tests. The test command builds and previews the production app automatically.

```sh
npx playwright install chromium
npm run test:e2e
```

Use `npm run test:watch` for focused work and `npm run format` to format project source and tooling configuration.

## Project status

The scaffold includes Browse and Shortlist routes, unknown-route recovery, shared theme tokens, and test tooling. The bundled catalog adapter validates all 30 source listings and is ready for the financial engine. See the [delivery roadmap](ROADMAP.md) for dependencies and test gates, and the [implementation plan](PLAN.md) for formulas, assumptions, limitations, and release scope.

The original brief and the two synthetic datasets are preserved in the repository. See the [dataset audit](DATA_REPORT.md) and [architecture](ARCHITECTURE.md) for the foundation and planned boundaries.
