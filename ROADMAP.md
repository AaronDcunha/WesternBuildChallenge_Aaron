# Investor Marketplace delivery roadmap

**Current position.** B0–B4 are complete. B5 Comparison and Sensitivity is ready for review. B6–B9 are planned. The [implementation plan](PLAN.md#1-requirements-and-success-criteria) defines R1–R14 and the [data report](DATA_REPORT.md) records the supplied batch and its limitations.

## Dependencies

An arrow means the preceding block must pass its exit checks before the next block starts. Without parallel work, follow the numbered order. After B3, the shortlist and comparison work can proceed alongside the shared catalog and alerts work. Visual refinement starts after both are functional.

```mermaid
flowchart TD
    B0["B0 · Project foundation"] --> B1["B1 · Catalog validation"]
    B1 --> B2["B2 · Financial engine"]
    B2 --> B3["B3 · Browse and deal detail"]
    B3 --> B4["B4 · Persistent shortlist"]
    B4 --> B5["B5 · Comparison and sensitivity"]
    B3 --> B6["B6 · Shared catalog and listing admin"]
    B6 --> B7["B7 · Saved searches and alerts"]
    B5 --> B8["B8 · Visual refinement"]
    B7 --> B8
    B8 --> B9["B9 · Release verification"]
```

## How a block closes

1. Verify each exit check through the feature's normal entry point. Run the checks below and the block's additional tests.
2. Include brief purpose and edge-case comments in the actual tests or parameterized groups. Cover identified input classes, boundaries and meaningful state transitions. Add regression coverage for newly discovered failures. Use hand-calculated expectations for financial tests.
3. Record the commit or pull request, completed checks, and remaining issues here when closing the block. Resolve failures affecting its exit checks before starting dependent blocks.

```sh
npm run lint
npm run format:check
npm test
npm run build
```

The build includes type checking. For blocks with browser changes, run `npm run test:e2e` on desktop Chromium and its mobile viewport project. Add focused API and database test scripts in B6 and run them for every subsequent change that touches the shared catalog or alerts.

## B0 · Project foundation

**Complete.** Commits `795576d` and `579b8d2` contain the supplied inputs and the runnable React/Vite scaffold, strict TypeScript, shared theme tokens, and Vitest and Playwright tooling. The recorded scaffold checks passed lint, formatting, type checking, the production build, eight Vitest cases, and four desktop/mobile smoke cases. The smoke tests cover direct navigation, reload, history, and the production fallback for the development-only theme route.

## B1 · Catalog validation

**Complete.** Commit `7e90ae8` contains the catalog validator and Zod integration. After switching the field parsers to Zod, 64 validator cases and one adapter integration case passed. The full Vitest run passed 73 cases. The adapter returned 30 unique listings and no diagnostics, with all 540 values matching the supplied CSV. See the [B1 report and reproduction commands](DATA_REPORT.md#b1-validation-report).

**Deliver** a typed normalized listing, Zod schemas for raw listing fields, and a bundled JSON adapter with row and field diagnostics. Preserve source files and stable IDs. Keep valid records usable when part of the input is incomplete.

**Exit checks**

- The actual adapter loads all 30 supplied listings with 30 stable IDs. Its values agree with the CSV audit.
- Unit tests cover blank and null inputs, malformed records, nonpositive prices, legitimate zero repairs, fractional bathrooms, leading-zero ZIPs, unexpected statuses, identical duplicates, conflicting IDs, and an empty or partially valid batch.
- An unavailable financial field reaches the normalized model as unavailable with a reason. Show that it cannot silently turn into a zero input in B2.

## B2 · Financial engine

**Verification.** The 66 finance and catalog-finance cases and the full 140-case Vitest suite passed. The worked Base and stress-scenario calculations and the audited leads for both strategies reconcile with the engine. See the [B2 verification report](DATA_REPORT.md#b2-financial-engine-verification) for results and reproduction commands.

**Deliver** pure Flip and Hold calculations, a Zod schema for proposed assumptions, Base, Repairs +20%, and combined Downside scenarios, and shared strategy ranking rules. Keep formulas independent of React and TanStack. This block delivers the model and its tests for R3 and R5.

**Exit checks**

- Unit tests independently reproduce the [worked examples](PLAN.md#independently-checkable-examples). At base, the fixture shows $41,700 Flip profit and $10,800 annual Hold NOI. The isolated $4,000 repair increase reduces profit to $37,700 and leaves NOI at $10,800.
- Cover break-even, loss, zero and invalid denominators, missing strategy inputs, cost available without ARV or rent, valid zero repairs, assumption limits, nonfinite values, and scenarios that change rank. Verify ordering on unrounded values with deterministic tie-breaks.
- A source-snapshot integration test reproduces the base rank leaders for both strategies and the distinction between eligible and Pending listings.

## B3 · Browse and deal detail

**Verification.** The full Vitest run passed 160 cases, including 20 new B3 cases. All eight Playwright cases passed, including filtering, the Hold breakdown, return navigation, and scroll restoration on desktop and mobile. P024 shows a Base Hold investment of $109,850 and a net yield of 10.36%. Run `npm test -- src/features/browse/browse-query.test.ts tests/integration/browse-flow.test.tsx` for the focused suite and `npm run test:e2e` for the browser suite. Save actions and comparison remain in B4 and B5.

**Deliver** the TanStack Browse row model, search, URL filters and sorting, Flip/Hold selection, Max estimated cost for the Base scenario, desktop table and mobile cards, and detail with cost and return breakdowns. Keep the UI neutral. This block supplies the screening functionality for R1–R3, R6 and the base case of R10.

**Exit checks**

- Integration tests cover combined filters, cost at and just above the ceiling, a computable cost with an unavailable return, null-last sorting in both directions, Pending visibility, and useful empty and unavailable states.
- Desktop and mobile use the same ordered rows. A deep link opens the property, and Back restores the applied Browse controls. Detail figures and their explanatory labels reconcile with the model.
- A browser smoke test exercises Browse → filter → open → Back at both viewport sizes. The timed R1 and R2 checks run at final release.

## B4 · Persistent shortlist

**Verification.** All 181 Vitest cases passed, including 21 new storage and shortlist cases. All 12 desktop/mobile Playwright cases passed. They verify adding three properties, keeping them through strategy and filter changes, reloading and removing a property, and reopening Chromium with the same test profile. Run `npm test -- src/state/shortlist-store.test.ts tests/integration/shortlist-flow.test.tsx` for the focused suite and `npm run test:e2e` for browser coverage.

**Deliver** save and remove from Browse and Detail, a shortlist route, versioned browser persistence validated with Zod, and reconciliation of saved IDs against the catalog. This block completes R4 and makes B5 possible.

**Exit checks**

- Tests cover repeated Save or Remove, an empty shortlist, a missing saved listing, a listing that changes status, invalid stored data and unsupported versions, and blocked or failed storage writes with an in-memory recovery state.
- Browser coverage saves three listings, refreshes and removes one. Verify persistence across reopening the same browser profile and that strategy or filter changes leave saved IDs intact.
- Keep the saved-ID reconciliation checks when B6 connects the shared catalog.

## B5 · Comparison and sensitivity

**Verification.** All 197 Vitest cases and all 16 desktop/mobile Playwright cases passed. The comparison workflow checked three saved deals and verified that listing P023’s Flip profit drops from $82,120 to $78,920 when repairs rise 20%. The same exact figures appear in the sensitivity table. The assumptions workflow checked invalid input, keyboard dismissal and focus, a change to which properties meet the cost cap, and persistence after refresh. The timed decision walkthrough remains a release check.

Run `npm test -- src/domain/finance/sensitivity.test.ts src/features/shortlist/comparison-model.test.ts src/state/screening-store.test.ts tests/integration/comparison-flow.test.tsx` for the focused B5 tests or `npm run test:e2e -- tests/e2e/comparison.spec.ts` for the two B5 browser workflows in both viewports.

**Deliver** comparison for two or three saved properties, the editable assumptions form, Repairs +20% and combined Downside in the interface, and Recharts detail sensitivity and comparison visuals with exact numeric equivalents. This block delivers the decision workflow for R7–R11.

**Exit checks**

- Test selection limits, removal during comparison, unavailable metrics, Apply/Cancel/Reset, invalid draft values, and changes to the modeled-cost filter or ranking when the active scenario changes.
- For both strategies, verify that Repairs +20% changes repairs alone and that chart and table values agree with the finance engine. Cover zero or missing repairs and negative or unavailable outcomes. Check that the combined scenario applies the repair change only once.
- In both browser viewports, compare three saved deals and explain a material difference using the cost, return, or sensitivity values. Exact values must be readable without hover.

## B6 · Shared catalog and listing admin

**Deliver** the hosting and persistence decision for the shared catalog, a seed from the validated dataset, authenticated and authorized publication, and an admin form to add, preview, edit, and publish listings. Validate API payloads with Zod, reuse B1 listing field constraints, and expose stable listing IDs and committed revisions. This block completes R13.

**Exit checks**

- API and persistence integration tests show that valid creates and edits commit atomically, invalid or unauthorized writes fail, and concurrent stale edits cannot overwrite a newer revision.
- An admin can publish a listing. Browse and Detail reflect the shared record. After the shortlist work is integrated, verify that existing saved IDs resolve to the new version and an open comparison recalculates from updated inputs.
- Use test accounts and an isolated test catalog. Verify that seeding can be retried without duplicating listings.

## B7 · Saved searches and alerts

**Deliver** named saved searches, rerun and edit actions, an alert toggle, and a persisted in-app inbox. Save strategy, scenario, filters, and assumptions with each search. Reuse Browse match rules and evaluate new published revisions from B6. This block completes R12.

**Exit checks**

- API and domain tests verify owner isolation, a snapshot that survives unrelated Browse changes, no alerts for existing matches on setup or re-enable, and one alert when a listing newly matches.
- Test edits that remain matching, leave the match set, or re-enter on a later revision, plus publish retries and paused searches. Confirm that replay of the same revision does not create duplicate alerts.
- Browser or integration coverage saves a search, signs Maya out, publishes a qualifying revision as admin, then signs Maya back in. Maya can open the listing from the alert and the read state survives reload.

## B8 · Visual refinement

**Deliver** the final layout and visual treatment on top of working features. Refine the shared theme in one place and complete the development preview’s editing and token export workflow. Keep components movable and reusable. This block completes R14.

**Exit checks**

- Adjust a shared token through the preview and confirm the change carries through representative controls, layout states, and charts. Move a representative feature block without changing its behavior.
- Review keyboard focus, contrast, touch targets, responsive reflow, non-color status cues, chart alternatives, and loading, empty, error, and unavailable states on desktop and mobile.
- Re-run the complete browser suite after layout changes.

## B9 · Release verification

**Deliver** a verified production build, aligned setup and methodology docs, and a recorded pass or fail for every requirement R1–R14. Hosting is a separate release choice. If deployed, run the same core smoke checks on the target origin.

**Exit checks**

- Run all static checks, Vitest, API/database tests, the production build, and desktop/mobile Playwright. Verify sign-in, admin publication, alert delivery, direct listing links, and recovery from storage and data failures.
- Reconcile the supplied batch and published financial examples. Run timed sessions on the supplied 30 listings and a separate batch of roughly 40. Record whether Maya can see where to start within 30 seconds, explain a deal within one minute, and select three defensible leads within ten minutes. A reviewer who finds fewer viable deals should be able to explain why.
- Confirm that README setup, financial assumptions, architecture, and decisions match the actual release. Record any open issues and resolve those affecting calculation accuracy, permissions, alert delivery, or the core journey.
