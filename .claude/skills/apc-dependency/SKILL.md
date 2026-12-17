---
name: apc-dependency
description: Add, upgrade or remove a package in APC Universal Repair (pnpm monorepo, web, mobile, desktop, API) with its license audit, notices and architecture docs. Use for any APC dependency change, version bump or new native module.
---

# Changing an APC dependency

AGENTS.md "Licenses" and "Architecture Docs" are the source of truth.

1. **Check the license first.** Only permissive licenses pass (`ALLOWED` in `scripts/licenses.mjs`). Never add GPL, AGPL or SSPL to what ships. Any other license needs an entry in `REVIEWED` explaining why it is fine, in English and Portuguese; ask the user before adding one.
2. **Install** with pnpm in the right package (`pnpm --filter @apc/<pkg> add …`). Prefer what the repo already uses.
3. **A native module in the phone app:** run `./gradlew :app:writeLicenses` in `apps/mobile/android` to refresh `licenses.json`.
4. **Notices:** run `pnpm licenses:write` (on Windows) and commit `THIRD_PARTY_NOTICES.md`, its copy in the phone app's assets and `docs/licenses.md`.
5. **Playwright** (`@playwright/test`, `playwright`, `@vitest/browser-playwright`): change the tag of Playwright's image in `.github/workflows/ci.yml` and `pages.yml` (`mcr.microsoft.com/playwright:v<version>-noble`) to the version the lockfile resolves; `node scripts/playwright-image.mjs` fails until they match.
6. **A main technology** added, removed or moved to a new major: update `docs/architecture.md` in both languages, and the README's Tech Stack table in both languages.
7. **Check:** `pnpm licenses:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`.
8. **A Dependabot pull request:** check out its branch (`gh pr checkout <n>`), run `pnpm install`, then steps 3 to 7 for what it bumped, and push the fixes as `chore:` commits to the same branch. The push starts its CI, which the workflows skip on the runs Dependabot starts; with nothing to push, close and reopen it (`gh pr close <n>`, then `gh pr reopen <n>`). Check that `lint-build-test` ran: skipped, GitHub takes it as passed. Leave its title as Dependabot wrote it, and never merge it unless the user says so.
9. **Commits:** `dev:` for a package added for a feature's tooling, `chore:` for a bump not tied to a feature, `docs:` for the docs; one idea per commit.
