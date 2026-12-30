# Investor Marketplace

Investor Marketplace is a browser-based real estate screening tool. It helps Maya turn a batch of listings into a shortlist of up to three leads worth investigating by comparing the capital required, potential return, and downside for fix-and-flip and buy-and-hold investments. Maya can use the included sample or work with her own catalog, which stays in her browser.

## Getting started

Use Node.js 24 LTS and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. **Theme preview** is available from the navigation in local and public builds. Preview edits apply until you leave the page. Shared theme values are in [theme.css](src/styles/theme.css).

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

## General workflow

1. **Load a batch.** Explore the 30 sample listings or import a JSON or CSV file in **My catalog**.
2. **Screen in Browse.** Choose **Flip** or **Hold**, review the assumptions, and narrow the list by search, estimated cost, location, property type, status, or minimum return. Start with **Recommended** or sort by a specific figure. Browse shows up to 25 matches per page.
3. **Inspect a deal.** Click a row or tap a card to open the property. Check the price, cost, return, and sensitivity chart. Switch to **Scenarios** to compare Base, Repairs +20%, and Combined Downside. The exact-value tables and cost breakdown show what drives each estimate. Close the popup to return to the same results and scroll position.
4. **Save and compare.** Bookmark leads from Browse or the property popup. In **Shortlist**, select two or three properties and compare costs, returns, and risk flags under the same assumptions. Use the comparison to decide which leads warrant further investigation and which inputs to verify.
5. **Keep a search.** Save criteria you expect to reuse and enable alerts for listings that newly match after a local catalog change.

The shortlist stays with the catalog in the same browser profile. A copied property link opens the listing from the catalog available to the person using the link. Changes to strategy or assumptions inside a popup apply to that popup.

## Saved searches and alerts

1. Set your filters, strategy, scenario, and assumptions in **Browse**, then choose **Save search**. Give it a name and leave **Alert when a listing newly matches** checked if you want alerts.
2. In **Saved searches**, choose **Run search** to use the saved settings. You can adjust the filters, sort, scenario, or assumptions and choose **Save search changes**. These edits leave your regular Browse settings intact. Use **Edit details** to rename a search or pause and resume alerts.
3. Open **Alerts** to see why a listing newly matched, open its deal using the settings that generated the alert, or mark the alert as read.

Alerts appear when an added or edited listing moves into the match set of an enabled search. Existing matches produce no alerts when you save, edit, or resume a search. Saved searches, alerts, and read state stay in IndexedDB for this browser workspace. Adding to the catalog keeps them. Replacing the catalog starts a fresh workspace. The in-app inbox evaluates changes you make in the app and is available after reload. Catalog JSON downloads contain listings and IDs.

To remove a saved search, choose **Delete** in **Saved searches** and confirm. This also removes its alerts from the inbox.

## Financial formulas and assumptions

The app models an all-cash purchase at the asking price so listings can be compared before Maya has an offer price or financing terms. All amounts are in USD. Flip returns cover one project. Hold returns describe a stabilized year. Both exclude financing and income taxes. Hold also excludes appreciation and resale proceeds.

### Shared inputs and defaults

| Input                    | Default and rationale                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purchase price           | Asking price is the common starting point across listings.                                                                                             |
| Buyer closing costs      | Asking price × 3%. A configurable allowance includes acquisition costs in both strategies.                                                             |
| Repairs                  | Listing repair estimate × the scenario multiplier. Hold uses the same estimate as a rental-ready proxy because the listing provides one repair budget. |
| Flip carrying costs      | $750 per month × 6 months. Separate settings let Maya test monthly cost and project duration independently.                                            |
| Seller transaction costs | Modeled resale price × 6%. Applying the rate to each scenario's resale price keeps sale costs consistent with proceeds.                                |
| Hold vacancy             | 5% of modeled scheduled rent. This accounts for periods without rent collection.                                                                       |
| Hold operating expenses  | 35% of original annual scheduled rent. Holding these dollars steady when rent falls avoids assuming expenses decline alongside revenue.                |

