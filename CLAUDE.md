# CLAUDE.md

This file gives Claude Code operating instructions for **APC Universal Repair**.

## Source of Truth

[AGENTS.md](AGENTS.md) defines the commits, branches, pull request titles, epics, tasks and the test, code and style rules. Always follow it — do not invent new commit types or branch patterns.

## Critical Rules

- **Work starts from a task.** Before writing code for work no issue covers, draft its task with the `apc-task` skill and start once the issue exists; only a release and Dependabot's updates go without one (AGENTS.md "Task Conventions").
- **Never make a single bundled commit.** Split work into multiple commits in logical/execution order, one idea per commit, following the types in AGENTS.md.
- **Merge pull requests with a merge commit** (`gh pr merge <n> --merge`), never `--squash` or `--rebase`, which would bundle the PR's commits into one on `main`.
- Branch names follow `<type>/<epic-slug>-<short-description>`; commit messages are in English, `type: Short imperative description`; a pull request for an issue is titled `APC-<issue number> - <issue title>`.
- **Keep English and Portuguese in parity:** the READMEs and the docs have both halves, and the apps' texts live in catalogs with both languages (AGENTS.md "Texts in both languages").
- Follow the general engineering defaults: no speculative abstractions, no unrequested error handling, reuse existing code before adding new code.

## Shell Scripts and Heredocs

Bash heredocs have broken edits in this repo more than once. Take care with them:

- **No code with escapes or quotes in a heredoc.** A Python or Node script with `\n`, `\r\n` or `\\` in its strings can reach the file with real newlines in their place. A long heredoc with apostrophes (`app's`) has also failed with `unexpected EOF while looking for matching '`. Write the script to a file with the Write tool (in the scratchpad) and run it, or make the change with the Edit tool.
- **Keep the line endings.** Most source files here are CRLF. A script that rewrites a file must read and write it as bytes or keep its line ending. Check `git diff` afterwards for lines that changed only in their endings, or for stray `\r`.
- **Short heredocs are fine** for commit messages and plain text with no backslashes (`git commit -F - <<'EOF'`), always with the quoted `'EOF'` so nothing expands.
- **Look at the result.** After a scripted edit, read the lines it touched, or run the file's tests, before committing.

## Tests made with Playwright's agents

Playwright's MCP (`playwright`) and its test agents (`playwright-test-planner`, `playwright-test-generator` and `playwright-test-healer`, on the `playwright-test` server) are set up in `.mcp.json` and `.claude/agents/` ([docs/testing.md](docs/testing.md#writing-tests-with-playwrights-agents)). A test they make or fix follows the same rules as any other:

- **AGENTS.md "Writing tests":** the `Web:` prefix, the comment above the test, the tags from `TEST_TAGS`, and `test` and `expect` from `e2e/support/fixtures.ts`, starting from the fixtures' state (`signedIn`, `stock`) with every API call answered by a stand-in.
- **Elements through `apps/web/e2e/locators/<scope>.ts`:** the generator records `page.getByRole(…)` calls and a comment before each step. Move the locators into those files, adding the ones that aren't there, and drop the step comments. Those comments are not `test.step`s: a long test is split into steps titled after what each checks, as AGENTS.md says.
- **A failing test is fixed, never weakened.** Never remove or loosen an assertion, and change an expected value only when the app's intended behavior changed. Never add `waitForTimeout`, a longer timeout, `test.fixme()` or a skip to make it pass. When the app is wrong, the test stays failing and the bug is reported.
- **Explore only what the session can vouch for:** the demo (the Pages site, or `site/` served locally), or the web app on an API the session started. Never a server on port 3333 the session didn't start: it may be the installed desktop app, with real data. The test agents start their own servers through the web config, which fails when 3333 is taken.
- **The agents write specs, not features:** the `@smoke` flows in `apps/web/features/` are Gherkin, run through the tests bddgen writes in `.features-gen/` (`test:e2e` runs it first). Never point the generator or the healer at a generated test: a feature is changed in its `.feature` and its steps, as [docs/testing.md](docs/testing.md#writing-a-feature) says, and run with `pnpm --filter @apc/web test:e2e`.
- **A new file for each test the generator writes:** `generator_write_test` replaces the whole file, so it writes to a new `e2e/<scope>-<behavior>.spec.ts`, never to a spec that exists. Then the test moves into the spec of its screen or flow (`inventory-form.spec.ts`), as every spec covers one; a flow of its own keeps its file, named `<area>-<flow>.spec.ts`.
- **Keep a test only if it adds coverage** no other test has, as the coverage map in [docs/testing.md](docs/testing.md#coverage-map) shows, after running it in both projects and the whole suite. A test kept gets its row in the map. A plan in `apps/web/specs/` is kept only with the tests made from it.

## Skills

`.claude/skills/` holds this repo's workflows as Claude Code skills, loaded when a task matches them or called as `/<name>`: `apc-pr`, `apc-task`, `apc-test`, `apc-component`, `apc-api-route`, `apc-dependency`, `apc-release`, `apc-installer`, `apc-readme-progress`, `apc-ci-triage`, `apc-qa-numbers`, `apc-coverage-audit`, `apc-catalog` and `apc-spec`. They point to AGENTS.md rather than repeat it: a convention changes in AGENTS.md, and a skill only when its steps change.

## Build / Lint / Test

A pnpm + Turborepo monorepo; the stack and the setup are in the [README](README.md#tech-stack). From the root:

- `pnpm lint`, `pnpm typecheck`, `pnpm build` and `pnpm test` cover every package.
- `pnpm test:e2e` runs the web E2E, starting its own API, which fails when port 3333 is taken: never use a server there the session didn't start (see above).
- One package: `pnpm --filter @apc/<web|mobile|desktop|api> <script>`; each app's scripts are in its README, and the suites in [docs/testing.md](docs/testing.md#running-the-tests).
