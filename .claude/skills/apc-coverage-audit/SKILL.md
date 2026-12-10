---
name: apc-coverage-audit
description: Find what no test of APC Universal Repair checks yet - compare the coverage map, the API routes, the screens and the coverage reports - and propose each gap as a test in the cheapest layer, then as a task. Use when the user asks what to test next, where coverage is missing, for a test gap analysis or a QA audit of APC.
---

# Auditing APC's test coverage

Sources of truth: `docs/testing.md` "Coverage map", "Code coverage" and "Writing tests with Playwright's agents", AGENTS.md "Testing" and "Bugs" (a test goes in the cheapest layer that catches its defect). This skill reads and proposes; it writes no test until the user picks a gap.

## 1. Gather what is tested

- **E2E:** the coverage map's tables, by area (`@auth`, `@dashboard`, `@inventory`, `@catalog`, `@notifications`, `@setup`).
- **Unit and component:** `pnpm test:coverage`, then each package's table and `coverage/lcov-report/index.html` (web and phone) for the files and lines no test runs.
- **Routes:** `API_ROUTES` in `packages/domain/src/platform/api/apiRoutes.ts`, against the API's tests (`apps/api/src/**/*.test.ts`, `*.db-test.ts`).

## 2. Gather what exists

- The screens and flows: `apps/web/src/features/<area>/`, `apps/mobile/src/features/<area>/`, the desktop's (`apps/desktop/src/`).
- The behaviors a user relies on: each epic's closed tasks and their `### Acceptance criteria` (`gh api "repos/ChrisCamilo/apc-universal-repair/issues/<epic>/sub_issues?per_page=100"`), the release notes in `docs/releases/`, the QA page's risks (`docs/site/qa.html`).
- What the app does on its edges: the four styles and both modes, the minimum sizes, English, offline and sync, an expired session, an empty list, a refusal from the API.

## 3. List the gaps

A gap is a behavior a user relies on that no test checks, or a file with logic and low coverage. For each, give:

| Field | What |
|---|---|
| Behavior | What the user does or sees, in a line |
| Risk | What breaks if it regresses, and the severity it would have (AGENTS.md "Bugs") |
| Layer | The cheapest that catches it: shared or API test, then component or mobile test, then E2E; E2E only for a flow across screens |
| Where | The spec, test file or feature it joins (`inventory-form.spec.ts`, `Button.test.tsx`) |

Order them by risk. Leave out what the coverage map already lists, what only a person on a real device can check (the QA page's exploratory charters), and a high share that isn't backed by assertions: say so instead of counting it as covered.

To explore a web screen for E2E gaps, ask for the `playwright-test-planner` agent on the demo or on a server this session started (never a port 3333 it didn't start); its plan in `apps/web/specs/` is kept only with the tests made from it.

## 4. Turn them into work

Show the list to the user. For the gaps they pick, draft one task per area or screen with the apc-task skill (epic EP-15 `qa`, label `qa`), its `### Tests` naming the files from the table. Write the tests with the apc-test skill; each Playwright test kept gets its row in the coverage map, in English and Portuguese.
