---
name: apc-ci-triage
description: Find out why a CI run of APC Universal Repair failed (CI, Desktop, Pages or Android workflow) - download its report, read the trace, tell a flaky test, a stale stand-in, a changed locator, copy or screenshot and a real bug apart - and fix it in the right place. Use when an APC check is red, a test fails on a pull request or main, or the user asks why CI broke.
---

# Triaging a failed APC CI run

Sources of truth: `docs/testing.md` "Reports and traces" and "Keeping the tests up", AGENTS.md "Bugs", and the apc-test skill's rules for a failing test. Never rerun a failed job before knowing what failed.

## 1. Find the failed step

```bash
gh pr checks <n>
gh run view <run-id> --log-failed
```

| Workflow | Job | Failure artifact |
|---|---|---|
| `ci.yml` | `lint-build-test`: licenses, lint, typecheck, build, `test:coverage`, screenshots, web E2E | `coverage`, `screenshots`, `playwright-report` |
| `ci.yml` | `migrations (sqlite / postgresql)`: migrate, `db:check`, seed, `test:db:coverage` | `coverage-db-sqlite`, `coverage-db-postgresql` (the coverage, not the failure) |
| `ci.yml` | `coverage`: adds up the coverage reports | none: the log |
| `desktop.yml` | `smoke` (desktop E2E), `update` (the update test) | `desktop-playwright-report`, `desktop-update-test-data` |
| `pages.yml` | `build` (demo E2E) | `demo-playwright-report` |
| `android.yml` | `e2e` (Detox, by hand and before releases) | `android-e2e-artifacts` |

Download into the scratchpad, never into the repo (the screenshots are the exception, step 3):

```bash
gh run download <run-id> -n playwright-report -D <scratchpad>/report
pnpm --filter @apc/web exec playwright show-report <scratchpad>/report
```

Read the failed test's error, screenshot and trace (`playwright show-trace <trace.zip>`) before touching code.

## 2. Name the cause

| Sign | Cause | Fix |
|---|---|---|
| Passed on a retry, marked flaky (`failOnFlakyTests`) | A wait that races the app | Reproduce with `--repeat-each=20 --workers=4 --trace on`; wait for what the user sees (`toBeVisible`, `toHaveURL`, `expect.poll`) |
| `stand-ins.spec.ts`, `stub-api.spec.ts` or `demoRoutes.test.ts` fails | A route changed and a stand-in didn't | Update the stand-in or its left-out list, as the apc-api-route skill does |
| "element not found" on a style id or a label | The component's file, slot or text changed | Follow the new one in `e2e/locators/<scope>.ts`; read copy from its shared module (`LOGIN_MESSAGES`…) |
| A screenshot test differs or lacks a reference | A base component's look changed | Step 3 if meant; fix the component if not |
| `scripts/playwright-image.mjs` fails | The image tag and the lockfile differ | Change the tag in `ci.yml` and `pages.yml`, as the apc-dependency skill says |
| `licenses:check` fails | A package changed without its notices | `pnpm licenses:write`, as the apc-dependency skill says |
| Fails the same way locally, and the app is what's wrong | A bug | Step 4 |

Run the failing test locally to confirm the cause: in both projects for the web E2E, and only on a port 3333 this session started (the apc-test skill).

## 3. Screenshot references changed on purpose

1. `git rm` the `-linux.png` references that failed; push. CI writes them again with `--update=new` and fails.
2. `gh run download <run-id> -n screenshots -D apps/web` puts each image in place.
3. Look at every new reference and the diff of each changed one before committing: a reference is what the test holds as right. Commit only the `-linux.png` files (`test:` commit).

## 4. The app is wrong

The test stays failing: never loosen an assertion, add a wait or a timeout, skip or `fixme` it. Tell the user what fails and why, and draft a bug issue with its severity (AGENTS.md "Bugs"), created on their yes as the apc-task skill does. The fix is a `fix:` commit with the test that failed before it.

## 5. Report

Say what failed, the cause, the fix and the commit. A flaky step that passed on a rerun with nothing changed is still named, with what made it flaky. Commit and push with the apc-pr skill; rerun only what failed (`gh run rerun <run-id> --failed`) once the cause is fixed or shown to be outside the repo.
