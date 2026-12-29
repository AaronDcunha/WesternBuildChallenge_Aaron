# Investor Marketplace development conventions

- Follow the active phase in [PLAN.md](PLAN.md). Keep financial calculations, validation, search matching, and ranking independent of React and test them through their public entry points.
- Keep route components focused on layout and feature composition. Organize product behavior under its feature, share genuine UI primitives in `src/components/ui`, and use semantic values from `src/styles/theme.css` for cross-screen styling.
- Use strict TypeScript. Validate external input as `unknown`, handle unavailable fields explicitly, and name numeric inputs with their units. Use sibling-relative imports and `@/` for cross-directory imports within `src`.
- Use PascalCase for React component files and kebab-case for non-component modules. Co-locate Vitest tests as `*.test.ts` or `*.test.tsx` and place Playwright workflows in `tests/e2e`.
- Add a brief comment beside each test or parameterized group explaining what it verifies and why its boundary cases matter. A case with a distinct risk needs its own explanation. Keep table-driven case labels clear enough to identify a failing input.
- For each behavior, enumerate input classes and state transitions, then cover every identified boundary and meaningful interaction. Include missing and invalid inputs, endpoints and nearby values, failures, retries, persistence, ordering ties, and accessibility states where relevant. Use independently calculated financial expectations and add regression tests for newly discovered cases.
- Run lint, format check, typecheck, the relevant tests, and a production build when validating a change. Update user-facing documentation in the same change as setup, formula, or workflow changes.
