# Investor Marketplace

Investor Marketplace helps Maya review a batch of property listings and identify three fix-and-flip or buy-and-hold leads worth investigating.

## Getting started

Use Node.js 24 LTS and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The development-only theme preview is at `/#/dev/theme`. Shared theme values are in [theme.css](src/styles/theme.css).

The 30 included synthetic listings are available as a sample. For real work, open **My catalog** at `/#/catalog`.

### Private catalog

1. Choose a JSON array or CSV file up to 5 MB. New listings need an `id` and `address`. A JSON update can supply only the existing `id` and the fields to change. Use the [sample JSON](data/properties.json) or [sample CSV](data/properties.csv) for the supported fields.
2. Choose **Add to catalog** to keep the current catalog and shortlist. For matching IDs, choose **Skip existing listings** or **Update existing listings**. Updates apply valid supplied values and preserve omitted, blank, or invalid fields. Listings with different IDs stay separate even at the same address. The preview shows additions, updates, and skipped matches. Choose **Replace catalog** to start from the selected file and start a new shortlist. Download the previous catalog first if you want to keep a copy.
3. Choose **Add listing** or search for a property to edit. Preview the draft, then select **Save listing**. Street address is required. Leave optional values blank when they are unavailable.

With **Add to catalog** and **Update existing listings**, this file updates the repair estimate for `P023` if it exists and adds `MY-031` if that ID is new:

```json
[
  { "id": "P023", "repair_estimate": 22000 },
  { "id": "MY-031", "address": "31 Example Lane", "status": "New" }
]
```

Equivalent rows with the same ID are counted once. Conflicting rows with the same ID in a single file are skipped. The preview subtitle totals file skips and matching catalog IDs skipped under the selected mode. The breakdown shows matching IDs separately. If another tab changes the catalog while the preview is open, select the file again to review it against the latest version.

The browser reads the file and keeps the working catalog in IndexedDB for this site and browser profile. Edits apply to the browser copy. Use **Download catalog as JSON** to back it up or transfer it to another profile. The download contains listing fields and IDs. Shortlist and screening preferences are stored separately. Clearing site data clears the workspace. Imported files and edits are never sent to the host by the app, and there is no account to set up.

Build and preview the static site:

```sh
npm run build
npm run preview
```

For public hosting, deploy only the `dist/` output over HTTPS. The host serves the application and the bundled synthetic sample. Each browser creates its own workspace. See the [hosting decision](DECISIONS.md).

## Checks

```sh
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

Install Playwright Chromium once before running the desktop and mobile browser tests. The test command builds the app and serves its static production output. Tests use isolated browser profiles and synthetic import files.

```sh
npx playwright install chromium
npm run test:e2e
```

Use `npm run test:watch` for focused work and `npm run format` to format project source and tooling configuration.

## Project status

Browse and Deal Detail use the catalog in the current browser. Browse uses cards on phones and a sortable table on wider screens. Search by location or address, set a maximum estimated cost, or open **More filters** for city, property type, and minimum return.

Browse keeps search and investment strategy in view. Open Filters to set the cost cap, status, location, property type, return, or assumptions. Recommended order shows rank in a desktop column or a mobile badge. Profit, net operating income, and returns use green for positive values and red for negative values. Click a row or tap a card to open the property. The bookmark icon saves or removes it directly from Browse.

Selecting a listing opens a detail popup over the current screen. The header shows asking price, status, and bookmark and copy-link actions. The dashboard pairs key figures with valuation sensitivity for resale, rent, or repairs and a Base, Repairs +20%, or Downside comparison. Both charts model the supplied snapshot. Historical prices are unavailable. Check exact values under the chart and open the breakdown, property facts, or assumptions below the dashboard. Use the X, tap outside the popup, press Escape, or go Back to return to the same results and scroll position. A copied listing link opens a standalone detail page using the recipient’s browser catalog. Strategy and assumption changes inside a popup apply to that popup.

Use **Save to shortlist** on Browse or Deal Detail. The shortlist persists for its catalog in the same browser profile and site origin. Pending properties stay saved and missing properties remain removable. An edit preserves the listing ID, so saved properties and open comparisons pick up the saved figures, including in other tabs of the same browser profile.

Select two or three saved properties to compare costs, returns, and risk flags. Comparison charts show Flip profit in dollars or Hold net yield in percent. Deal Detail lets you vary repairs and either resale price or monthly rent, with an exact values table next to the chart.

## Saved searches and alerts

1. Set your filters, strategy, scenario, and assumptions in **Browse**, then choose **Save search**. Give it a name and leave **Alert when a listing newly matches** checked if you want alerts.
2. In **Saved searches**, choose **Run search** to use the saved settings. You can adjust the filters, sort, scenario, or assumptions and choose **Save search changes**. These edits leave your regular Browse settings intact. Use **Edit details** to rename a search or pause and resume alerts.
3. Open **Alerts** to see why a listing newly matched, open its deal using the settings that generated the alert, or mark the alert as read.

Alerts appear when an added or edited listing moves into the match set of an enabled search. Existing matches produce no alerts when you save, edit, or resume a search. Saved searches, alerts, and read state stay in IndexedDB for this browser workspace. Adding to the catalog keeps them. Replacing the catalog starts a fresh workspace. The in-app inbox evaluates changes you make in the app and is available after reload. Catalog JSON downloads contain listings and IDs.

## Screening assumptions

Use **Edit assumptions** on Browse, Deal Detail, or an active comparison. Defaults are 3% buyer closing costs, 6% seller transaction costs, $750 in monthly flip carrying costs for six months, 5% rental vacancy, and operating expenses at 35% of base scheduled rent. Apply saves the profile and the strategy preference to this browser. Refreshing starts the scenario at Base and clears compare selections.

Flip return on cost is net sale proceeds after selling costs minus project cost, divided by project cost. Project cost includes asking price, buyer closing costs, initial repairs, and carrying costs. Hold net yield on cost is annual rent after vacancy and operating expenses divided by asking price, buyer closing costs, and initial repairs. These estimates exclude financing and income taxes. Hold uses the listing repairs as a rental-ready proxy and assumes duplex rent covers the full property.

**Repairs +20%** changes only the repair estimate. **Combined Downside** also reduces Flip resale by 5% or Hold rent by 10%, with operating expense dollars tied to the original rent estimate. While Browse is set to Base, Detail and comparison show Combined Downside alongside Base so Maya can see the exposure without changing the Browse screen.

See the [delivery roadmap](ROADMAP.md) for dependencies and test gates, and the [implementation plan](PLAN.md) for formulas, assumptions, limitations, and release scope.

The original brief and the two synthetic datasets are preserved in the repository. See the [dataset audit](DATA_REPORT.md) and [architecture](ARCHITECTURE.md) for the foundation and planned boundaries. In the development theme preview, use a color picker or enter a six-digit hex value to edit the palette live. Download the palette as CSS to apply it to the shared stylesheet.
