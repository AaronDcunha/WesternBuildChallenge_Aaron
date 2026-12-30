# Investor Marketplace dataset report

## What the files contain

The two files represent one synthetic snapshot of 30 listings. Each has identical headers and record order. All 540 field values matched after parsing the CSV numeric cells. Every JSON record has all 18 keys. There are 30 unique IDs, 30 distinct normalized property addresses, and 27 unique ZIP codes. The snapshot has no blank or null cells and no nonpositive asking prices, ARVs, repair estimates, or rent estimates. Nine listings have fractional bathrooms. The app bundles the JSON as its starting sample. Both files work as import templates. [JSON source](data/properties.json), [CSV source](data/properties.csv).

| Field | Observed data | Use in the app |
| --- | --- | --- |
| `id` | 30 string IDs, P001–P030 | Stable detail links and shortlist keys. |
| `address`, `city`, `state`, `zip` | Street address and seven city/state pairs | Address is the primary card link. Make city/state a filter and ZIP searchable. Preserve ZIP as text. |
| `property_type` | 18 single family, seven townhouses, five duplexes | Optional filter and visible context. Use the duplex flag to prompt a rent-basis check. |
| `beds`, `baths`, `sqft` | 2–5 beds, 1–3 baths, 872–3,165 sq ft | Compact listing or detail facts. Useful context when comparing properties of similar size and type. Preserve half baths. |
| `year_built`, `lot_sqft` | 1955–2014, 4,158–13,485 sq ft | Detail and comparison facts. The data gives no basis to convert age or lot size into an automatic cost adjustment. |
| `list_price` | $94,000–$428,000, median $185,500 | Show on every listing. Use as the source value for an asking-price filter and as the purchase-price proxy in the model. |
| `arv_estimate` | $141,000–$520,000, median $274,000 | Flip detail input for resale proceeds, profit, and downside. Verify against relevant comps before relying on it. |
| `repair_estimate` | $11,000–$70,000, median $30,000 | Detail and comparison input in both strategies. Include once in modeled initial costs. Repairs alone are 9.66%–23.53% of asking price in this batch. |
| `rent_estimate_monthly` | $1,030–$3,900, median $2,405 | Show on Hold rows and in the income calculation. Treat it as a property-level estimate and flag the interpretation for duplexes. |
| `days_listed` | 1–87 days, median 28 | Show as snapshot context in detail. P023 is flagged New at 87 days, so display each field independently. |
| `status` | 17 Active, eight New, five Pending | Use for default eligibility, status filters, and visible status labels. |
| `source` | 10 County Records, nine Partner Feed, six Agent Listing, five Legacy System | Show in detail as provenance. The feed does not identify which source produced each estimate or how it was verified. |

The 30 listings span seven markets. The market counts support a location filter, but samples of two to seven listings per city are too small and synthetic for market-level pricing or investment conclusions.

| Market | Total | Pending | Median asking price in the batch |
| --- | ---: | ---: | ---: |
| Atlanta, GA | 7 | 2 | $153,000 |
| Dallas, TX | 3 | 0 | $147,000 |
| Fort Worth, TX | 6 | 0 | $223,000 |
| Houston, TX | 5 | 2 | $256,000 |
| Indianapolis, IN | 2 | 0 | $254,500 |
| Kansas City, MO | 5 | 1 | $176,000 |
| Memphis, TN | 2 | 0 | $188,500 |

## What helps Maya choose three

