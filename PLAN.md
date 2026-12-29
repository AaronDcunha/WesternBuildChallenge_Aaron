# Investor Marketplace implementation plan

Status: Phase 1 scaffold. The source snapshot is committed locally. The runnable app shell, neutral theme, and development checks are available. Data normalization and financial logic are next.

## 1. Requirements and success criteria

Maya needs to turn a batch of roughly 40 listings into three leads for further investigation in ten minutes. She needs to see what drives a return, how much capital the deal takes, and which estimates to verify before spending more time on it. The brief supplies 30 synthetic listings as a starting batch. Its openness is about product design, ranking, comparison, and data quality. See [the brief](01-investor-marketplace.md).

| ID | Priority | Requirement | Acceptance criterion |
| --- | --- | --- | --- |
| R1 | Brief minimum | Browse and narrow listings quickly | On first open, display a ranked list, strategy switch, result count, search, and accessible filters. Search and filters update the same result set on desktop and mobile. In a timed walkthrough, Maya identifies where to start within 30 seconds. |
| R2 | Brief minimum | Explain an individual deal | From any visible listing, one action opens a detail view with the strategy’s headline return, modeled cost, key inputs, rank explanation, and reason for any missing return. In a walkthrough, the reviewer can state what drives the deal and name one input to verify within a minute. |
| R3 | Brief requirement | Model flipping and holding with at least two correct return measures and visible assumptions | Switching strategies changes the metric labels, outputs, and default rank. Flip return on modeled cost and annual net rental yield on cost each trace from the displayed output to the source inputs and assumptions. Results match independent expected values, including negative and unavailable outcomes. |
| R4 | Brief minimum | Persist a shortlist | Save and remove from list and detail. The shortlist and its count update immediately, persist through refresh and browser restart under the same origin and profile, and stay intact when strategy or filters change. |
| R5 | Brief minimum | Test the return calculations | Unit tests reproduce hand-calculated values and cover missing inputs, invalid values, zero and negative outcomes, assumption changes, and rounding. Run the tests as part of the release gate. |
| R6 | Implied by the brief | Earn trust through explainable ordering and usable mobile interaction | Show the active sort and ranking basis, expose availability and estimates, and render incomplete rows with reasons. At narrow viewport widths, browse, open, return, and save with touch and keyboard. Ranking uses the same logic on all screens. |
| R7 | Implied by the brief | Reach a defensible set of three leads | In a batch walkthrough, the reviewer can save three properties and explain one reason and one open question for each within ten minutes. With fewer viable listings, the reviewer can finish with fewer and explain why. |
| R8 | Agreed scope | Compare two or three saved listings side by side | From the shortlist, select two or three properties and read aligned inputs, costs, returns, and risk flags under the same strategy and assumptions. Compare baseline and scenario figures across properties. The comparison works at phone width. The shortlist itself can hold any number. |
| R9 | Agreed scope | Test a 20% increase in repairs | In Detail and Compare, a `Repairs +20%` preset changes only the original repair estimate. Show base and stressed costs and returns with a delta. Assumption changes validate before applying. Keep the separate combined Downside scenario available. |
| R10 | Agreed MVP | Filter by Maximum Modeled Cost | A single optional USD ceiling uses the active strategy and scenario. Browse shows the estimate beside the asking price and explains which costs and assumptions count. Matching costs at the ceiling are included. Rows with unavailable costs are excluded only while a cap is active, and the UI gives the reason. |
| R11 | Agreed MVP | Use visuals to judge sensitivity and compare deals | Detail plots how profit or yield changes as resale or rent varies. Shortlist comparison charts Base and Downside outcomes on a common scale for two or three deals. Both views display exact values in text or a table, support narrow screens, and refresh from the current assumptions. |
| R12 | Agreed expanded scope | Save searches and receive alerts | Save a named search, rerun it, edit its criteria, and control alerts. An admin publication that makes a listing newly match generates an in-app alert even while Maya is away. Existing matches at setup and retries of the same revision produce no new alert. Maya can open the listing and mark the alert read. |
| R13 | Agreed expanded scope | Add and edit listings in an admin view | A signed-in administrator can add a new listing or edit an existing one, preview the change, and publish. Validate on the server, keep IDs stable on edits, reject stale writes, and show the new version in Browse and existing shortlist entries. The server rejects write attempts without the administrator role. |
| R14 | Agreed development requirement | Keep layout and visual style editable | Build the core workflows with reusable components and a neutral baseline. Move feature blocks between page layouts without moving domain logic. Use one theme source and one development preview page to inspect and adjust shared styles for forms, tables, cards, status indicators, and charts. |

The primary journey is **choose a strategy → narrow the batch → inspect promising deals → save leads → compare and settle on three**. Browse opens in Flip on a first visit, with a clear Hold toggle and a visible explanation of the sort. Maya can screen the batch in both modes and keep a mixed-strategy shortlist. Before release, run a timed exercise on the supplied batch and a separate run with roughly 40 records. Record timings and confusion points. Treat these as usability checks rather than benchmarks inferred from automated tests.

The planned release includes comparison, sensitivity, saved searches with in-app alerts, and listing administration. Per-property underwriting overrides, bulk import, export, external alert delivery, live feeds, and generated summaries remain optional.

## 2. Functional screens and design sequencing

