# AGENTS.md

This file defines the working conventions for **APC Universal Repair**: commits, branches, pull requests, epics and tasks, tests, code, styles, docs and licenses. It applies to any contributor — human or AI agent.

For the full project description, see [README.md](README.md).

## Project Overview

APC Universal Repair is a vehicle catalog organized by brand, model, generation, version, years and engine, which later adds each vehicle's 3D model and original assembly and maintenance data (torque, bolt sizes, part codes, diagnostics, reference prices). It also includes a parts inventory where a workshop manages the parts it keeps in stock. It runs as a web app, a Windows desktop app that hosts the API, and an Android app.

## Commit Message Convention

Format:

```
type: Short imperative description
```

- Lowercase `type`, colon, space, then a short description starting with a capital letter, imperative mood, no trailing period.
- Commit messages are written in **English**, regardless of the language used elsewhere in the project.
- **One logical change per commit.** Never bundle unrelated changes into a single commit — split work into multiple commits, ordered by idea/execution sequence, even within the same feature.

| Type | Use for |
|---|---|
| `feat` | New feature or functionality (new screens, new catalog entries, new car data, new 3D model support, etc.) |
| `fix` | Bug fix of any kind |
| `refactor` | Restructuring existing logic/code without changing external behavior |
| `dev` | Dev tooling: package management, debug code, inline code comments, local scripts/config |
| `docs` | Documentation only (the READMEs, AGENTS.md, CLAUDE.md, `docs/`) — not inline code comments (that's `dev`) |
| `style` | Formatting/lint only, no logic change (indentation, naming casing, semicolons) |
| `test` | Adding or updating tests |
| `perf` | Performance improvements |
| `chore` | Repo housekeeping: build/CI config, `.gitignore`, dependency bumps not tied to a feature |
| `revert` | Reverting a previous commit |

Examples:
- `feat: Add brand listing screen`
- `refactor: Replace logic of checkbutton`
- `dev: Add new package React`
- `fix: Fix problematic loop in screen when using UI`
- `docs: Update README with setup instructions`
- `chore: Bump build tooling config`

## Branch Naming Convention

Pattern:

```
<type>/<epic-slug>-<short-description>
```

Same `type` prefixes as commits, kebab-case, English.

Examples:
- `feat/design-system-button-component`
- `feat/auth-login-screen`
- `feat/dashboard-side-menu`
- `feat/car-specs-spec-sheet-view`
- `fix/dashboard-tab-switch-bug`
- `dev/setup-vite-config`
- `docs/readme-update`

For small work with no clear epic, the epic slug may be omitted: `<type>/<short-description>` (e.g. `fix/typo-in-footer`).

`main` is the single long-lived branch and should always stay deployable. Feature branches are created off `main` and merged back once done; there are no long-lived epic branches — that would be over-engineering at this stage.

A pull request is merged with a merge commit (`gh pr merge <n> --merge`, or `--auto --merge` for auto-merge), never squashed or rebased: `main` keeps each of its commits, one idea each, under the merge. A squash turns them into one bundled commit on `main` that can't be split again without rewriting it (PR #701).

## Pull Request Title Convention

A pull request for an issue is titled after the issue:

```
APC-<issue number> - <issue title>
```

The issue title is copied as it is, with no commit type in front.

Example, for issue #323 "Fade nested table rows in and out when a row opens and closes":
- `APC-323 - Fade nested table rows in and out when a row opens and closes`

## Epic Structure

Epics group work by product area and are referenced by their slug in branch names and issue tracking.

### MVP epics

| Epic ID | Slug | Scope |
|---|---|---|
| EP-01 | `setup` | Project scaffolding, tooling, CI/CD, base config, the desktop app's packaging, installer and releases |
| EP-02 | `design-system` | Reusable UI components, theme, colors, typography |
| EP-03 | `auth` | Login and sign-up screens, first on mocked users, now through the API (EP-10) |
| EP-04 | `dashboard` | Dashboard shell: header, top-level tabs and the user menu. In the MVP the only tab is Inventory |
| EP-12 | `inventory` | Inventory tab: item list with search by name or part code and filters, add/edit/delete items persisted through the API, up to 3 photos per item, reduced on saving, and CSV import and export |

### Phase 2 and phase 3 epics

| Epic ID | Slug | Scope |
|---|---|---|
| EP-04 | `dashboard` | Phase 2, the Catalog tab: side menu to switch between brands and vehicles, model tree, vehicle detail, and catalog search by brand, model or part code |
| EP-14 | `notifications` | Phase 3, toasts and notifications: one toast with a kind (success, error, info, warning) and its color, a bell beside the user menu with the latest notifications and the toast's duration, low-stock warnings, and Windows and Android system notifications |

### Epics after the MVP

| Epic ID | Slug | Scope |
|---|---|---|
| EP-16 | `mobile` | Phone layout of the screens already built, on the web and in the native app: login and register, a bottom bar for the tabs, the Inventory as cards, filters, sorting and actions in bottom sheets, and full-screen forms and details. The desktop does not change |
| EP-10 | `backend` | Real authentication and persistence, replacing the MVP's mocks: sessions, login limits, SQLite or PostgreSQL, the encrypted SQLite file, phone pairing over HTTPS, device authorization and the catalog kept in the API |
| EP-11 | `i18n` | Portuguese and English in every app: the web, desktop and phone screens from shared catalogs, the API's refusals by reason, the desktop's own windows and installer, the *Idioma* switch in the user menu, and a lint guard against Portuguese text written in a component |
| EP-17 | `offline` | The phone keeps an encrypted copy of the paired server's inventory and catalog, works on it away from the server, and syncs both ways when it is back, settling conflicts on the phone |

### Later epics (not started)

| Epic ID | Slug | Scope |
|---|---|---|
| EP-06 | `3d-viewer` | Loading, rendering, and interacting with 3D vehicle models |
| EP-07 | `maintenance-specs` | Repair/maintenance ficha técnica: torque values, bolt/screw sizes, original part codes |
| EP-08 | `diagnostics` | Diagnostic guidance for common issues |
| EP-09 | `pricing` | Reference price data & display |

### TBD epics (not scheduled yet)

| Epic ID | Slug | Scope |
|---|---|---|
| EP-05 | `car-specs` | General vehicle spec sheet display (fuel consumption, equipment/features, etc.) using mocked/static car data |

### Ongoing epics (picked up between feature epics)

| Epic ID | Slug | Scope |
|---|---|---|
| EP-13 | `optimizations` | Refactors that change no behavior: organized, consistent and generic code, such as style recipes beside each component, style ids and shared constants instead of hardcoded values |
| EP-15 | `qa` | Test quality: shared fixtures, locators and tags for the Playwright suites, reports and traces that explain a failure, and the tooling to write and fix tests, such as Playwright's MCP in Claude Code |

The MVP was Setup → Design System → Auth → Dashboard → Inventory, then the Mobile Redesign (EP-16) laid those screens out for phones. Phase 2 added the Catalog tab (EP-04) and phase 3 the notifications and toasts (EP-14). Login and the catalog started on mocked data and now go through the API (EP-10). Car Specs (EP-05) has no phase yet; 3D viewing, maintenance specs, diagnostics and pricing come later.

Tasks that belong to phase 2 end their title with `(phase 2)` and state it in the body: `**Phase:** 2 — together with ...`. Phase 3 tasks do the same with `(phase 3)` and `**Phase:** 3 — ...`.

## Task Conventions

Work starts from a task: before the branch is made, find the issue it answers, or open one with the task form and its fields, so every pull request closes an issue. The exceptions are a release's pull request (`Release <x.y.z>`) and the merge of Dependabot's updates, which have no issue.

Every task (an issue labeled `task`) must have, before work starts:

- **Estimate** in story points, using the Modified Fibonacci scale: `0`, `0.5`, `1`, `2`, `3`, `5`, `8`, `13`, `20`, `40`, `100`. Set it in the `Estimate` field of the [APC Universal Repair project](https://github.com/users/ChrisCamilo/projects/1).
- **Priority** in the project's `Priority` field:
  - `P0`: foundation work that other tasks depend on; the epic cannot start without it.
  - `P1`: required to close the epic.
  - `P2`: comes last in the epic, including phase 2 work.
- **Size** in the project's `Size` field: `XS`, `S`, `M`, `L` or `XL`, a quick read of relative effort that stays consistent with the estimate.
- **Assignee**: `@ChrisCamilo`.
- **Epic reference**: `Part of #<epic>` in the issue body, with the task linked as a sub-issue of that epic.
- **Blockers**: `Blocked by #<task>` in the issue body for every task that must be finished first, also registered as a "blocked by" relationship on GitHub. Omit the line only when nothing blocks the task.

The references go at the end of the issue body:

```
Blocked by #21, #27
Part of #20
```

A task is opened with the task form (`.github/ISSUE_TEMPLATE/task.yml`), whose fields become its sections: the problem as the user sees it today, `### Deliverables`, `### Acceptance criteria`, `### Tests`, `### Definition of Done`, and the branch and references.

### Acceptance criteria

A task that changes a web flow states its expected behavior as Gherkin scenarios under `### Acceptance criteria`, before work starts. They are written as a feature's scenarios are ([docs/testing.md](docs/testing.md#writing-a-feature)): titled `Web:` and the behavior in English, with steps that say what a user does or sees, without the screen's texts.

```gherkin
Scenario: Web: a part code in use is named before Save
  Given the Inventory is open with the test stock
  When they type a code another item uses in a new item
  Then the code field names that item
```

Each scenario becomes a scenario of a feature in `apps/web/features/`, or changes the one that checks that behavior, with the same title and steps unless the review agrees on a change; the task's `### Tests` names the feature. The pull request checks the features match the criteria. A task that changes no web flow leaves the section empty.

### Bugs

A bug is reported with the bug form (`.github/ISSUE_TEMPLATE/bug.yml`), labeled `bug`: what happened, what was expected, the steps, the version, the app, the style and mode, the screen size, the language, the evidence and a severity. Triage adds the area label, the epic and the project fields, as for a task, and the `### Deliverables`, `### Tests` and `### Definition of Done` sections. The severity says how urgent the bug is; the priority says where it goes in the epic.

| Severity | Examples | Response | Priority |
|---|---|---|---|
| `S1` Blocker | Data lost or corrupted; the app or the server won't open; an update breaks the install; a security flaw (session, SQLite key, pairing) | Stops other work: fixed next, with a patch release | `P0` |
| `S2` Major | A `@smoke` flow broken with no workaround: login, the Inventory's list, creating or editing an item, the Catalog down to an engine sheet | The next pull request; goes in the next release | `P1` |
| `S3` Moderate | Works with a workaround, or fails in only one style, mode, screen size or language | In its area's epic | `P1` or `P2` |
| `S4` Minor | Visual or text, with no effect on use | With the next work in the same area | `P2` |

A bug is closed by a test that failed before the fix and passes after it, in the cheapest layer that catches the bug (a shared or API test before a component test, a component test before an E2E). The test stays in the project, with its row in the coverage map when it is a Playwright test. The fix is a `fix:` commit, and the release notes list it under *Fixes* / *Correções*.

## Testing

All web tests are written in TypeScript. Each kind of test has one tool:

| Test | Tool | Where |
|---|---|---|
| Component (web) | Vitest Browser Mode, in Chromium through the Playwright provider | Next to the component, `*.test.tsx` |
| End-to-end (web) | Playwright Test, `desktop` (1280×720) and `mobile` (360×780) projects | `apps/web/e2e/*.spec.ts` |
| End-to-end (web demo) | Playwright Test, the same projects, on the GitHub Pages site as Pages serves it | `apps/web/e2e-demo/*.spec.ts` |
| Mobile | Jest with `react-test-renderer` | `apps/mobile/src/**/*.test.tsx`, beside the file |
| Desktop | Node test runner for the main process, Playwright's Electron support for the smoke test | `apps/desktop/src/**/*.test.ts`, `apps/desktop/e2e/*.spec.ts` |
| API and shared packages | Node test runner (`node:test`, through `tsx` in the API); the API's database tests run apart, with `test:db` | Beside the file, `*.test.ts`; `apps/api/src/**/*.db-test.ts` |

How the suites are laid out, how to run them, where their reports and traces are and how to keep them up is in [docs/testing.md](docs/testing.md).

- **Component tests** check one component alone: every style (`eighties`, `gt4`, `bmw90`, `fiat90`) and mode (light, dark), keyboard and focus, and the minimum screen sizes. They run in a real browser, so CSS and tokens apply as they do in the app.
- **E2E tests** check a user flow across the app, with the API and the web app running.
- Do not use Playwright's experimental component testing (`@playwright/experimental-ct-react`): its API is not stable and props cross a Node/browser boundary.

### Writing tests

These rules apply to every test, whatever the tool (Playwright, Vitest, Jest, `node:test`).

- **Each test has a short description** in a comment right above it: what it checks and why, up to 3 lines (5 or more only when it really needs it).
- **Tests read the screens in Portuguese,** the apps' first language, and each screen has one test in English, which reads its texts from the same catalogs (`useLocale` in a component test, `test.use({ language: "en-US" })` in the web E2E).
- **Tests run with reduced motion,** so overlays open and close at once and a test reads the screen as it ends up, never halfway through a transition: the web component tests (`test-setup.ts`), the web end-to-end tests (`reducedMotion` in `playwright.config.ts`), the desktop smoke tests (`e2e/reducedMotion.ts`) and the phone's tests (`jest.setup.js`). A test about a motion turns it on for itself: on web with `commands.reduceMotion(false)` (the overlays' tests through `test-motion.ts`, which slows the motion and ends it when the test says), on mobile by spying on `AccessibilityInfo.isReduceMotionEnabled` and standing in for `Animated.timing`.
- **Each test title starts with where the test lives,** followed by a colon and the behavior in English:

  | Prefix | Tests in |
  |---|---|
  | `Web:` | `apps/web` |
  | `Mobile:` | `apps/mobile` |
  | `Desktop:` | `apps/desktop` |
  | `API:` | `apps/api` |
  | `Shared:` | `packages/tokens`, `packages/ui-spec`, `packages/domain` |
  | `Repo:` | `scripts/`, the repository's own tooling |

  The prefix goes on every `test`/`it` title, also inside a `describe`, so a failing test is identified by its title alone in any report.
- **Every Playwright test has one area tag,** the style-id scope it covers, and the kind tags that apply (`@smoke`, `@layout`, `@theme`, `@a11y`, `@motion`, `@demo`, `@bundled`, `@desktop-only`), from `TEST_TAGS` in `@apc/domain/test-tags`: `test("Web: …", { tag: [TEST_TAGS.inventory, TEST_TAGS.smoke] }, …)`. The title keeps its prefix. A test of a desktop screen is tagged `@desktop-only` instead of skipping the phone by project name ([docs/testing.md](docs/testing.md#tags)).
- **The web and desktop E2E find an element through `apps/web/e2e/locators/<scope>.ts`,** the file of the scope of its style id (`common`, `auth`, `dashboard`, `inventory`, `notifications`, `catalog`, `setup`); the desktop's import them, as an Electron window is a Playwright `Page`. Each file has functions that take the page and return its elements, with no assertions, e.g. `itemForm(page, "Novo item").save`. An element a spec reaches more than once goes there. A locator finds an element as a user does, in this order: `getByRole` with the accessible name, `getByLabel`, `getByText`. It uses the style id (`getByTestId`) for an element with no role or text of its own, and CSS only for what has none of these (`html`, `body`, `header`).
- **The `@smoke` web flows are Gherkin features** in `apps/web/features/<flow>.feature`, run by playwright-bdd as Playwright tests: each `Scenario:` is titled and commented as a test (`Web:` and the behavior), the feature carries its area and `@smoke` as Gherkin tags with the values of `TEST_TAGS`, and a scenario that holds on one screen only carries `@desktop-only` or `@mobile-only`. A step says what a user does or sees, in English, without the screen's texts; its code, in `apps/web/features/steps/`, takes the texts from the catalogs and the elements from `e2e/locators/`, and uses `Given`, `When` and `Then` from `steps/fixtures.ts`, so it starts from the fixtures' state with every API call answered by a stand-in. How to write one is in [docs/testing.md](docs/testing.md#writing-a-feature).
- **A Playwright test with more than one idea, or longer than about 30 lines, splits them into `test.step`s,** each titled in English after what it checks (`await test.step("the copy keeps the photos", async () => { … })`), so the report and the trace of a failure name the idea that broke. The comment above the test keeps the why, up to 3 lines; the steps say the what. A flow in `locators/` (`logIn`, `fillItem`, `deleteItem`) runs as a boxed step (`{ box: true }`), so a failure inside it points at the test's line, not into the locator file. A phone E2E test is split the same way, with `step` from `apps/mobile/e2e/support/step.ts`.

```ts
// Switches style and mode on <html> and checks the page picks up that combination's colors and display font.
// Runs for every style and mode, at both screen sizes.
test(`Web: resolves the ${style}/${mode} tokens`, async ({ page }) => {
  // ...
});
```

## Supported Screen Sizes

Sizes are in logical pixels (CSS px on web, dp on mobile), not the physical resolution of the screen.

| Platform | Minimum supported | Design reference |
|---|---|---|
| Desktop (web) | 1280×720 | — |
| Mobile | 360×780 | 390×844 |

- **Desktop, 1280×720:** covers 1366×768 notebooks and 1920×1080 screens at 125% and 150% Windows scaling. At 720 of screen height, the browser and OS bars leave about 600px of usable height, so forms, dialogs and the tutorial must fit in 600px, scrolling inside when needed.
- **The desktop app's window, 1280×640 and up:** on a 1366×768 or 1360×768 notebook, the taskbar and the title bar leave about 1360×689 of content, less than 720. So the window opens at 1280×720 only when the screen's work area holds it, otherwise at what the work area holds, and can be made as small as 1280×640 (`MIN_WINDOW_HEIGHT`). Down to that height the page never scrolls; only the content that is meant to, such as the Inventory's table, does.
- **Mobile, 360×780:** covers mid-range and premium phones from 2020 on. The 360 width comes from Samsung Galaxy S20–S23 at their default setting; the 780 height from the S22 and S23. Screens are designed at 390×844 (iPhone 12–14) and adapt up and down from there.
- Below the minimum, the app keeps working with its responsive layout, but the layout is not guaranteed.
- The sizes are constants in `@apc/ui-spec/screens` (`MIN_DESKTOP_WIDTH`, `MIN_DESKTOP_HEIGHT`, `MIN_MOBILE_WIDTH`, `MIN_MOBILE_HEIGHT`, `MIN_TOUCH_TARGET`, `MIN_WINDOW_HEIGHT`, `MOBILE_DESIGN_WIDTH`, `MOBILE_DESIGN_HEIGHT`, and the notebook's `NOTEBOOK_WIDTH`, `NOTEBOOK_HEIGHT`, `NOTEBOOK_WINDOW_HEIGHT`): code, configs, stories and tests import them instead of writing the numbers.
- Every UI task is checked at the minimum sizes before it is done: on web with the Playwright `desktop` (1280×720) and `mobile` (360×780) projects, on mobile with a 360×780 emulator. Screens that fill the window (the Inventory, the Catalog, the login) are also checked at 1360×768 and 1360×689, a notebook in full screen and in a window.

### Phone layout

On the web below `card:` (`TABLE_CARD_BREAKPOINT`) and always in the native app, a screen follows the phone layout of the Mobile Redesign (EP-16), drawn at 390×844 in its [mockups](https://claude.ai/artifact/7dUiBj7qZbiDF5ZY4MMbaJ) (a design canvas only the project's owner can open). The desktop layout does not change.

- **The page scrolls as a whole,** never inside a box of fixed height, and never sideways.
- **A form or an item's details opens as a full screen,** with its actions in a footer fixed to the bottom. A dialog that only confirms, such as deleting an item, stays a centered box.
- **A list of choices opens as a bottom sheet** (the filters, the sort, a menu of actions), never as a popover anchored to its button.
- **Every control a finger reaches is at least 44px** tall and wide (`MIN_TOUCH_TARGET` in `@apc/ui-spec/screens`). The phone's heights are in `scales.touch`: 52px for a button, a field and a select, 44px for a small button, an icon button such as the × and a chip, 40px for a segmented choice's option, 56px for a list's or a menu's row. On web they apply below `card:` (`max-card:min-h-13` and the like); a field's end button reaches into its padding, so the field stays 52px.
- **Text inputs use 16px text,** so the browser doesn't zoom in when one gets focus.
- **The Dashboard's tabs sit in a bottom bar,** fixed at the bottom of the screen, in their saved order, then Alertas (the notifications, as a full screen) and Conta (the user menu, in a bottom sheet); each tab draws its own header, with the APC mark and the tab's name. On the web, the parts a phone draws differently from the desktop, rather than restyles, follow `usePhone()`.
- **A screen reached from another one has a header** with the back arrow (`BackButton`, 44px, named for where it goes, such as "Voltar ao login") at the left of its title, in place of the desktop's brand.
- **The keyboard never covers a field:** the native app's screens end where the keyboard starts (a `KeyboardAvoidingView` in `App.tsx`, since Android 15 and later no longer resize the app for it), and a field that gets focus scrolls until all of it, label and message included, sits 16px above the keyboard. Content with fields scrolls in a `FieldScrollView`, not a plain `ScrollView`, which also grows past the keyboard where the window isn't resized, as in a dialog; a new kind of field calls `useRevealField()` with its outer view on focus. The last field of a form whose button scrolls with it names the button with `revealWith`, so the button clears the keyboard too.

## Code Conventions

Applies to every TypeScript/JavaScript file, tests included.

- **Constants right below the imports.** Every module-level `const` (values, lookup tables, regexes, styles, React contexts) sits right after the imports, before any type, function or component, so a file's fixed values are read in one place. `const`s inside a function stay where they are used.
- **Helpers are `function` declarations,** not arrow functions assigned to a `const`, so the block of constants only holds values.
- **Every function is documented** with a JSDoc comment:
  - a short description of what it does, up to 3 lines (5 or more only when it really needs it);
  - `@param` for each argument;
  - `@returns` with what it gives back (left out only when the function returns nothing).
- **Exception:** components that render UI (screens and components such as `App` or `Home`) and providers such as `ThemeProvider` don't need the JSDoc block.
- **Alphabetical order.** Module-level constants are sorted alphabetically by name, ignoring case, and so are functions. Components that render UI and providers are left out of the sorting and come after the functions, in the order that reads best. The one exception: when a constant uses another constant, the one it uses goes first, since JavaScript can't read a `const` before its declaration.
- **File layout:** imports → constants (A–Z) → types → functions (A–Z) → components and providers.
- **Constants and types are blocks.** Consecutive `const` declarations sit on adjacent lines with no blank line between them, and so do `type`/`interface` declarations; a JSDoc comment stays attached to the declaration it describes. One blank line separates the blocks from each other and from the imports, and one blank line separates each function and component.
- **Texts in both languages.** A text the user reads lives in a catalog, built with `catalog(pt, en)` from `@apc/domain/locale`, Portuguese first. A text both apps write goes in `@apc/domain`, once: the rules' messages in the feature's module, a screen's labels and buttons in the feature's `<feature>Texts.ts` (`@apc/domain/inventory-texts`), and the actions every screen repeats, the base components' and the Dashboard's in `@apc/domain/app-texts`. A text only the web writes goes in `apps/web/src/app/webTexts.ts`, the desktop app's screens' in `features/desktop/desktopTexts.ts`, and a text only the phone writes (its connection, lock, sync, update prompt and notification channel) in `apps/mobile/src/app/phoneTexts.ts`. The desktop app's main process (its notifications, tray, status pages, server failures and the Servidor dialog's answers) writes from `apps/desktop/src/texts.ts`, its own catalog since the packaged app doesn't carry `@apc/domain`, in the language the page tells it through the bridge, which `config.json` keeps for the next start. The installer's and the uninstaller's texts are `LangString`s in both languages in `apps/desktop/build/installer.nsh`, and the language chosen in the installer is the app's the first time. No text is written in a component; `perLocale()` builds a value for each language from those texts (a filter's options, a table's columns). A message with a value is a whole sentence written as a function in each language (`(count) => \`${count} itens\``), with its own plural and gender, never pieces joined. A function that writes a text takes the `locale` (`photoCount(count, locale)`); a screen gets it from `useLocale()`, or a catalog's texts from `useMessages(CATALOG)`. What stays in Portuguese whatever the language: the values the API stores and sends (positions, sides, statuses), the CSV's columns, the Mercado Livre file and the API's own messages. Each feature's tests check its Portuguese texts; `platform/locale/catalogs.test.ts` builds each catalog's messages in English.

```ts
const ThemeContext = createContext<ActiveTheme>(defaultTheme);
const WEIGHTS = { 400: 'Regular', 600: 'SemiBold' } as const;

export type ActiveTheme = Theme & { style: Style; mode: Mode };
export type FontWeight = keyof typeof WEIGHTS;
```

```ts
import { scales } from '@apc/tokens/theme';

const WEIGHTS = { 400: 'Regular', 600: 'SemiBold' } as const;

/**
 * Names the bundled font file for a family and weight.
 * @param family Font family, e.g. "Barlow Condensed".
 * @param weight Font weight; defaults to 400.
 * @returns File name without extension, e.g. "BarlowCondensed-SemiBold".
 */
export function fontFamily(family: string, weight: keyof typeof WEIGHTS = 400): string {
  return `${family.replace(/\s+/g, '')}-${WEIGHTS[weight]}`;
}
```

### Folders

The web and the phone app lay out `src` the same way, so a file lives in the same folder on both:

- **`app/`:** what starts and frames the app. Web: `App.tsx`, `api.ts`, `theme.ts`, `ThemeProvider.tsx`, `useTheme.ts`, `LocaleProvider.tsx`, `useLocale.ts`, `storage.ts`, `fonts.ts`; mobile: `api.ts`, `theme.tsx`, `locale.tsx`, `motion.ts`. On the web, `main.tsx`, `index.css` and the test setup stay at the root of `src`, where Vite and Vitest look for them; the phone's `App.tsx` stays at the root of `apps/mobile`.
- **`components/`:** the design system, one folder per base component (`components/Button/`):
  - **In the folder:** the component, its style file, its own context or helper (`Menu/menuContext.ts`, `Tour/tourContext.ts`, `Markdown/markdownParser.ts`) and, on the web, its test and story. A file with several components stays one folder (`FilterChip` and `FilterChipGroup`, `Menu` and `MenuItem`).
  - **`index.ts`:** exports the component and whatever the rest of the app takes from the folder. Screens import the folder (`../../components/Button`), never a file inside it; components import each other's files directly.
  - **At the root of `components/`:** on the web, the hooks and helpers several components share (`usePhone`, `usePresence`, `radioKeys`) and the tests that cover every component (`TouchSizes`, `Feedback`).
- **`features/`:** one folder per feature: `auth/`, `dashboard/` (the frame only: the layout, the bottom bar, the user menu and the dashboard's own contexts), `catalog/` (the Catalog tab), `inventory/` (the Inventory tab, its tutorial, dialogs and hooks) and `notifications/`; then the web's `desktop/` and the phone's `updates/` and `sync/` (the phone's copy of the inventory, its queue of changes, its background sync and the conflicts to settle, as `@apc/domain/sync` and the API's `sync/`).
  - **A feature past about 12 modules** (a module is a file with its style file, test and story) splits into folders by what each part does, its main screen staying at its root. The `inventory/` of both apps keeps `InventoryTab` at its root and its parts in `browse/` (finding and viewing the stock: the columns, the pages, the refresh), `item/` (the form, the details, duplicating and deleting, and the form's fields), `lists/` (the names the form picks from, and *Gerenciar listas*), `photos/`, `transfer/` (importing and exporting) and `tutorial/`.
- **`styles/`:** the style tools and the shared recipes.
- **Only on the web:** `demo/` (the demo's stand-in for the API) and `stories/` (Storybook's pages).
- **Tests:** a file's test sits beside it on both apps, and on the web its story too (`components/Button/Button.test.tsx`, `features/inventory/item/ItemFormDialog.test.tsx`), named after the file. The tests that cover every component (`TouchSizes`, `Feedback`, and on the phone `Filters` and `OverlayMotion`) are at the root of `components/`; the phone's `App.test.tsx` and `AppPairing.test.tsx` beside `App.tsx`. A component's test on the phone imports its folder (`./index`).

What the apps share is in three packages under `packages/`. The `exports` map in each `package.json` gives each module its `@apc/<package>/<name>` subpath, so an import never names the folder:

- **`@apc/tokens`** (`packages/tokens`): the design system's values: `theme`, `typography`, `icons` and `style-ids` (the style ids, with the style guard in `src/styles`).
- **`@apc/ui-spec`** (`packages/ui-spec`): the component contracts the web and mobile components follow alike: `button`, `dialog`, `field`, `filters`, `pagination`, `table`, `tabs`, `toast`, `tour`, `tree` and `screens`.
- **`@apc/domain`** (`packages/domain`): the rules, one folder per feature (`auth/`, `devices/`, `catalog/` (with the steps of the Catalog tree tour), `notifications/`, `tutorials/` (the tutorials by feature, which the user menu's Tutoriais lists, and the explanations' steps and texts) and `inventory/`: items, lists, photos, the CSV and the steps of the Inventory tutorial and of the photos, import and lists tours), and in `platform/` what ties the parts together: `api/` (the route list), `query/` (`list-query`: the sort, the page sizes and the filter values a list is asked for with), `server/` (ports and pairing), `locale/` (`locale`: the languages, Portuguese by default, the shape of a feature's catalog of texts and the formatting of dates and numbers; `app-texts`: the texts of no one feature, the shared actions, the base components and the Dashboard), `schemas/` and `testing/` (the test tags).
- **Who depends on what:** `@apc/ui-spec` on `@apc/tokens` only, `@apc/domain` on neither, the API on `@apc/domain` only, and the web and phone apps on all three. A module of `@apc/domain` that needs a shape a UI contract has (a tree's node, a toast's kind, a tour's step) keeps its own, which the contract accepts as it is.

The API's `src` (`apps/api/src`) has one folder per feature, named as in `packages/domain/src/`. Each keeps its routes, with their tests, in its own `routes/`, apart from the feature's logic:

- **`inventory/`:** the item code (`items.ts`, `itemChanges.ts`), the item lists' rules (`lists.ts`), a brand's set of photos (`brandPhotos.ts`) and their files on disk (`photos.ts`), and the CSV import; `routes/` has `items.ts`, `lists.ts` and `photos.ts`, which only declare the routes and answer what the rules give.
- **`catalog/`:** the catalog's rules (`catalog.ts`: reading it and each edit), how each level of a model's tree is reached (`catalogLevels.ts`, one entry per level) and the merge of two trees (`catalogTree.ts`); `routes/catalog.ts` only declares the routes and answers what the rules give.
- **`auth/`:** sessions, passwords and login attempts (`sessions.ts`, `passwords.ts`, `attempts.ts`); `routes/users.ts`.
- **`devices/`:** the devices, their authorization and the entry codes; `routes/devices.ts`.
- **`health/`:** `routes/health.ts`, `GET /health`.
- **The rest:** `db/` and `http/` stay apart. `http/` keeps Fastify's plugins (the allowed hosts, the session check and the error handler), `replies.ts`, which every refusal goes through (a `Rejection` built by `notFound()`, `conflict()` and the rest, answered with `refuse()`, so a rule can refuse without knowing Fastify: it gives a `Result`, `done(value)` or `refused(rejection)`, which the route answers with `answer()`; each refusal carries a `reason` from `@apc/domain/refusals`, the stable key the apps and the demo read it by, while its message stays in English for logs), and `limits.ts`, the 429 of every route that limits attempts. `db/` keeps at its root what every request uses (the client, the provider, the SQLite file's cipher and the schemas' check), in `tasks/` the database tasks (`migrate`, `backup`, `copy`, `import` and `tasks`, which the desktop app runs), and in `migrations/` the database tests of data migrations. `app.ts`, which registers every route, has `apiRoutes.test.ts` beside it.

The desktop app (`apps/desktop`, see [`docs/architecture.md`](docs/architecture.md)) keeps its own layout.

### Windows installer (NSIS)

The installer's own pages live in `apps/desktop/build/installer.nsh`. NSIS drops text without a warning, so the build passing says nothing about what the page shows:

- **Quotes inside a text:** write the text in single quotes, `'Veja "Trocar de banco de dados" no guia.'`, or escape each quote as `$\"`. Never double them (`""`): NSIS ends the string there and silently drops the rest, which cut both pages' notes once.
- **Encoding:** the file is UTF-8 with a BOM, or the accents come out wrong.
- **Room on a page:** a custom page's controls end by 114u; the page's area ends a little below 120u and cuts what goes past it.
- **Check by hand:** look at every page a change touches, on a fresh install (an install over the app skips them), and add a screenshot to the PR.

## Styles

A component's look lives in a recipe in its own `<Component>.styles.ts`, beside it, never in its JSX (EP-13, #133). Every component on both platforms follows it, and lint fails when one doesn't (see Guards below). `LoginScreen` and `PartResults` are short examples.

### Files

- **One style file per component:** `LoginScreen.tsx` has `LoginScreen.styles.ts` beside it, next to its test and story. A file with several components keeps them all in its one style file: an internal component is a slot of the main one, and each exported component has its own recipe and id (`FilterChip` and `FilterChipGroup`, `Menu` and `MenuItem`).
- **No style of its own, no style file:** a component that only puts design-system components together (`UserMenu`, `DeleteItemDialog`, the web `DashboardLayout`) has no style file.
- **A component drawn by another:** when a component's outer element belongs to another component (a dialog's content inside `Dialog`, the wireframe Dashboard inside `AppFrame`), its recipe's `base` has no classes, and its slots are the elements it draws itself.
- **Shared recipes:** a pattern three or more components repeat goes in `styles/shared.ts` of each app, under the same names on both:
  - Web: `DISPLAY_LABEL` (the display face in uppercase), `FIELD` (a field's frame, border by state, input, end button, list and option) and `menuItem`.
  - Mobile: `displayLabel()`, `fieldStyles()`, `glow()`, `menuItemStyles()` and `roundStyles()` (the × and the photo viewer's arrows).
  - Mobile color helpers that are not a recipe, `withAlpha()` and `softHairline()` (the softer frame of a nested panel or a photo frame), live in `app/theme.tsx`, so any style file imports them without a cycle.
  - A shared recipe gives classes or styles only. The component puts them in its own recipe (web) or spreads them in its build (mobile), so the elements keep their component's ids.
- **The tools:**
  - Web: `apps/web/src/styles/tv.ts` gives `tv()`, which knows the token classes, and `recipe()`.
  - Mobile: `apps/mobile/src/styles/createStyles.ts` gives `createStyles()`.

### Web: `tv()` and `recipe()`

```ts
// PartResults.styles.ts
export const partResults = recipe(
  'catalog.part-results',
  tv({ slots: { base: 'grid gap-1 rounded-tile …', list: 'grid gap-1', part: […], code: 'font-mono text-xs text-accent' } }),
  { base: '', list: 'list', part: 'list.part', code: 'list.part.line.code' },
)
// PartResults.tsx
const { classes, ids } = partResults()
<div className={classes.base()} data-testid={ids.base}>   // data-testid="catalog.part-results"
```

- **Slots and paths:** a recipe always has slots, `base` being the component's own element. `recipe()` takes each slot's path inside the component. Called with the variants, it gives `classes`, a function per slot returning its classes, and `ids`, each slot's style id. An element writes both out, `className={classes.line()} data-testid={ids.line}`, as mobile writes `style={styles.line} testID={ids.line}`.
- **Variants:** a component's props that change its look (`variant`, `size`, `tone`) are the recipe's variants, under the same names. A caller's `className` goes in through `{ class: className }`, so conflicting classes merge, the last one winning.
- **States:** a state the DOM already shows stays a Tailwind variant in the class (`aria-checked:border-accent`, `hover:`, `focus-visible:`, `disabled:`). A recipe variant is only for state the DOM doesn't carry.
- **A slot that styles another component** passes only its classes, `<Panel className={classes.brand()}>`, so that component's own element keeps its own id.
- **Static classes:** Tailwind only builds the classes it finds written in full, so a class is never put together from a number. A width shared with mobile is written as the token class (`w-36`) here and as the constant there.

### Mobile: `createStyles()`

```ts
// PartResults.styles.ts
export const useStyles = createStyles('catalog.part-results', { box: '', list: 'list', part: 'list.part' }, (theme) => ({
  box: { borderColor: withAlpha(theme.colors.accent, FRAME_OPACITY), … },
  part: { borderColor: 'transparent', … },
  partChosen: { borderColor: theme.colors.accent, backgroundColor: theme.colors.panel },
  partPressed: { backgroundColor: theme.colors.panel },
}))
// PartResults.tsx
const { styles, ids } = useStyles()
<Pressable style={({ pressed }) => [styles.part, pressed && styles.partPressed, chosen && styles.partChosen]} testID={ids.part}>
```

- **Built once per theme:** the styles are built from the theme once per style and mode, kept in a `StyleSheet` and reused, in place of style functions that run on every render.
- **Elements and states:** each element is a key with a path in `slots`, and so an id. A state is a separate key named `<element><State>` (`partChosen`, `partPressed`), added in a style array, with the same state names as the web. A key with no element of its own, such as a ScrollView's `content`, has no path.
- **One `styles` object:** styles that don't depend on the theme go in the same call, so a component has one `styles` object.
- **A slot that styles another component** passes only its style, `<Panel style={styles.brand}>`. That component's view keeps its own id.
- **Values known only at run time** go last in the array, e.g. the menu's place under its trigger: `[styles.popover, { top, right, width }]`.
- **Tests read the styles flattened:** a style is an array now, so a test reads it with `StyleSheet.flatten(node.props.style)`.

### Values

- **Tokens first:** every color, size, space, radius, font and duration comes from the tokens (`@apc/tokens/theme`, the Tailwind token classes on web).
- **No white by day:** in day mode the canvas, the panels and the raised panels are tinted in the style's hue, each a visible step from the next, and never `#FFFFFF`; a new surface uses one of those tokens rather than white. The soft accent (`accentSoft`) is stronger by day. `tokens.test.ts` guards both, with WCAG AA for text and status colors on every surface.
- **Named constants:** a value that has a meaning or repeats is a named constant. A constant only one component uses is exported from its style file (`FRAME_OPACITY`, `BADGE_WIDTH`), so its tests import it. One both apps or several components use goes in `@apc/tokens` or `@apc/ui-spec`: screen sizes in `screens`, icon sizes in `icons` (`ICON_SIZES`), the table's breakpoint in `table`.
- **Breakpoints:** they have names (`card:`, `max-card:`), built from the shared constants in `tailwind.config.ts`, never `max-[720px]:`.
- **Overlays open and close in the motion token** (`scales.motion`): a dialog or the photo viewer fades in with its backdrop while it grows from `enterScale` (a form that fills a phone's screen rises from the bottom edge instead), a menu, a panel or a field's list fades in sliding `enterShift` px from its trigger, and a bottom sheet fades in with its backdrop while it rises from the bottom edge; closing goes back the same way before it leaves. On web, `usePresence` keeps the overlay on the page, `inert`, until its closing transitions end (`POPOVER_MOTION` in `styles/shared.ts` for popovers and lists, the `Dialog` and `BottomSheet` recipes for dialogs and sheets); on mobile, `useOverlayMotion` in `motion.ts` keeps its `Modal` or list and takes no touches meanwhile. With reduced motion, both open and close at once. A new overlay does the same.
- **Runtime values only:** the JSX keeps only values known at run time (measured positions, insets, the window's size, `Animated` values). On mobile they go last in the style array, `[styles.card, { top }]`; on web, `style` only takes a style function's result, never an object written in the JSX.
- **Sizes worked out from them:** a size or place computed from a prop or the screen is a function in the style file, called in the JSX with the runtime value: on web `dialogBox(size)`, `sheetBox(drag)`, `viewerBox()`, `frameBox(ratio, style)`, `skeletonBox(shape, width, height)`, `textClamp(lines, style)` and the tour's `spotBox(spot)` and `cardBox(card)`, on mobile `windowBox(size, screen)`, `fillEdges(insets)`, `sheetBox(screen)`, `sheetEnd(bottom)`, `viewerBox(screen)` and the tour's `dimBoxes(spot, screen)`.

### Style ids

Every styled element carries a style id, in `data-testid` on web and `testID` on mobile: the same string for the same element on both platforms. The recipe gives it along with the styles, so a component never writes one by hand.

- **Format:** `<scope>.<component>[.<slot>…]`, in kebab-case, with a dot for each level. The component is its file's name in kebab-case (`ItemFormDialog` → `item-form-dialog`), and the slots follow how the elements nest inside it, from the outside in. A wrapper that only lays out or places its children (the web login's `layout`, the web combobox's `anchor`, the web tree's open and clip boxes, the web table's `tbody`, the web photo viewer's `footer`) or only draws around them (a mobile field's focus `ring`) has its own id but adds no level to theirs, so an element has the same id on web and mobile even where one platform needs an extra wrapper. Examples: `common.dialog.header.close`, `inventory.item-form-dialog.fields.code`, `catalog.part-results.list.part.line.code`.
- **It names a kind of element, not one instance:** every row of a list shares its id, and tests tell rows apart by text or role. That is why it isn't an HTML `id`.
- **A component inside another keeps its own id:** the × in a dialog is `common.close-button`, inside `common.dialog.header`.
- **Scopes** (`STYLE_SCOPES` in `@apc/tokens/style-ids`). The scope follows the area that owns the component, not its folder:

| Scope | Covers | Epic |
|---|---|---|
| `common` | The design system: reusable components that know nothing about items, users or routes (buttons, fields, menus, dialogs, tables, the tour, toasts, typography, the app frame, the brand mark) | EP-02 |
| `auth` | Everything before the session starts: the login screen and its notices | EP-03 |
| `dashboard` | The shell around the tabs: header, tab bar, user menu and the layout that holds the active tab, not what is inside a tab | EP-04 |
| `catalog` | The Catalog tab: brands, model tree, vehicle detail and its search, including the inventory parts a code search finds | EP-04 (phase 2) |
| `inventory` | The Inventory tab: the item list, search, filters, sorting and pagination, the Inventory tutorial and the item dialogs | EP-12 |
| `notifications` | The notifications: the bell beside the user menu, its menu with the latest notifications and their settings (the toast itself is `common`) | EP-14 (phase 3) |
| `setup` | What only the desktop app shows in the web app: the notice that a new version is ready and the Servidor dialog | EP-01 |
| `docs` | Pages that exist only in Storybook | — |

- **Choosing a scope:**
  - **It would work unchanged in another app:** it is `common`. `DataTable` is `common`; `InventoryTab`, which decides an item's columns, is `inventory`.
  - **Several areas use it:** it belongs to the area that owns its data.
  - **An internal, non-exported component:** it is a slot of its file's component (`common.image-viewer.body`).
- **A new area:** a later epic adds its slug to `STYLE_SCOPES` and to this table when its first screen is built (`car-specs`, `3d-viewer`, `maintenance-specs`, `diagnostics`, `pricing`). `common` is the only scope that isn't an epic slug.
- **Probes in tests:** a test may mark an element it renders itself (a probe that shows the theme, two panels to compare) with its own `data-testid` or `testID`. Components never do.

### Guards

`lint` on each app fails when a component breaks these conventions, in CI as well:

- **`lint:styles`** (`@apc/web` and `@apc/mobile`): the guard in `packages/tokens/src/styles/styleGuard.ts` reads every component file (the `.tsx` files under `src`, not tests or stories) and lists each place that has:
  - a style id written by hand (`data-testid="…"`, `testID="…"`) instead of the recipe's `ids`;
  - on web, classes written in the JSX (`className="…"`, or a string inside the className's expression; a recipe's variant argument, `classes.nav({ side: 'prev' })`, is fine), a `style={{…}}` object, or an HTML element with classes but no `data-testid`;
  - on mobile, a `style={{…}}` object, or a React Native element (anything imported from a `react-native…` package) with a style but no `testID`.
- **`lint:texts`** (`@apc/web` and `@apc/mobile`): the guard in `packages/domain/src/platform/locale/textGuard.ts` reads the same component files, but for the web's Storybook screens in `src/stories/`, and lists each text that looks Portuguese (a Portuguese letter or word) written in one instead of taken from a catalog. It can't know every word, so review still looks for loose text.
- **`react-native/no-inline-styles`** is an error in the mobile ESLint, tests included.
- A design-system component styled by a slot (`<Panel className={classes.rail()}>`) needs no id: it keeps its own.

## Architecture Docs

Two visual documents describe the project, with Mermaid diagrams that GitHub renders, in English and Portuguese:

- [`docs/database.md`](docs/database.md): every table, its columns and keys, the relationships between the entities and the rules the schema enforces.
- [`docs/architecture.md`](docs/architecture.md): the apps and packages (`packages/tokens`, `packages/ui-spec`, `packages/domain`, `apps/web`, `apps/mobile`, `apps/desktop`, `apps/api`), how they depend on and talk to each other, and the technologies each one uses.

Always keep them up to date, **in the same pull request** as the change:

- Changing `apps/api/prisma/schema.prisma` (a table, column, key, relation, enum or delete rule) changes `apps/api/prisma/sqlite/schema.prisma` the same way, with a migration for each database, and updates `docs/database.md`. Lint fails when the two schemas' models differ.
- Adding, removing or renaming an app, a package or a module of `@apc/tokens`, `@apc/ui-spec` or `@apc/domain`, changing how the parts talk to each other, or adding, removing or upgrading a main technology (a new major version included) updates `docs/architecture.md`.
- Update the diagrams and both languages together, and check the diagrams still render (Mermaid syntax errors show as an error box on GitHub). Use a `docs:` commit.

## Licenses

The project is all rights reserved ([LICENSE](LICENSE), `"license": "UNLICENSED"` in every `package.json`), and every package it installs is audited ([docs/licenses.md](docs/licenses.md)):

- **Adding or upgrading a dependency:** run `pnpm licenses:write` on Windows and commit `THIRD_PARTY_NOTICES.md`, its copy in the phone app's assets and `docs/licenses.md`, in the same pull request. CI's `pnpm licenses:check` fails when a shipped package is missing from the notices.
- **Dependabot's pull requests** (`.github/dependabot.yml`, every Monday, a week after each release): they change only the `package.json` files and the lockfile. Before merging one, check out its branch, add a commit with the notices above when the shipped packages changed, and, for a Playwright bump, the image tag in `ci.yml` and `pages.yml`, as the [`apc-dependency`](.claude/skills/apc-dependency/SKILL.md) skill says. Its CI doesn't run by itself: the workflows skip the runs Dependabot starts, and run when a person closes and reopens the pull request or pushes a commit to its branch. GitHub takes the skipped `lint-build-test` as passed, so never merge one before its CI has run and passed. Dependabot doesn't rebase it when `main` changes: comment `@dependabot rebase` on it.
- **Allowed licenses:** permissive ones only (`ALLOWED` in `scripts/licenses.mjs`). CI fails on any other, development dependencies included, unless it is reviewed in `REVIEWED`, with why it is fine in English and Portuguese. Never add a GPL, AGPL or SSPL package to what ships: it would ask to open the project's code.
- **Outside contributions** are only taken with a signed assignment of their rights (CLA).

## General Contribution Notes

- Prefer reusing existing components/utilities over introducing new ones.
- Do not add features, abstractions, or error handling beyond what the current task requires.
- **The Storybook is public:** every merge that changes `apps/web` or `packages/` publishes it on GitHub Pages, at `https://chriscamilo.github.io/apc-universal-repair/storybook/` (`.github/workflows/pages.yml`), so a new story shows there once merged. Stories show their own sample data only: no API, browser storage or desktop bridge, which `apps/web/src/stories/Stories.test.ts` checks. The site's root page is `docs/site/index.html`.
- **The web app's demo changes with the API,** in the same pull request. The demo on GitHub Pages (`/demo/`) answers the API in the browser (`apps/web/src/demo/demoApi.ts`), so adding, removing or changing an API route, or what it answers, changes the demo's stand-in too, and the route's entry in `@apc/domain/api-routes`, the list of routes and response schemas both follow. CI checks it: `apps/api/src/apiRoutes.test.ts` fails when the API's routes or their response schemas differ from the list, and `apps/web/src/demo/demoRoutes.test.ts` when the demo's routes differ from it or its answers don't parse with those schemas (a new route needs a call there too). The demo's E2E runs in the Pages workflow on every pull request that touches `apps/api`, `apps/web` or `packages/`.
