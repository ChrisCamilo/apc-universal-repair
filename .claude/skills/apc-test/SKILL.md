---
name: apc-test
description: Write, fix or review a test in APC Universal Repair - web component (Vitest), web E2E or demo E2E (Playwright), mobile (Jest), phone E2E (Detox), desktop or API - following its title prefixes, tags, fixtures and locators. Use for any APC test work, including tests made with Playwright's test agents and running the Detox suite on the emulator.
---

# Writing an APC test

Sources of truth: AGENTS.md "Testing" and "Writing tests", CLAUDE.md "Tests made with Playwright's agents", and `docs/testing.md` for running and reports.

## Every test

- A comment right above it: what it checks and why, up to 3 lines.
- Title starts with where it lives: `Web:`, `Mobile:`, `Desktop:`, `API:`, `Shared:`, `Repo:`, also inside a `describe`.
- Runs with reduced motion; a test about motion turns it on for itself.
- Where it goes: a web component's test beside it, in its folder (`apps/web/src/components/Button/Button.test.tsx`), and a screen's beside it in its feature (`apps/web/src/features/inventory/item/`); a mobile test beside its file the same way (`apps/mobile/src/components/Button/Button.test.tsx`, importing `./index`; `apps/mobile/src/features/inventory/item/ItemFormDialog.test.tsx`).

## Playwright (web, demo, desktop)

- `test` and `expect` from `apps/web/e2e/support/fixtures.ts`, starting from the fixtures' state (`signedIn`, `stock`), every API call answered by a stand-in.
- One area tag plus the kind tags that apply, from `TEST_TAGS` in `@apc/domain/test-tags`. A desktop-only screen is tagged `@desktop-only`, not skipped by project name.
- Elements through `apps/web/e2e/locators/<scope>.ts`: `getByRole` with the name, then `getByLabel`, `getByText`, then `getByTestId` for elements with no role or text. No assertions in locator files.
- Generator output: move its locators into those files and drop its step comments. It writes a new `e2e/<scope>-<behavior>.spec.ts`, never over an existing spec.

## Detox (the phone E2E)

`docs/testing.md`, "How the phone E2E run", has the rules for writing one. A run uninstalls the app from its emulator, so use only the tests' AVD (`APC_E2E`, or the one `DETOX_AVD` names), never one with real data.

1. Build the APKs when the app changed, or when the run warns they are old: `pnpm --filter @apc/mobile build:e2e`.
2. Run with `pnpm --filter @apc/mobile test:e2e --screenshots`, never `detox` itself: the script closes the emulator it booted. Add a file, or `-t "<text>"` for one test.
3. Open **every** screenshot in `apps/mobile/artifacts/steps/`, of the tests that passed too, and compare it with its step's title: is what the title says on the screen, and is the rest right (no text cut or covered, no dialog or error over it, the right language, the numbers the test set)?
4. For a failure or a wrong screen, find which is wrong. Do the same by hand, as a user would: if a user gets it wrong too, it is the app, and the fix goes there with a Jest test that failed first; if only the test does, fix the test.
5. A test that passed on a wrong screen also gets the check it lacked.
6. Run again, in this order: the test alone, its file, then the whole suite, looking at the screenshots each time.
7. Check nothing was left open: `adb devices` lists no emulator that wasn't there before.

## A failing test

Fix it, never weaken it: no removed or looser assertion, no `waitForTimeout`, longer timeout, `fixme` or skip. Change an expected value only when the intended behavior changed. When the app is wrong, leave the test failing and report the bug.

## Before running the web E2E

Port 3333 may be the user's installed desktop app with real data. Only use a server this session started; if 3333 is taken by something else, stop and ask.

## Keep it only if it adds coverage

Run it in both projects (`desktop` 1280×720, `mobile` 360×780) and with the whole suite. A plan in `apps/web/specs/` is kept only with its tests.
