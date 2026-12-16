---
name: apc-qa-numbers
description: Bring APC Universal Repair's test numbers, coverage and CI times up to date from CI's latest runs, in the README's Test strategy (English and Portuguese) and on the QA page (docs/site/qa.html). Use when the user asks to update the APC test counts, coverage, QA numbers or the QA page's figures, or after a pull request that adds many tests.
---

# Updating APC's QA numbers

Every number comes from a CI run linked beside it, never from a local run or a count of files. The README's "Test strategy" / "Estratégia de testes" and the QA page's gauges and layers say the same numbers; keep the two in step.

## 1. Pick the runs

```bash
gh run list --workflow ci.yml --branch main --status success -L 1
gh run list --workflow pages.yml --branch main --status success -L 1
gh run list --workflow desktop.yml --status success -L 5
gh run list --workflow android.yml --event workflow_dispatch --status success -L 1
```

CI and Pages from main's latest green run; Desktop from the latest pull request it ran on fully (the `smoke` job; the `update` job when it ran); the phone E2E from the Android workflow's latest `e2e` job. For CI's time, the latest pull request's CI run (`gh run view <id> --json createdAt,updatedAt`).

## 2. Read the numbers from the logs

```bash
gh run view <run-id> --log | sed -E 's/(\x1b|\^\[)\[[0-9;]*m//g' > <scratchpad>/ci.log
grep -nE "group\]@apc|ℹ (tests|skipped) |Tests  [0-9]+ passed|Tests: |^.*Z +[0-9]+ (passed|skipped|flaky)" <scratchpad>/ci.log
```

The log is colored: strip the escapes before searching, which some versions of `gh` write out as the text `^[`. Turbo replays a cached package's log, so every package's totals are there even when it didn't change.

| Layer | Where in the log | Line |
|---|---|---|
| Shared packages, API, desktop main process | `lint-build-test`, coverage step | Node's spec reporter: `ℹ tests N`, `ℹ skipped N`, one pair per package; `# tests N` is `scripts/`'s, under `licenses:check` |
| API against each database | the `migrations (sqlite)` and `migrations (postgresql)` jobs | `ℹ tests N` |
| Web component | coverage step | Vitest's `Tests  N passed (N)`, beside `Test Files  68 passed` |
| Screenshot | screenshots step | the second Vitest `Tests  N passed (N)`, 7 test files |
| Phone | coverage step | Jest's `Tests:       1 skipped, 705 passed, 706 total` |
| Web E2E, demo E2E | CI's E2E step, Pages' `build` job | Playwright's `226 passed (5.9m)` and `2 skipped` on their own lines; both sizes count |
| Desktop E2E, update | Desktop's `smoke` and `update` jobs | `N passed` |
| Phone E2E | Android's `e2e` job | Detox's `Tests: N passed` |
| Coverage | the `coverage` job: the table with the columns Package, Lines, Branches and Functions, from `scripts/coverage-summary.mjs`, also on the run's *Summary*; the API's row has its database tests in | each package's lines |

Counts include the tests a run skips where they don't apply (`226 passed` and `2 skipped` are 228). Node prints the five Node packages in no fixed order: each pair follows its package's `##[group]@apc/<package>:test:coverage` line. Shared packages are the sum of `@apc/domain`, `@apc/tokens` and `@apc/ui-spec`. Note how many Gherkin scenarios and features the web E2E has (`apps/web/features/`).

## 3. Update both places

- **README:** the table, the intro's run links, the CI time sentence and the *Coverage* line, in the English half and the Portuguese one (decimal comma in Portuguese: `82,7%`). A new layer gets its row in both.
- **QA page** (`docs/site/qa.html`): `GAUGES` (the counts, the coverage in each label, `max` above the largest count), each layer's `count:` in the pyramid, and `gaugesNote`'s date and run links, `pt` and `en`. `site/` is the Pages build's copy: never edit it.

Make the edits with the Edit tool; both files are CRLF (`file README.md docs/site/qa.html`). Open `docs/site/qa.html` in the browser pane to see the gauges draw.

## 4. Commit and open the PR

Called from a release (the apc-release skill), commit on the release's branch, whose PR carries the change. Otherwise, branch `docs/qa-numbers-<date>`. One commit per file: `docs: Update the README's test numbers from CI's latest runs`, `docs: Show CI's latest test numbers and coverage on the QA page`. Use the apc-pr skill for the PR.