The property dashboard uses this snapshot to plot how one input changes the estimated outcome and to compare Base, Repairs +20%, and Combined Downside. It also displays asking price per square foot when the recorded living area is positive. This gives Maya a quick property-level reference while keeping the recommended ranking tied to investment return. See the [financial formulas](README.md#financial-formulas-and-assumptions).

- **Browse.** Put market, asking price, availability, and the active strategy’s figures first. Show Flip return and estimated dollar profit together. Show Hold yield and monthly rent together. Let the user see modeled cost beside the budget control or in detail. Keep address, ZIP, city, and state in search and avoid adding independent controls for every source field.
- **Details and comparison.** Turn inputs into a traceable cost or income breakdown. Show the asking price, calculated cost or investment, repairs, and ARV or rent in matching positions, then display the return and downside delta. A source label, age, and days listed are context to check while investigating a specific property.
- **Return versus dollars.** On the proposed defaults, P023 leads Flip at 51.80% on $158,520 in project cost and $82,120 in profit. P021 is second at 49.62% on $226,170 in project cost and leads in dollars at $112,230. Rate favors capital efficiency. Dollars favor absolute modeled gain and can favor deals that tie up more capital. Show both and offer a dollar sort.
- **Downside.** Five of 25 Active/New listings have a negative base flip profit. Thirteen have a negative profit when repairs rise 20% and resale falls 5%, so eight cross from nonnegative to a loss. P002 goes from $9,860 to −$8,584 under the combined scenario. With repairs alone up 20%, it shows $3,260 in profit. Keeping both scenarios available lets Maya isolate repair exposure before considering multiple risks together. These scenarios have no associated probability.
- **Duplex rent.** P024, a $95,000 duplex with $1,580/month in listed rent, ranks third for Hold at 10.36% under the property-wide rent assumption. P001 is next at 10.31%. If P024's rent basis cannot be verified and its Hold return is withheld, P001 moves into third. This is why the assumption belongs in the list, detail, and comparison experience. The feed has no per-unit rents, rent roll or occupancy. [Documented source assumptions](PLAN.md#documented-assumptions-about-the-source-data).

The inputs can support cost, profit, return on cost, break-even resale, gross rental yield, modeled NOI, and net rental yield on cost. Asking price per square foot is calculable but mixes property types, markets, and conditions, so leave it out of the default ordering. The files contain no closed comps, operating bills, financing terms, dated observations, rent history, repair scope, or verified availability. That limits forecasts, financing metrics, time trends, and any claim about real market value. Treat estimates as screening inputs and use consistent provenance and missing-value labels.

## Decision 1 · Asking price or modeled cost

| Basis | What it limits | Pros | Cons |
| --- | --- | --- | --- |
| Max asking price | Listing price in the feed, used as an offer proxy | Easy to understand, available on every current listing, and stable as Maya changes strategy or assumptions. Fits an offer-size limit. | A property can pass while the estimated project exceeds her capital ceiling. The eventual negotiated price can also differ from the listing. |
| Max modeled cost | Flip: asking price + buyer costs + repairs + carrying. Hold: asking price + buyer costs + initial repairs. | Matches an unlevered commitment limit and surfaces repair-heavy deals that are deceptively cheap to buy. Responds to the chosen strategy and scenario. | Depends on estimates, can change eligibility when assumptions change, and is unavailable if a required input is missing. Financed cash required would depend on loan and reserve terms outside this model. |

| Limit | Asking price | Base Flip project cost | Base Hold initial investment | Downside Flip | Downside Hold |
| --- | ---: | ---: | ---: | ---: | ---: |
| $150,000 | 7 | 2 | 2 | 2 | 2 |
| $200,000 | 16 | 11 | 11 | 9 | 10 |
| $250,000 | 18 | 16 | 16 | 15 | 15 |
| $300,000 | 21 | 18 | 18 | 17 | 18 |

Counts apply to the same 25 Active or New listings with an inclusive ceiling. For example, P021 passes a $200,000 asking-price filter at $189,000. Its base Flip cost is $226,170 and its base Hold investment is $221,670, so it exceeds $200,000 on either modeled basis.

Decision: use one optional **Max estimated cost** and leave the amount unset until Maya enters a ceiling. Show the active strategy, scenario, included costs, assumptions, and resulting count. Keep both asking price and modeled cost visible when evaluating a deal. Actual buyer closing costs vary by transaction. [Budget specification](PLAN.md#max-estimated-cost), [CFPB closing cost overview](https://www.consumerfinance.gov/owning-a-home/prepare/determine-your-down-payment/).

## Decision 3 · Cost defaults and availability

### Editable model defaults

The proposed shared defaults are 3% acquisition costs for both strategies. Flip adds 6% of resale for seller costs and $750/month for six months of carrying. Hold applies 5% vacancy and an operating expense allowance of 35% of base scheduled rent. In a downside rent scenario, keep the expense allowance in dollars fixed to avoid assuming expenses automatically fall with rent. These choices make results comparable and give Maya a starting point with a single place to tune assumptions. They also compress differences in property taxes, insurance, HOA dues, operations, and project duration into broad proxies. Market- or property-specific values would improve comparisons where verified inputs exist, and would require more information, validation, and data entry. The dataset supplies none of those costs. [CFPB homeownership cost breakdown](https://www.consumerfinance.gov/owning-a-home/prepare/figure-out-how-much-you-want-to-spend/), [Fannie Mae definition of net operating income](https://mfguide.fanniemae.com/node/2756).

A separate illustration shows the effect of higher costs with list prices, ARVs, repairs, and scheduled rents held fixed. It uses 4% buyer costs, 8% seller costs, $1,500/month carrying costs for six months, 8% vacancy, and a 45% expense allowance. Negative Flip results increase from **5 to 12 of 25**. P002 goes from **$9,860 profit to a $1,520 loss**. P024’s modeled Hold yield falls from **10.36% to 8.04%**. The illustration is for evaluating the proposed defaults. The product’s separately defined Downside scenario changes repairs and resale or rent. [Financial model and scenarios](PLAN.md#3-financial-model-and-ranking).

Decision: use one editable base profile and show the Base and Downside outcomes side by side in detail and comparison. Consistent assumptions make the initial ranking comparable, and the downside figures help Maya identify which apparent leads deserve a closer check. Separate listing inputs from modeled costs and provide Reset. More granular expense entries become useful when verified cost estimates are available.

### Default status eligibility

| Approach | Pros | Cons |
| --- | --- | --- |
| Rank Active and New by default, offer Pending as an opt-in view | Starts Maya with 25 likely actionable listings and preserves access to five backup leads. Comparisons of current opportunities retain a clear eligibility rule. | Maya can overlook Pending candidates if the control is buried. A “5 Pending” filter count or label makes their presence clear. |
| Show all statuses initially and rank eligible rows above Pending | Reveals the whole batch and gives more visibility to backup leads. | Adds noise to a ten-minute screen and takes space from available deals, especially on mobile. |
| Rank all statuses together | Surfaces high modeled returns for a watchlist or backup-offer workflow. | P022, marked Pending, would take third place in Hold at 10.82%, ahead of Active P024 at 10.36%. Maya could spend one of her three review slots on a deal already under contract. |
| Rank only Active | Uses the most straightforward availability label. | Excludes eight New listings and removes P021 and P023, two of the strongest candidates under the model. |

Decision: rank Active and New for the first screen so Maya’s top results are listings she can investigate now. Display New as a feed label, and let Maya include Pending through a visible filter and keep a saved deal if its status changes. RESO defines Pending as an accepted offer with the listing off market. The synthetic feed provides no formal mapping for New, so treating it as eligible is a documented product choice. A shortlist that can hold more than three supports backups. A comparison limited to two or three keeps it readable on a phone at the cost of requiring a selection when Maya has saved more. [RESO Pending definition](https://dd.reso.org/DD2.1/lookups/StandardStatus/).

## Audit method

Compared the CSV header to the JSON keys and reconciled rows by position and ID, retaining text identifiers and comparing numeric fields as numbers. Checked field presence and positive money inputs, normalized address keys for duplicate detection, and summarized by market, type, source, and availability. Derived figures and counts were calculated from the source snapshot using the proposed plan formulas, with full precision before display rounding. The source files were kept as supplied. [Financial formulas](PLAN.md#3-financial-model-and-ranking).

## B1 validation report

At B1, the bundled JSON adapter returned **30 listings, 30 unique IDs, and zero diagnostics**. The integration test compared all **540 values** against the corresponding CSV rows and confirmed the availability counts of 17 Active, 8 New, and 5 Pending. The current browser importer supports both formats.

After switching the field parsers to Zod, the focused Vitest run passed 65 cases (64 validator cases and one adapter integration case). The full run passed 73 cases. The tests also verify that a blank repair value and a boolean asking price stay unavailable.

The validator keeps an incomplete listing when it has a stable text ID and street address. It preserves zero repairs and zero days listed, fractional baths, and ZIP text including leading zeros. Zero rent is unavailable under the agreed model. A missing or invalid amount stays null with a reason. Unknown statuses remain visible as unknown. Equivalent rows share one ID, conflicts quarantine the ID, and probable address matches across IDs produce diagnostics. Address matching is advisory and uses normalized street, city, and state with unit text kept intact.

The catalog validator reads the listing amount ceiling, bath count ceiling, and build-year range from [marketplace-config.ts](src/domain/marketplace-config.ts). The financial evaluator uses the same listing amount ceiling. The cross-layer integration test checks a price at that ceiling and rejects a price above it.

To reproduce the B1 checks:

```sh
npm test -- src/domain/properties/normalize-catalog.test.ts tests/integration/bundled-catalog.test.ts
npm test
npm run lint
npm run format:check
npm run build
```

The focused run checks the validator’s input boundaries and the bundled adapter against both supplied files. The full Vitest run also checks the existing app shell. The production build includes type checking. [Validator tests](src/domain/properties/normalize-catalog.test.ts), [snapshot integration test](tests/integration/bundled-catalog.test.ts).

## B2 financial engine verification

The worked fixture uses a $100,000 asking price, $20,000 in repairs, $180,000 ARV, and $1,500/month rent. Percentages below are rounded for display. The engine retains the unrounded values.

| Scenario | Flip project cost | Flip profit | Flip return | Hold initial investment | Annual NOI | Annual net yield |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Base | $127,500 | $41,700 | 32.71% | $123,000 | $10,800 | 8.78% |
| Repairs +20% | $131,500 | $37,700 | 28.67% | $127,000 | $10,800 | 8.50% |
| Combined Downside | $131,500 | $29,240 | 22.24% | $127,000 | $9,090 | 7.16% |

On the supplied batch, the Base Flip leaders are P023, P021 and P004. The Base Hold leaders are P021, P004 and P024. Both strategies rank 25 listings and leave the five Pending listings unranked. P022 still has a computed Base Hold yield of 10.82%, ahead of third-ranked Active P024 at 10.36%. An integration test switches only P022’s status to Active and confirms it becomes third. P002’s Flip profit is $9,860 at Base, $3,260 under Repairs +20%, and −$8,584 under combined Downside.

The finance and catalog-finance suite contains 66 cases, and the full Vitest run passed 140. Tests exercise the Zod assumption limits, break-even and loss cases, unavailable inputs, valid zero repairs, overflow, ranking ties, and scenario changes. They also run the real catalog through the evaluator and ranker. To reproduce:

```sh
npm test -- src/domain/finance tests/integration/catalog-finance.test.ts
npm test
npm run lint
npm run format:check
npm run build
```

[Worked example tests](src/domain/finance/evaluate-deal.test.ts), [ranking tests](src/domain/finance/rank-deals.test.ts), [catalog finance integration test](tests/integration/catalog-finance.test.ts).

## B6 browser imports

New listings require a text ID and street address. Replacement uses the file as a complete catalog. Adding retains the existing workspace and shortlist. Add-on imports compare IDs after trimming whitespace. Matching IDs can be skipped or updated from valid supplied fields. A JSON update row can omit the address when its ID already exists. Blank, invalid, and omitted fields preserve the current values, while valid zero repairs can update an estimate. Matching by address remains advisory.

Equivalent repeats inside one file collapse to a single row. Conflicting rows for the same ID are excluded from that import. An unchanged update leaves its listing revision intact. The supplied 30-record files remain unchanged. [Import workflow](README.md#private-catalog) · [Import tests](src/domain/properties/catalog-import.test.ts)
