What changed and why, in a few lines.

Closes #

## Screenshots

For a screen or an installer page: before and after, at the sizes it changes. Delete this section otherwise.

## QA

Keep the groups this change touches and delete the rest. Tick what is done; an item left unticked says why. The QA page has the same checklist: https://chriscamilo.github.io/apc-universal-repair/qa.html#impact

**Every change**
- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm test` pass
- [ ] One idea per commit, `type: Imperative description`
- [ ] README and docs keep EN/PT-BR parity

**Screen or component**
- [ ] A component test beside it, in every style and mode, keyboard and minimum sizes
- [ ] The screen's E2E spec, in the `desktop` and `mobile` projects, with an `@a11y` test for a new screen
- [ ] New locators in `e2e/locators/` (scope file), with no assertions
- [ ] A row in the coverage map of `docs/testing.md`
- [ ] Texts in the catalogs, in Portuguese and English

**Web flow**
- [ ] The features in `apps/web/features/` match the task's acceptance criteria, scenario by scenario
- [ ] A new or changed step reuses the E2E's fixtures, locators and stand-ins

**API route or database**
- [ ] The route list in `@apc/domain/api-routes` and `API:` tests
- [ ] The stand-ins: `demoApi.ts`, `e2e/stubs/` and the desktop's `stubApi.ts`
- [ ] Both Prisma schemas and a migration for each database
- [ ] `docs/database.md` in EN and PT

**Desktop app or installer**
- [ ] Desktop E2E, `@bundled` when the shipped server changes
- [ ] Installer tested away from real data: backup with hashes, another `appId`, fresh install, hashes checked

**Phone app**
- [ ] Jest tests beside the file
- [ ] Checked on a real device

**Bug fix**
- [ ] A test that failed before the fix and passes after it
- [ ] Nothing in the tests weakened: no assertion removed or loosened, no skip, wait or longer timeout

**Dependency**
- [ ] License audit and notices
