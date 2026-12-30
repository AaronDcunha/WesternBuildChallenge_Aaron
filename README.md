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

Browse and Deal Detail use all 30 listings in the bundled synthetic catalog. Switch between Flip and Hold, search by location or address, and filter by Max estimated cost or minimum return. The active scenario and assumptions drive the rankings, filters, and Deal Detail breakdown. Browse links carry the applied search, filters, sort, and strategy. A shared link uses the recipient’s assumptions.

Use **Save to shortlist** on Browse or Deal Detail. The Shortlist shows the most recently saved property first and the navigation displays the saved count. The shortlist persists in the same browser profile and site origin. Pending properties stay saved and missing properties remain removable. If storage is unavailable, a notice explains that recent changes may be limited to the current tab.

Select two or three saved properties to compare costs, returns, and risk flags. Comparison charts show Flip profit in dollars or Hold net yield in percent. Deal Detail lets you vary repairs and either resale price or monthly rent, with an exact values table next to the chart.

## Screening assumptions

Use **Edit assumptions** on Browse, Deal Detail, or an active comparison. Defaults are 3% buyer closing costs, 6% seller transaction costs, $750 in monthly flip carrying costs for six months, 5% rental vacancy, and operating expenses at 35% of base scheduled rent. Apply saves the profile and the strategy preference to this browser. Refreshing starts the scenario at Base and clears compare selections.

Flip return on cost is net sale proceeds after selling costs minus project cost, divided by project cost. Project cost includes asking price, buyer closing costs, initial repairs, and carrying costs. Hold net yield on cost is annual rent after vacancy and operating expenses divided by asking price, buyer closing costs, and initial repairs. These estimates exclude financing and income taxes. Hold uses the listing repairs as a rental-ready proxy and assumes duplex rent covers the full property.

**Repairs +20%** changes only the repair estimate. **Combined Downside** also reduces Flip resale by 5% or Hold rent by 10%, with operating expense dollars tied to the original rent estimate. While Browse is set to Base, Detail and comparison show Combined Downside alongside Base so Maya can see the exposure without changing the Browse screen.

See the [delivery roadmap](ROADMAP.md) for dependencies and test gates, and the [implementation plan](PLAN.md) for formulas, assumptions, limitations, and release scope.

The original brief and the two synthetic datasets are preserved in the repository. See the [dataset audit](DATA_REPORT.md) and [architecture](ARCHITECTURE.md) for the foundation and planned boundaries.