Build the functional screens with neutral styles, accessible controls, and basic responsive behavior. The screen descriptions specify information and actions, so page composition and visual treatment can change after the workflow works end to end.

**Browse `/#/`.** The top of the page has Flip and Hold options, the shortlist count, search, and an assumptions action that shows Base or Downside. Search spans address, city, state, and ZIP. Keep city and **Maximum Modeled Cost** readily available, with the cost definition and a link to its assumptions beside the filter. Start without a cap. Put property type and an optional minimum return in additional filters. Start with Active and New listings and show a visible control such as “Show Pending (5).” Keep Pending results out of the ranked sequence and label them when shown. Show active filters, result counts, and an action to reset filters. Combine filter groups with AND and selected values within a group with OR. An explicit minimum return excludes listings with an unavailable return and retains negative values when they meet the threshold. Search and filter updates stay immediate. If a numeric filter is invalid, show the error and keep the last valid setting until it is fixed or cleared.

At desktop width, use a semantic table with a linked address and city, status where it matters, asking price and modeled cost, estimated profit and return for Flip or monthly rent and annual net yield for Hold, plus a Save button. Let users sort relevant columns from their headers and offer the same sort choices in the mobile control. On narrow screens, render the same ordered data as compact cards with the same headline numbers and Save action. Use ordinary links and buttons, clear focus indicators, and labels that carry the same meaning with color disabled. Keep ranking and examples in the product close to the data they explain. Photography, maps, and decorative market summaries would distract from the screening task and the source contains no listing media.

**Property `/#/properties/:id`.** Lead with a strategy label, headline return, modeled investment, and a concise explanation generated from the same inputs used for ranking. Follow with a cost or income breakdown, the base and downside values and their difference, property facts, availability, data source, and estimate caveats. Put the largest decision drivers first. Suggested verification prompts come from facts in the model, such as checking resale comps, obtaining a repair bid, confirming duplex rent basis, or checking taxes and insurance. A back link restores the browse filters, sort, and scroll when returning from Browse. A direct property link also works and offers a way back to Browse. Unknown IDs get a simple recovery page.

**Shortlist `/#/shortlist`.** Show the saved properties independent of browse filters, most recently saved first. Save and remove actions have visible feedback and announce changes to assistive technology. Choose any two or three saved rows to compare on this screen. On desktop, use a metric-by-property table. On phones, use metric sections that stack property values within each section, with consistent property order and names repeated where needed. Match all columns to the same strategy and assumptions and allow switching in place. If a selection falls below two, explain how to complete it. Keep a saved Pending or unavailable listing visible and label its status.

**Saved searches and alerts.** Add “Save search” to Browse. In `/#/saved-searches`, Maya can name a search, rerun it, edit it, turn alerts on or off, and view its criteria, strategy, scenario, and applied assumptions. In `/#/alerts`, show unread and read alerts with the matched search, the listing, and what changed, such as “Modeled cost fell below $200,000.” Let Maya open the listing or rerun the search. The saved search uses its own settings so changes to Maya’s current Browse session leave alert criteria predictable.

**Listing admin `/#/admin/listings`.** Give authorized staff a searchable list and create/edit forms. Show source fields, clearly distinguish required fields from optional estimates, and preview the normalized listing before Publish. A valid partial listing can be published with the same availability and missing-metric labels as the source data. Keep the edit draft after validation or a conflict and let the administrator review and retry against the latest version. Use stable IDs and capture who published each revision and when.

**Assumptions.** Reuse one form in an accessible desktop dialog or mobile sheet with a heading, focus management, Apply, Cancel, and Reset to defaults. Show the active strategy’s inputs first. Edit base assumptions as a batch, show field-level errors, and keep the applied scenario visible near the ranking. In detail and comparison, keep Base and Downside numbers side by side so Maya can see the exposure without changing the browse scenario.

**Decision visuals.** Use Recharts for a sensitivity line in Detail and a grouped bar comparison in Shortlist. Flip Detail shows estimated profit as resale price varies, with the current resale estimate and break-even marked when in range. Hold Detail shows net rental yield as monthly rent varies, with the current estimate marked. Include a repair-cost view for either strategy, with Base and +20% marked and exact cost and return changes beside it. In each sensitivity chart, vary one input and hold the other inputs at the labeled baseline. In Hold keep operating expense dollars tied to the original base rent. Shortlist compares the selected properties’ Base against the selected stress scenario, either Repairs +20% or combined Downside, using Flip profit in dollars or Hold yield in percent. Use one scale for the compared listings, clear scenario labels, and a zero reference when losses are possible. Keep exact values available in the comparison table or text, and show an unavailable state when the inputs are insufficient. On phones, provide room for property labels and keep key values readable without relying on hover.

## 3. Financial model and ranking