These defaults are editable screening assumptions. Use **Edit assumptions** in Browse, Deal Detail, or Compare. For duplexes, the model assumes the estimate covers the whole property. Verify that assumption before relying on the result.

### Fix-and-flip

The main measure is return on project cost. It lets Maya compare profit relative to the capital a deal takes.

| Metric                  | Formula                                                               |
| ----------------------- | --------------------------------------------------------------------- |
| Modeled resale price    | Listing after-repair value (ARV) × resale scenario multiplier         |
| Renovation spread       | Modeled resale price − asking price − modeled repairs                 |
| Estimated project cost  | Asking price + buyer closing costs + modeled repairs + carrying costs |
| Net sale proceeds       | Modeled resale price − seller transaction costs                       |
| Estimated profit        | Net sale proceeds − estimated project cost                            |
| Return on cost (%)      | 100 × estimated profit ÷ estimated project cost                       |
| Break-even resale price | Estimated project cost ÷ (1 − seller transaction rate)                |

### Buy-and-hold

The main measure is annual net yield on cost. It accounts for vacancy, operating expenses, and the upfront investment needed to rent the property.

| Metric                            | Formula                                                      |
| --------------------------------- | ------------------------------------------------------------ |
| Modeled monthly rent              | Listing monthly rent estimate × rent scenario multiplier     |
| Annual scheduled rent             | Modeled monthly rent × 12                                    |
| Annual collected rent             | Annual scheduled rent × (1 − vacancy rate)                   |
| Annual operating expenses         | Original monthly rent estimate × 12 × operating expense rate |
| Annual net operating income (NOI) | Annual collected rent − annual operating expenses            |
| Estimated initial investment      | Asking price + buyer closing costs + modeled repairs         |
| Annual net yield on cost (%)      | 100 × annual NOI ÷ estimated initial investment              |
| Gross yield on asking price (%)   | 100 × annual scheduled rent ÷ asking price                   |

### Scenarios, filters, and ranking

- **Base** uses the original estimates. **Repairs +20%** multiplies repairs by 1.20. **Combined Downside** applies the same repair increase and multiplies Flip resale by 0.95 or Hold rent by 0.90. Each scenario starts from the original estimates so applying one never compounds another.
- **Sensitivity** varies one input at a time, sampling 80%, 90%, 100%, 110%, and 120% of the original amount. The chart includes an in-range break-even resale point where available. It plots Flip profit or Hold net yield and uses the same formulas as the dashboard. The inputs are listing snapshots and provide no historical price series.
- **Change from Base** subtracts the Base figure from the scenario figure. Cost change is in dollars, and return change is in percentage points. **Price per sq ft** is asking price divided by reported living area.
- **Max estimated cost** caps total project cost for Flip or initial investment for Hold under the current assumptions and scenario. This gives Maya a budget filter that accounts for more than asking price. The ceiling is inclusive, and an unavailable cost is excluded while a cap is active.
- **Recommended** ranks Active and New listings with a calculable return by highest strategy return, then highest dollar profit or NOI, then listing ID. Pending listings can be viewed through the status filter and stay unranked. Rankings use unrounded values. Missing and invalid inputs leave dependent calculations unavailable. Ratios also require a positive denominator, and genuine modeled losses remain visible.

See the [delivery roadmap](ROADMAP.md) for verification gates and [project decisions](DECISIONS.md) for the reasoning behind the browser-only catalog and snapshot-based alerts.

The original brief and the two synthetic datasets are preserved in the repository. See the [dataset audit](DATA_REPORT.md) and [architecture](ARCHITECTURE.md) for the foundation and planned boundaries. In Theme Preview, use a color picker or enter a six-digit hex value to edit the palette live. Download the palette as CSS to apply it to the shared stylesheet.