Flips earn a one-time resale surplus after purchase, renovation, transaction costs, and carrying costs. Industry gross flipping statistics commonly measure resale versus purchase price and omit rehab and other costs, so they are a different measure from the screen proposed here. Closing costs vary with the transaction and ongoing ownership costs can include taxes, insurance, and association charges. [ATTOM flipping methodology](https://www.attomdata.com/solutions/ai-powered/market-location-analytics/home-flipping/), [CFPB homeownership cost breakdown](https://www.consumerfinance.gov/owning-a-home/prepare/figure-out-how-much-you-want-to-spend/).

Holds earn recurring rental income after vacancies and operating expenses. The proposed denominator is the capital invested at list price plus closing and initial repairs. A cap rate instead relates NOI to property value. Cash-on-cash return needs the cash invested and cash flow after debt service if financed. The dataset has no independent stabilized value or loan terms. Use annual net rental yield on cost and show gross rental yield as supporting context. [NAIC real estate income and cap rate definitions](https://content.naic.org/sites/default/files/capital-markets-primer-commercial-mortgage-loans.pdf#page=9), [Chase cash-on-cash methodology](https://www.jpmorgan.com/insights/real-estate/commercial-term-lending/cash-on-cash-return-cocr-in-real-estate).

The numeric defaults below form a shared, editable screening baseline. Maya can run a whole batch under one set of assumptions and compare deals consistently. Show which inputs are estimates and surface the base and downside together when she opens or compares a deal. Property-specific expenses can replace the proxies when Maya has verified costs. Use USD internally and decimal fractions for rates, displayed as percentages. Calculate with unrounded values and format dollars and percentages for display only. Express changes between yields in percentage points.

| Input | Proposed base value | Interpretation |
| --- | --- | --- |
| Purchase price, ARV, repairs, monthly rent | From the listing | Asking price as offer proxy, ARV as projected gross resale, repairs as one-time initial work, rent as monthly property-level asking estimate for the entire property. |
| Buyer closing costs | 3% of purchase price | Applies to both strategies. |
| Seller transaction costs | 6% of modeled gross resale | Flip only. |
| Carrying costs and duration | $750/month for 6 months | Flip only. Bundle taxes, insurance, utilities and other non-debt carrying costs. Listing age has no role in this assumption. |
| Rental vacancy | 5% of scenario gross scheduled rent | Apply before operating expenses. |
| Rental operating expense allowance | 35% of base annual scheduled rent | Proxy for annual property tax, insurance, HOA, management, and routine maintenance. Hold the resulting expense dollars constant when testing a rent change. |

### Documented assumptions about the source data

| Assumption | Apply it in the model | Show it in the product |
| --- | --- | --- |
| Duplex rent covers the whole property | Use `rent_estimate_monthly` once per duplex. The feed gives one amount for the property and gives no per-unit values, occupancy, or rent roll. | Display “Assumed whole-property rent” on duplex Hold details and comparisons, with a visible verification flag on the browse row. Ask Maya to confirm which units the estimate covers. |
| The supplied repair estimate stands in for initial rental-ready work | Include `repair_estimate` once in Hold’s initial investment. It may reflect renovation for resale and differ from the actual work needed to rent the property. Ordinary ongoing maintenance remains in the operating expense allowance. | Label it “Initial repairs · listing estimate” in the cost breakdown. Ask Maya to verify the rental-ready scope and budget before relying on the yield. |

These are prototype interpretations of fields in a synthetic dataset. Keep them visible under Hold assumptions and next to the affected inputs. If a real feed cannot establish the basis of a duplex rent estimate, mark the dependent Hold return unavailable until the rent basis is verified or a verified whole-property amount is provided.

### Flip calculations

- Renovation spread (USD) = gross resale − price − repair costs. Display as a bridge to the full profit calculation.
- Project cost (USD) = price + price × buyer closing rate + repairs + monthly carrying cost × months.
- Net sale proceeds (USD) = gross resale × (1 − seller transaction rate).
- Estimated flip profit (USD) = net sale proceeds − project cost.
- Flip return on cost (%) = 100 × estimated flip profit ÷ project cost, per project.
- Break-even resale price (USD) = project cost ÷ (1 − seller transaction rate), useful in the detail breakdown.

Flip is unlevered and pre-income-tax. The estimate excludes financing, opportunity cost, and contingency beyond the selected scenario or costs included in the inputs. Display the modeled duration beside the return. An annualized figure would imply a repeatable time horizon and add little to this screening decision.

### Hold calculations

- Annual scheduled rent (USD/year) = 12 × monthly rent for the selected scenario.
- Annual collected rent (USD/year) = annual scheduled rent × (1 − vacancy rate).
- Annual operating expenses (USD/year) = 12 × base monthly rent × operating expense rate.
- Modeled NOI (USD/year) = annual collected rent − annual operating expenses.
- Initial investment (USD) = price + price × buyer closing rate + initial repairs.
- Annual net rental yield on cost (%) = 100 × modeled NOI ÷ initial investment.
- Gross rental yield on asking price (%) = 100 × annual scheduled rent ÷ price. Label the denominator and show it as a secondary detail measure.

Hold describes a stabilized, unlevered operating year following initial repairs. The model excludes lease-up timing, financing, income taxes, future capital replacements, appreciation, and sale proceeds. HOA fees and similar expenses are included only through the allowance. See the documented source assumptions above for rental-ready repairs and duplex rent.

### Maximum Modeled Cost

Use one USD ceiling on the active scenario’s Flip **project cost** or Hold **initial investment**. Flip includes asking price as the purchase-price proxy, buyer closing costs, initial repairs, and carrying costs over the modeled hold. Hold includes asking price, buyer closing costs, and initial repairs. The ceiling screens money committed to acquire and prepare the property or complete the flip. Flip selling fees reduce sale proceeds, and recurring rental expenses reduce NOI. Financing, income taxes, and reserves outside the modeled inputs are excluded.

Show the active basis, scenario, and applied cost components near the control. A short explanation can read “Flip · Base: asking price + 3% buyer closing + listing repairs + $750/month for 6 months.” The values reflect applied assumptions. Use the exact cost and an inclusive comparison. If a strategy or assumption change pushes listings across the ceiling, update the count under the new basis while retaining the cap. A listing can still have a valid cost when ARV or rent is unavailable. When cost itself is unavailable, show the count excluded by the cap and explain which inputs are needed. The detail cost breakdown traces every included dollar amount.

### Scenarios, validation and ranking

Use Base, Repairs +20%, and combined Downside scenarios. Repairs +20% uses original listing repairs × 1.20 and keeps resale, rent, vacancy, operating expense inputs and carrying assumptions at their Base values. Combined Downside pairs repairs +20% with resale −5% for Flip or monthly rent −10% for Hold. Each scenario starts from Base so the repair shock is applied once. Seller costs follow scenario resale, rental vacancy follows scenario rent, and operating expense dollars stay tied to base rent. Base buyer and seller cost rates, vacancy, operating expense allowance, flip duration and carrying cost are editable. With a $20,000 estimate the isolated repair shock adds $4,000 to Flip project cost and Hold initial investment, reduces Flip profit by $4,000, and leaves Hold NOI unchanged while reducing its yield for positive NOI. Show negative profit or yield with a visible sign and a corresponding label.

Validate draft numbers at the form boundary and validate assumptions again when hydrating storage. Require finite, nonnegative dollar amounts and whole positive months. Require seller transaction rates below 100% so break-even remains well-defined. Allow zero for legitimate cost assumptions, and allow vacancy up to 100%. Decide practical maximum dollar and month values when implementing the input validators. Denominators must be positive and every output finite. A missing input disables only its dependent calculations. Show a reason such as “Monthly rent unavailable.”

Filter the browse batch first. Among Active and New listings with a valid strategy metric, rank Flip by descending unrounded flip return on cost, then descending profit, then ID. Rank Hold by descending unrounded annual net rental yield on cost, then descending modeled annual NOI, then ID. Rank positions refer to the currently filtered eligible set and apply to the active scenario. Display a simple explanation, such as “Sorted by annual net rental yield on cost, including modeled vacancy and expenses.” Show estimated profit or NOI alongside a rate to avoid favoring a high percentage without capital or dollar context. Keep negative but valid results in the ordering. Under the recommended sort, selected Pending or other ineligible listings with a computable return follow the ranked results, then incomplete listings. Alternate sorts such as asking price or profit change display order, explain the selected order, and suppress rank numbers. Unavailable values are last in either direction for these sorts, with ID as the final tie-breaker. Avoid selecting a minimum acceptable return for Maya.

### Independently checkable examples

Use a test fixture with price $100,000, repairs $20,000, ARV $180,000, and rent $1,500/month. Under the defaults:

| Example | Expected values |
| --- | --- |
| Flip base | $60,000 renovation spread, $127,500 project cost, $169,200 net sale proceeds, $41,700 profit, 32.71% return on cost, $135,638.30 break-even resale. |
| Flip downside | $171,000 gross resale, $131,500 project cost, $160,740 net sale proceeds, $29,240 profit, 22.24% return on cost. |
| Hold base | $18,000 scheduled annual rent, $17,100 collected, $6,300 operating expenses, $10,800 NOI, $123,000 initial investment, 8.78% net yield on cost and 18.00% gross yield on price. |
| Hold downside | $16,200 scheduled annual rent, $15,390 collected, $6,300 operating expenses, $9,090 NOI, $127,000 initial investment, 7.16% net yield on cost. |

Applying the proposed defaults to the supplied data gives Flip leaders P023, P021, and P004 and Hold leaders P021, P004, and P024 among the 25 default-eligible listings. P023 has a higher flip return on cost than P021 despite producing less modeled profit ($82,120 versus $112,230). P024 is a duplex, so its place in the Hold results makes the rent verification flag actionable. P021’s gross rent yield on asking price is 24.38% versus a modeled net rental yield on cost of 12.47%. P002’s modeled flip profit falls from $9,860 to a loss of $8,584 in the downside scenario. Build one integration check against the source snapshot and keep most calculation and ranking tests on small, independent fixtures.

## 4. Dataset audit and handling

Inspected both [JSON](data/properties.json) and [CSV](data/properties.csv). Both contain 30 records with the same 18 fields in the same order. A row-by-row comparison matched all values after parsing CSV numeric fields. There are no blank or null fields, duplicate IDs or addresses, or nonpositive prices, ARVs, rents or repair estimates in the source snapshot. The seven markets are Atlanta, Dallas, Fort Worth, Houston, Indianapolis, Kansas City, and Memphis. Property types are 18 single family, seven townhouses and five duplexes.

See the [dataset report](DATA_REPORT.md) for market counts, field placement, the effect of budget definitions and status eligibility on screening, scenario evidence, and cost-default tradeoffs.

| Field(s) | Representation and observed values |
| --- | --- |
| `id`, `address`, `city`, `state`, `zip` | JSON strings. Keep ZIP as text, including leading zeros in future input. IDs P001–P030 identify the source rows. Five states, seven cities and 27 distinct ZIPs. |
| `property_type`, `status`, `source` | JSON strings. Status is Active (17), New (8), or Pending (5). Source is Agent Listing, County Records, Legacy System, or Partner Feed. |
| `beds`, `baths` | Beds are integer counts (2–5). Baths (1–3) can be fractional. |
| `sqft`, `lot_sqft`, `year_built`, `days_listed` | Integers. Living area 872–3,165 sq ft, lot 4,158–13,485 sq ft, built 1955–2014, listed 1–87 days. |
| `list_price`, `arv_estimate`, `repair_estimate`, `rent_estimate_monthly` | JSON numbers. Price $94,000–$428,000, ARV $141,000–$520,000, repairs $11,000–$70,000, rent $1,030–$3,900/month. |

New spans 2 to 87 days listed, so use it as a feed status without deriving freshness from it. Five listings are Pending, including P022, which would beat P024 on base Hold yield if ranked. Include Active and New by default. Offer a status filter for Pending and future statuses, make them browsable when selected, and preserve them on the shortlist with an availability label. Before modeled transaction and carrying costs, P010 and P014 already have negative renovation spreads (−$22,000 and −$24,000). After costs, five default-eligible listings have negative base Flip profit. Keep those signals in the dataset.

The data is sufficient for a static screening prototype. It has no verified rents, rent basis by unit, property-specific operating costs or reserve budgets, financing, listing timestamps or contact details, valuation confidence, or repair scope. Days listed is a snapshot value. Label the batch as synthetic and the financial amounts as modeled. Without timestamps, the product cannot infer a weekly feed, price changes, or current availability. Use JSON as the runtime source and retain CSV as a supplied reference. No source edits are needed. Record any later data correction, synthetic field, ingestion change, or fixture-only mutation in the appropriate documentation. Fixture data belongs with tests.

| Condition | Code and UI response |
| --- | --- |
| Missing or malformed optional field | Parse input as unknown at the boundary. Use explicit null plus a missing or invalid reason where a metric depends on it. Keep other facts and valid strategy returns visible. Never coerce empty text or null to a financial zero. |
| Zero or negative input | Repairs and days listed may validly be zero. Purchase price and ARV must be positive. Treat an explicit zero rent estimate as unavailable for screening until the source contract distinguishes missing data from verified zero rental income. Show the input issue. Negative modeled output remains valid. |
| Extreme estimates or overflow | Accept finite values within supported numeric bounds. Flag plausible but unusual returns for review when a clear rule is documented. Mark unsupported numeric magnitudes unavailable. Check derived values for overflow and protect every division. |
| Duplicate, missing identity or schema drift | Require a stable ID and enough identity to safely display a listing. Collapse identical duplicates by ID. Quarantine conflicting rows for the same ID instead of selecting one arbitrarily. Report possible address duplicates with different IDs and avoid auto-merging distinct units. Carry parser diagnostics and keep usable rows. |
| Empty or invalid batch | Show a distinct data-unavailable state. Preserve saved IDs, expose unavailable saved entries, and allow the user to remove them. Never silently attach an old saved ID to a different property. |
| Conflicting filters, invalid query or no results | Decode URL input as untrusted, normalize unsupported values, retain valid criteria, and provide a reset action. Show the active filters on empty results and offer to clear them. A legitimate empty shortlist has a link back to Browse. |
| Storage blocked, full, corrupted or newer than supported | Validate each persisted section before use. Recover valid sections independently where possible. Use working in-memory state when writes fail, with a brief status that persistence is unavailable. Preserve an unknown newer payload and avoid writing over it. |
| Updates and stale links | Use ID-based joins. Keep saved properties visible after status changes and show a placeholder for removed entries. Announce ranking updates without moving focus. Test Back, reload, invalid property links and filters restored from the URL. |

## 5. Technical architecture

Use **React, Vite, strict TypeScript, Tailwind CSS, Vitest, React Testing Library, and a small Playwright smoke suite**. Adopt individual shadcn/ui components where their behavior saves work, such as a dialog or sheet. Use native form and table markup for the simpler controls. Use responsive layouts and readable number columns with tabular numerals. Aim for WCAG 2.2 AA. [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

Use `src/styles/theme.css` as the sole source for shared semantic tokens, including surfaces, text, borders, type, spacing, radii, focus, financial states, and chart series. Expose those tokens to Tailwind utilities, shadcn primitives, and Recharts. Components choose semantic variants such as warning, selected, or downside. Page layouts own placement and responsive arrangement. Keep legitimate chart sizing and component-specific layout rules local. Add a development-only `/#/dev/theme` page to preview actual shared components and adjust token values with live previews. Let the page export the edited token block for `theme.css`, which remains the versioned source shared by every screen. Build the neutral baseline during scaffolding and use the page for visual refinement after the functional workflows pass.

Use **TanStack Table** for typed Browse columns, controlled filtering and sorting, and the shared client-side row model consumed by the desktop table and mobile cards. URL state owns the applied filters and sort. Inject pure product predicates and comparators into the table adapter, including modeled-cost eligibility, missing values, tie-breakers, and visibility of Pending listings. Derive rank positions from the filtered eligible rows in recommended order. The table and mobile controls update the same sort state. Keep financial evaluation and unit-tested rules independent of the library, with one row-ordering owner. [TanStack Table overview](https://tanstack.com/table/v8/docs/overview), [TanStack Table sorting guide](https://tanstack.com/table/v8/docs/guide/sorting).

Use **Recharts** in Detail and Shortlist Compare. A pure sensitivity helper samples resale for Flip or rent for Hold and calls the same finance evaluator for each point. The comparison bars read from that evaluator’s Base and Downside outputs. Chart components own layout, tooltips and accessible labels. Exact values stay in text or tables. The charts describe modeled outcomes for the current listings and assumptions. [Recharts chart sizing](https://recharts.github.io/en-US/guide/sizes/), [Recharts accessibility guide](https://github.com/recharts/recharts/blob/main/storybook/stories/API/Accessibility.mdx).

Use Zustand for shortlist and shared preferences across screens, with a versioned persistence boundary that validates stored data. Keep Zustand out of calculations and selectors that can receive arguments. React Router with hash routing gives stable links, Back behavior, and direct entry on static hosts. URL parameters own browse search, filters and sort, and an explicit strategy in the URL overrides the stored strategy for that visit. The default strategy preference comes from the store. An explicit change updates both the current route and the preference. Shared URLs carry browsing criteria but use the recipient’s own local assumptions. Keep the active scenario toggle and compare selections as session UI state. Do not persist derived returns, rank, scroll, or form drafts. [Zustand persistence](https://pmndrs.github.io/zustand/reference/integrations/persisting-store-data), [React Router HashRouter](https://reactrouter.com/api/declarative-routers/HashRouter).

Start the screening workflow with bundled JSON behind a narrow listing source boundary. The browser-local shortlist and preferences remain keyed by origin and profile. For administration and saved-search alerts, seed a persistent shared catalog from the validated JSON and switch the existing screens to the shared listing source. Keep one authoritative catalog for Browse, Detail, Compare, and Admin. Vite still builds the client. The expanded scope also needs an authenticated API and persistent storage for listing revisions, saved searches, and notifications. Choose the hosting and data provider when the core workflow is verified. [MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage), [Vite static deployment guide](https://vite.dev/guide/static-deploy.html).

**Catalog updates.** Use a signed-in administrator role on the server for publishing. Reuse the domain validators, generate IDs for new listings, and use a revision check on edits. A successful publish commits validated changes and a revision with author and time. Stable IDs let existing detail links and shortlist entries resolve to the current version.

**Saved-search matching and alert delivery.** Persist each search under its owner with normalized criteria and a snapshot of the strategy, scenario, and assumptions. Use the same pure match rules and finance evaluator as Browse, independent of TanStack and React. On publication, compare the changed listing’s previous and new match state. On a new published listing, previous match state is false. Generate an in-app inbox item for a false-to-true transition on an enabled search, including a reason and a link. Existing matches are the baseline when a search is created, edited, or re-enabled. Deduplicate by search, listing and revision, and apply revisions in catalog order. Ensure publication and evaluation are recoverable together through a transaction or durable event. Maya sees persisted notifications on her next visit even if the listing matched while she was away. Email and push can add delivery channels later.

```text
data/                        Original JSON and CSV
src/
  app/                       Bootstrap, routing, layout, screen composition
  domain/
    properties/              Listing types, validation and diagnostics
    finance/                 Strategy types, defaults, scenarios, calculations and sensitivity
    search/                  Search criteria and pure listing-match rules shared with alerts
  features/
    browse/                  Controls, pure browse rules, TanStack adapter, table and cards
    property-detail/         Deal overview, breakdown, sensitivity chart and source information
    shortlist/               Save controls, shortlist, comparison table and chart
    assumptions/             Editor, validation feedback and scenario controls
    saved-searches/           Save, rerun, edit and control saved searches
    alerts/                   Inbox, unread indicators and listing links
    admin-listings/           Listing creation, editing and publication
  data/                      Seed and shared catalog adapters
  state/                     Zustand store, persisted schema and storage adapter
  components/ui/             Shared accessible UI primitives used across features
  dev/                       Theme and shared component preview page
  lib/                       Shared presentation helpers, e.g. format USD and %
  styles/                    Tailwind entry, theme.css tokens and global styles
server/                      Expanded scope API, authorization, persistence and alert evaluation
tests/
  e2e/                       Browser workflows
  fixtures/                  Small validated and malformed example inputs
README.md                    Setup, user guide and public financial methodology
PLAN.md                      Proposed scope, acceptance criteria and progress
ARCHITECTURE.md              Actual module map, boundaries and conventions
DECISIONS.md                 Significant decisions and why they were made
AGENTS.md                    Approved project rules for coding agents
```

The bootstrap reads the data adapter, which composes the pure property validator with the source file. It supplies normalized records and diagnostics to the routes. A shared finance evaluator takes a normalized listing, strategy, assumptions, and scenario and returns structured results plus missing-input reasons. Browse passes computed rows to its TanStack adapter, which uses the feature’s pure filtering and ordering rules. Details and comparison share the evaluator and formatting conventions, with Recharts consuming prepared values. A route or feature composes the read model from current inputs and calls store actions for saving and preferences. Store IDs in deterministic save order and join against the current inventory on read. The persistence adapter owns parsing, version checking, errors and writes. Start with same-tab ownership and document that simultaneous tabs can overwrite each other’s local changes. Add cross-tab synchronization if the workflow requires it.

## 6. Coding conventions

- Domain code imports only other domain modules or pure utilities where necessary. It has no React, router, browser, fixture, or store dependencies. Data adapters may import domain validators. Features may import shared UI, domain, and scoped state selectors. App routes assemble features. Avoid cross-feature private imports. If a save button is shared, expose it as a deliberate shortlist feature entry point.
- Keep reusable UI components in `components/ui` once a pattern serves multiple features or is a cohesive primitive. Keep business-specific variants in their feature. Split a component when a piece owns a meaningful interaction, runs independently, or has a useful second consumer. Keep page components focused on composition and layout. Prefer composition over configuration-heavy components.
- Give reusable controls and presentation blocks typed inputs and callbacks when they need to move between screens. Keep data fetching, route state, and feature orchestration in the route or feature wrappers. Compose the same field, summary, and state components across Browse, Detail, Compare, and Admin where their behavior matches.
- Use semantic theme tokens and existing component variants for shared visual choices. Put screen-specific placement in the page layout and document exceptions where a value is intrinsic to a component. Review token changes on the development theme page before applying them across screens.
- Extract a hook when it coordinates React state, effects, or shared interactions. Prefer a pure function for math, filtering, parsing and transformation. Add an adapter when crossing a boundary such as browser storage or a raw file. Start with one concrete source and one storage implementation.
- Use PascalCase for components and their module files, camelCase for functions and hooks with a `use` prefix, and kebab-case for ordinary modules such as `flip-return.ts`. Co-locate tests as `*.test.ts` or `*.test.tsx`. Name quantities by meaning and unit, such as `monthlyRentUsd` or `vacancyRate` as a decimal fraction. Use a narrow public entry point where a feature is consumed externally.
- Enable TypeScript strictness and consider `noUncheckedIndexedAccess` from the scaffold. Model strategy and result state with discriminated unions as needed, parse external values as `unknown`, and handle invalid or absent values explicitly. Use type-only imports and justify any exceptional `any` or lint suppression at the line. Use `@/` for cross-directory source imports and relative imports for siblings.
- Configure ESLint for TypeScript and React Hooks, Prettier as formatting owner, and predictable scripts for lint, format check, typecheck, tests and build. Keep package scripts usable on Windows and in CI. Commit the lockfile and document the supported Node version once the tooling versions are chosen.
- Add TSDoc on financial and validation entry points where parameters, units, assumptions, failure reasons and return types need explanation. Document intentional ordering and fallbacks, including tie-breakers and storage recovery. Comments explain decisions or intent. Require tests and methodology updates for formula changes.
- In actual test code, give each test or related parameterized group a brief purpose and edge-case comment. Cover every identified input class, boundary, state transition, and meaningful combination, and add a regression case when a new edge case is found. See `AGENTS.md` for the agreed conventions.

## 7. Test and quality strategy

| Level | Coverage |
| --- | --- |
| Vitest unit | Hand-calculated results for each strategy and scenario, loss and zero-return boundaries, zero-cost inputs, missing ARV or repairs or rent, invalid rates, unsupported values, vacancy of 100%, fractional values, and break-even. Check that sensitivity returns zero profit at break-even and holds other inputs, including Hold expense dollars, fixed. Add a base-to-downside case where positions swap, a primary-metric tie decided by dollars, an exact tie decided by ID, and assertions that rounding never determines order. |
| Vitest domain and adapter tests | JSON shape, normalization, missing and duplicate IDs, duplicate addresses, fractional baths, ZIP leading zeros, valid zero repairs, invalid prices, new statuses, partial batches, persistence migrations, malformed payloads, unknown versions, missing IDs, and write exceptions. Verify the repair-only scenario independently for both strategies, including zero and unavailable repairs. Test that search matching agrees with Browse, scenario assumptions stay fixed for saved searches, and only a newly matching revision triggers an alert. |
| React integration | Search and combined filters, inclusive modeled-cost ceiling and scenario changes, a valid cost with an unavailable return, reset, result counts, status visibility, null-last sorts in both directions, shared TanStack order across table and cards, assumption Apply/Cancel/Reset, unchanged previous values on invalid drafts, explanation text, available vs. unavailable metrics, save/remove feedback, shortlist empty state and compare selection. Check that chart values and missing states agree with the visible numeric summary when assumptions change. |
| Playwright smoke | On desktop and narrow phone viewports, browse → filter → open → back → save across three listings → compare → reload → remove. Include direct detail links, invalid links, storage recovery, keyboard navigation and access to exact chart values without hover. |
| Shared catalog and alert integration | Publish a new matching listing and edit a nonmatch into a match using an authorized admin. Verify Browse, Detail, and existing shortlist references update. Reject invalid inputs, stale writes, and unauthorized publication. Verify owner-only access to saved searches and alerts. Replay publication to check deduplication, exercise paused searches and delivery while Maya is signed out, and verify read state survives sign-in. |
| Manual review | Timed screening and detail tasks, touch targets, focus order and return from dialogs, live announcements, contrast, zoom and reflow, signs and currency formatting, and screenshots at representative widths. Check chart readability and the zero reference for negative outcomes. Check a token change in the preview across actual shared components and reorder a representative layout without changing its behavior. Verify a throttled mobile build and roughly 40 rows with no pagination and no horizontal overflow in core flows. |

Release gate: source audit and model examples reproduced, R1–R14 verified, no unresolved defects that affect financial correctness, alert delivery, permissions, or the core journey, lint/format/typecheck/unit/integration/build and smoke checks green, and docs agree with the app. Treat the timing results as observations and refine the UI if they miss the targets.

## 8. Implementation roadmap

| Phase | Work and dependency | Exit check |
| --- | --- | --- |
| 0. Planning and baseline | Read brief, audit sources, research financial concepts, commit source snapshot and document scope. | Source files are tracked locally. Record the modeled-cost filter, assumptions, availability rules and required libraries before implementing the model. |
| 1. Scaffold | Add React/Vite/TypeScript, Tailwind, scripts, lint/format, test runners, router, neutral theme tokens and a development component preview. | Clean checkout installs, starts and builds. Typecheck, lint and a smoke test run. Shared primitives read the central theme. |
| 2. Data and financial core | Define and normalize the schema, implement assumptions and scenarios, calculate outputs and define ranking order. Depends on the agreed model. | Independent formula fixtures and edge-case tests pass. Sample batch results reconcile; diagnostics handle malformed rows. |
| 3. Core screening UI | Build Browse with TanStack Table, the modeled-cost cap, mobile cards and table, and URL controls. Build details and explanations, shortlist actions and storage. Depends on domain contracts. | R1–R6 and the Base version of R10 pass through the normal entry points. Save, reload and removal work. |
| 4. Finish the decision workflow | Add side-by-side comparison, assumption editing, the isolated Repairs +20% preset, combined Downside, and Recharts sensitivity and comparison visuals. Integrate results through the common finance evaluator. | R7–R11 verified. Maya can compare deals and isolate repair risk before visual refinement. |
| 5. Shared catalog and administration | Seed the persistent catalog, add authenticated publication and the listing editor, then connect the existing screens to the shared catalog. | R13 verified. Admin changes are validated and survive reload, edit conflicts can be resolved, and published revisions reach existing listing links and shortlist entries. |
| 6. Saved searches and alerts | Add saved-search management and matching against catalog revisions. Deliver persistent in-app alerts with read state. | R12 verified. Maya can save a search and receive one alert for a new match published while she is away. |
| 7. Visual refinement and release | Refine the theme centrally and adjust screen composition after the workflows are functioning. Run cross-device, accessibility, performance, failure, and timed checks. Document actual decisions and setup. | R14 and the release gate pass on a production build. If deployed, verify auth, shared catalog changes, direct property links, and alert delivery on the chosen host. |

Phases 1–3 deliver the original screening minimum. Phase 4 completes the comparison and sensitivity workflow, and phases 5–6 add the ongoing catalog and alert workflow. Visual refinement follows the functional work. The planned release includes all four requested features.

## 9. Documentation and decisions to review

| Document | Lifecycle |
| --- | --- |
| `README.md` | Start during scaffolding. Explain the product, local setup and scripts, features, input sourcing, formulas with one worked example, defaults and exclusions. Update in the same change as observable behavior or setup. |
| `PLAN.md` | Keep requirements, acceptance checks, open questions and phase status. Annotate completed items with evidence. Update when scope or sequencing changes. |
| `ARCHITECTURE.md` | Write alongside the first real vertical slice. Describe actual module boundaries, calculation and state flow, route ownership, persistence, convention examples and paths. Update when these change. |
| `DECISIONS.md` | Record date, context, options, decision, tradeoffs, and when to revisit. Start with rank metrics, the rental repair and duplex assumptions, Pending behavior, static hosting, and dependency choices. Log dataset changes with rationale and field impact. |
| `AGENTS.md` | Promote the agreed project conventions after review. Keep a short actionable set of rules for domain purity, feature imports, testing, documentation, and verification commands. Link to Architecture and Decisions for details. |

1. **Ranking and capital.** Rank by strategy-specific rate and show the corresponding dollars and modeled cost. Offer a dollar sort. Use Maximum Modeled Cost as the budget filter because it catches deals that fit an asking-price cap but exceed Maya’s modeled commitment.
2. **Cost assumptions and risk.** Use one editable baseline and make Base and Downside visible together in details and comparison. This gives Maya a consistent screen while exposing deals that deteriorate under stress. Show source estimates and model assumptions where each affects a decision.
3. **Rental repair and duplex rent.** Assume duplex rent is property-wide and use supplied repairs as a proxy for initial rental-ready costs. Both assumptions are visible and flagged for verification.
4. **Availability and comparison.** Rank Active and New first so Maya’s best three can be investigated now. Give Pending a visible opt-in and keep saved candidates if their status changes. Allow backups on the shortlist, with two or three properties in the focused comparison.
5. **Decision visuals.** Use TanStack for consistent desktop and mobile filtering and ordering. Use Recharts to answer how much a deal’s return depends on resale price or rent and which saved deals hold up under downside conditions.
6. **Ongoing intake and alerts.** Start with a bundled catalog, then move to an authenticated shared catalog for listing administration and persisted in-app alerts. The service can detect a newly matching listing while Maya is away. Hosting provider, bulk import, and external alert delivery remain open decisions.
7. **Design sequencing.** Build with a neutral theme and reusable components. Refine the design from the shared token source and use the preview page to check changes against real components after the functional workflows are in place.
