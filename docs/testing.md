# Testing · Testes

[🇺🇸 English](#-english-us) · [🇧🇷 Português](#-português-brasil)

How the project's tests are laid out, how to run them, where to read their reports and how to keep them up. The rules every test follows (titles, the comment above each test, reduced motion, screen sizes) are in [AGENTS.md](../AGENTS.md#testing); this page explains how they are put in place, mostly for the Playwright suites. The QA process as a whole, from the task to the installed app, with the gates, checklists, bug and release routines and the known gaps, is the site's [QA page](https://chriscamilo.github.io/apc-universal-repair/qa.html) (`docs/site/qa.html`): a rule changed here or in AGENTS.md changes there too.

Como os testes do projeto estão organizados, como rodá-los, onde ler os relatórios e como mantê-los. As regras que todo teste segue (títulos, o comentário acima de cada teste, movimento reduzido, tamanhos de tela) estão no [AGENTS.md](../AGENTS.md#testing); esta página explica como elas são aplicadas, sobretudo nas suítes do Playwright. O processo de QA como um todo, da task ao app instalado, com os gates, os checklists, as rotinas de bug e de release e os riscos conhecidos, está na [página de QA](https://chriscamilo.github.io/apc-universal-repair/qa.html) do site (`docs/site/qa.html`): uma regra mudada aqui ou no AGENTS.md muda lá também.

```mermaid
flowchart LR
    subgraph web["apps/web"]
        e2e["e2e/*.spec.ts<br/>playwright.config.ts"]
        demo["e2e-demo/*.spec.ts<br/>playwright.demo.config.ts"]
    end
    subgraph desktop["apps/desktop"]
        electron["e2e/*.spec.ts<br/>playwright.config.ts"]
    end
    subgraph mobile["apps/mobile"]
        detox["e2e/*.e2e.ts<br/>.detoxrc.js"]
    end

    e2e -- "vite :5173 → /api proxy" --> api["API dev :3333<br/>(health only)"]
    e2e -. "page.route stand-ins<br/>stubs/: items.ts · users.ts · session.ts" .-> e2e
    demo -- "serve-pages.mjs :4174" --> site[("site/demo<br/>demo build, API in the browser")]
    electron -- "_electron.launch" --> app["dist/main.js + web build"]
    app --> stub["stubApi.ts<br/>(smoke, window, notifications, print)"]
    app --> bundled["server/ it ships<br/>(bundled.spec.ts)"]
    detox -- "Detox · Android emulator" --> apk["release APK<br/>(-Papc.e2e=true)"]
    apk -- "HTTPS, paired · 10.0.2.2" --> realapi["the API, one per spec file<br/>seeded SQLite (support/server.ts)"]
```

---

## 🇺🇸 English (US)

### Kinds of tests

| Kind | Tool | Where | Command |
|---|---|---|---|
| Unit (shared, API) | Node test runner (`tsx --test` on the API) | `packages/*/src/**/*.test.ts`, `apps/api/src/**/*.test.ts` | `pnpm test` |
| API against a database | Node test runner, one file at a time | `apps/api/src/**/*.db-test.ts` | `pnpm --filter @apc/api test:db` |
| Component (web) | Vitest Browser Mode, Chromium through the Playwright provider | next to the component, in its folder, `apps/web/src/**/*.test.tsx` | `pnpm test` |
| Screenshot (web) | Vitest Browser Mode's `toMatchScreenshot`, in Playwright's image on CI | next to the component, `apps/web/src/**/*.screenshot.test.tsx` | `pnpm --filter @apc/web test:screenshots` ([Screenshot tests](#screenshot-tests)) |
| Mobile | Jest with `react-test-renderer` | beside each file, `apps/mobile/src/**/*.test.tsx` | `pnpm test` |
| Desktop main process | Node test runner | `apps/desktop/src/**/*.test.ts` | `pnpm test` |
| **E2E (web)** | Playwright Test | `apps/web/e2e/*.spec.ts` | `pnpm --filter @apc/web test:e2e` |
| **E2E (web demo)** | Playwright Test | `apps/web/e2e-demo/*.spec.ts` | `pnpm --filter @apc/web test:e2e:demo` |
| **E2E (desktop)** | Playwright's Electron support | `apps/desktop/e2e/*.spec.ts` | `pnpm --filter @apc/desktop test:e2e` |
| **E2E (phone)** | Detox through Jest, on an Android emulator | `apps/mobile/e2e/*.e2e.ts` | `pnpm --filter @apc/mobile test:e2e` ([How the phone E2E run](#how-the-phone-e2e-run)) |

`pnpm test:e2e` at the root runs Turbo's `test:e2e`, which builds first (`dependsOn: ["build"]`) and then runs the web, desktop and phone E2E; the phone's needs its APKs built and an emulator ([Running the tests](#running-the-tests)). The demo's E2E is run on its own. `pnpm test:coverage` runs the unit and component tests measuring their coverage ([Code coverage](#code-coverage)).

### The three Playwright suites

| | Web (`apps/web/playwright.config.ts`) | Demo (`apps/web/playwright.demo.config.ts`) | Desktop (`apps/desktop/playwright.config.ts`) |
|---|---|---|---|
| Runs against | Vite dev server on :5173, which proxies `/api` to the dev API on :3333 | The Pages site in `site/`, served by `scripts/serve-pages.mjs` on :4174 under `/apc-universal-repair/demo/` | The compiled app (`dist/main.js`) with the web build, opened by `_electron.launch` |
| Servers started | `pnpm --filter @apc/api run dev` and `pnpm dev` (`webServer`), reused locally only with `E2E_REUSE=1` | `serve-pages.mjs` | None: each spec starts its stand-in API or the app's own server |
| Projects | `desktop` 1280×720, `mobile` 360×780 (touch, `isMobile`), each run by two projects of its name: the specs and the [features](#writing-a-feature) | the same two | none (one Electron app) |
| Parallelism | `fullyParallel`, at most 4 workers, as one Vite serves them all | `fullyParallel` | `workers: 1`, 60 s per test |
| Retries | 2 on CI, 0 locally; a test that passes only on a retry fails the run | same | same |
| Reporter | `list` + `html` locally; `github` + `html` on CI | same, in `playwright-report-demo/` | same |
| Trace | `retain-on-failure` locally, `on-first-retry` on CI | same, in `test-results-demo/` | same, recorded by `launchApp` (see [Reports](#reports-and-traces)) |
| Screenshot | `only-on-failure` | `only-on-failure` | `only-on-failure` |
| Motion | `reducedMotion: "reduce"` | `reducedMotion: "reduce"` | `reduceMotion(app)` from `e2e/reducedMotion.ts` |

`forbidOnly` is on in CI, so a `test.only` left behind fails the run. So is `failOnFlakyTests`: the retries still run and record a trace, but a test that failed and then passed on a retry fails the job, with that trace in its report. A flaky test is a bug, in the test or in the app, and gets fixed ([Keeping the tests up](#keeping-the-tests-up)), not hidden by the retries.

### Files

```
apps/web/
├── playwright.config.ts        # web E2E
├── playwright.demo.config.ts   # demo E2E
├── tsconfig.e2e.json           # typechecks e2e/, e2e-demo/, features/ and both configs
├── features/                   # the @smoke flows as Gherkin features, and their steps (Writing a feature)
├── .features-gen/              # the tests bddgen writes from them, in .gitignore
├── e2e/
│   ├── support/
│   │   ├── fixtures.ts         # test and expect for every spec: session, stock, users, API guard
│   │   ├── expect.ts           # expect with not.toScrollSideways() and toBeAccessible(); rgb() for computed colors
│   │   ├── accessibility.ts    # KNOWN_VIOLATIONS: axe's violations that have their bug issue
│   │   ├── sizes.ts            # atNotebookSizes(): a check at 1360×768 and 1360×689
│   │   ├── api.ts              # apiUrl(): the RegExp a stand-in routes an API path by
│   │   └── inventory.ts        # openInventory(), layout(): the Inventory specs' shared steps
│   ├── stubs/
│   │   ├── session.ts          # signIn(): a saved session before the page loads
│   │   ├── users.ts            # serveUsers(): stand-in for sign-up, login, logout, tutorial
│   │   └── items.ts            # serveItems(), savedItem(): stand-in for /items and the item lists
│   ├── data/
│   │   └── items.ts            # item(): a test item from the fields that matter; ITEMS: the Inventory specs' items
│   ├── locators/               # the elements the specs find, one file per style-id scope:
│   │   ├── common.ts           # dialog(), modals(), dataTable(), pagination(), options(), toasts(), tour()
│   │   ├── auth.ts             # loginForm(), registerForm(), logIn()
│   │   ├── dashboard.ts        # dashboard(), userMenu(), aboutDialog(), logOut()
│   │   ├── inventory.ts        # inventory(), itemForm(), itemDetails(), deleteDialog(), manageLists()…
│   │   ├── notifications.ts    # bell()
│   │   ├── catalog.ts          # catalog()
│   │   └── setup.ts            # what only the desktop shows: serverSettings(), recoveryKey(), devices()…
│   ├── api-guard.spec.ts       # checks the guard fails a call no stand-in answers
│   ├── stand-ins.spec.ts       # checks the stand-ins against @apc/domain/api-routes
│   ├── seed.spec.ts            # where Playwright's test agents start (below)
│   └── <screen-or-flow>.spec.ts # one per screen or flow: inventory-list, inventory-form, inventory-details,
│                               # catalog-tree-editing, login, register, user-menu…
├── e2e-demo/
│   └── demo.spec.ts
└── specs/                      # the test plans of Playwright's planner agent

apps/desktop/
├── playwright.config.ts
└── e2e/
    ├── support/fixtures.ts     # test and expect for every spec: launchApp, stubApi, logIn()
    ├── reducedMotion.ts        # reduceMotion(app): every window reports reduced motion
    ├── stubApi.ts              # startStubApi(items): a stand-in API on a free port
    ├── stub-api.spec.ts        # checks stubApi.ts against @apc/domain/api-routes
    ├── smoke.spec.ts           # sign in, restart, bridge without Node, installer's database choice
    ├── window.spec.ts          # the 1360×689 notebook window
    ├── notifications.spec.ts   # Windows notifications
    ├── print.spec.ts           # the sections' cards saved as a PDF
    └── bundled.spec.ts         # the server the app ships: SQLite key, import, ports, tray, PostgreSQL

apps/mobile/
├── .detoxrc.js                 # the app (the release APK and its test APK), the emulator, the Jest runner
├── android/app/src/androidTest/…/DetoxTest.kt   # the test APK's entry, which Detox runs the app from
├── scripts/test-e2e.ts         # `test:e2e`: runs Detox, then closes the emulator it booted
└── e2e/
    ├── jest.config.js          # Detox's Jest runner: one file at a time, 4 minutes per test
    ├── tsconfig.json           # typechecks e2e/ apart from the app (`pnpm typecheck`)
    ├── support/
    │   ├── server.ts           # useTestServer(): the real API for a spec file, on HTTPS, with a seeded SQLite
    │   ├── computer.ts         # the server's computer: pairingInvite(), markTutorialSeen(), serverItems()…
    │   ├── device.ts           # launchFreshApp(): reduced motion and a fresh install; unsynced() for toasts
    │   ├── step.ts             # step(): names a part of a test, and saves its screenshot when asked
    │   └── tags.ts             # tagged(): the TEST_TAGS at the end of a test's title
    ├── locators/               # the elements the specs find, one file per style-id scope:
    │   ├── common.ts           # button(), field(), toast(), tour()
    │   ├── auth.ts             # connectScreen(), pair(), logIn()
    │   ├── dashboard.ts        # dashboard(), notifications(), userMenu()
    │   └── inventory.ts        # inventory(), itemForm(), fillItem()
    └── <area>-<screen-or-flow>.e2e.ts   # auth-pairing, dashboard-bottom-bar, inventory-list, inventory-form
```

Test data shared with the other kinds of tests lives in `@apc/domain`: `TEST_USERS` (`@apc/domain/test-users`), `testItem()` (`@apc/domain/test-items`), `itemListsOf()` (`@apc/domain/test-lists`). Screen sizes come from `@apc/ui-spec/screens`, messages from the shared modules (`LOGIN_MESSAGES`, `REGISTER_MESSAGES`…), so a test never repeats a number or a message.

### How the web E2E stand in for the API

The web E2E don't depend on a database. Apart from `health.spec.ts`, which checks the web app reaches the real API through the proxy (`page.request` doesn't go through the page's routes), every spec answers the API in the page with `page.route`.

Every spec imports `test` and `expect` from `e2e/support/fixtures.ts`, not from `@playwright/test`. Its `page` starts with:

- **a test user logged in,** unless the spec says `test.use({ signedIn: false })`, as the login, sign-up and guard specs do for the screens before the login;
- **the spec's stock:** `test.use({ stock: { items: ITEMS } })` for the items `GET /api/items` answers with, copied for each test; none by default;
- **Portuguese,** unless the spec says `test.use({ language: "en-US" })`, which saves English on the device before the page loads; the locators take the same language (`loginForm(page, "en-US")`) and read their names from the catalogs;
- **the users' stand-in,** whose list a test reads from the `users` fixture to check a sign-up;
- **the API guard:** any `/api/**` call no stand-in or test answered gets a 501, and the test fails after it ends, listing each call. So a test never reaches whatever API listens on port 3333, and a call a test forgot shows up in its result.

The fixtures use these stand-ins, which a test may also start itself, with items of its own:

- **`signIn(page, tutorialSeen?, user?)`** saves a test user's session in `localStorage` with `addInitScript`, before any script of the app runs, so a test starts on the Dashboard. The token is `token-<id>`, which no stand-in checks. Marking the tutorial seen is answered with a 204.
- **`serveUsers(page)`** answers sign-up (`POST /api/users`), login (`POST /api/sessions`), the tutorial and logout, from `TEST_USERS` and whoever signs up meanwhile. It returns the users it knows, so a test can check a sign-up.
- **`serveItems(page, stock, onQuery?)`** answers `GET /api/items` with search, filters, sorting and pages as the API does, and the item lists (create, rename, merge, delete). `stock` is read on every request, so a test may change it as it goes. Methods other than GET on `/api/items` fall through (`route.fallback()`) to the routes the test registered **before** it.
- **`savedItem(sent, held?)`** builds what the API answers for a create or an edit.

Playwright tries the routes last registered first. The fixtures register the guard first, so it is tried last, then the session and the stock, then the users; the test's own routes come after all of them. So a test that answers a write itself registers its `page.route("**/api/items", …)` before its own `serveItems`, and a test that must override a GET (an expired session, an API error) registers it after. A test never calls `page.unrouteAll()`, which would take the guard away too.

A route is matched by a glob (`"**/api/items"`) or a RegExp (`apiUrl("/items")` from `e2e/support/api.ts`, for a path with any query), never by a function. Playwright can't hand a function to the browser's side, so one route matched by a function sends every request of the page to the test to ask whether it matches, Vite's few hundred modules on each load included, and each load takes up to twice as long.

Routes, `localStorage` and the init scripts belong to the test's own browser context, which Playwright throws away after each test: no `afterEach` is needed to clean up.

### How the desktop E2E run

Every spec imports `test` and `expect` from `e2e/support/fixtures.ts`. A test opens the app with the `launchApp` fixture, as often as it needs:

```ts
test("Desktop: …", { tag: [TEST_TAGS.setup] }, async ({ launchApp }) => {
  const { app, userData, server } = await launchApp({ files: { "installer-database.txt": "postgresql" } });
```

- **Its options:** `args` after the app's folder (`--hidden`), `files` to leave in `userData` first (the installer's answers, a `config.json`), the `userData` of an earlier launch of the same test, to open again (a restart), and the `port` for the shipped server.
- **It returns** the running app, its `userData` and the address of the server it uses.
- **Each launch gets its own `userData`** under the system's temporary folder (`apc-desktop-*`), so a test never touches the installed app's data. It also deletes `ELECTRON_RUN_AS_NODE` from the app's environment (with it set, Electron runs as plain Node) and makes every window report reduced motion.
- **Once the test ends, passed or failed,** every app it opened that is still running is closed, with the server it ships, and the `userData` folders it made are removed. So a failed assertion leaves no Electron, port or file for the next test on the one worker, and a test needs no `try/finally` and no last `app.close()`. It still closes an app itself to open the same `userData` again, or to check what quitting does.
- **Stand-in API** (the default, `smoke`, `window`, `notifications`, `print`): the worker-scoped `stubApi` fixture, started once for the spec's tests, whose address the app gets in `APC_API_URL`. It answers health (at the app's own version, so the app doesn't warn about a server at another one), the test users' login, the tutorial, logout, `/items` and empty item lists, only for requests that carry a test user's token and are addressed to `127.0.0.1`/`localhost`. `test.use({ stubStock: { items: ITEMS } })` gives `GET /items` its items.
- **The server the app ships** (`bundled`): `test.use({ server: "bundled" })`. No `APC_API_URL`, a free port in `APC_SERVER_PORT`, and the app's own SQLite in its `userData`. A fresh install shows its recovery key first, which `keepRecoveryKey()` keeps.
- **`logIn(page, user)`** types a user into the login and waits for the Inventory.
- **Elements come from the web E2E's locators** (`apps/web/e2e/locators/`), as an Electron window is a Playwright `Page`: `dashboard()`, `userMenu()`, `inventory()` and the rest, and `setup.ts` for what only the desktop shows, such as the Servidor dialog, the recovery key, the update notice and a device waiting for approval.
- **A failed test** gets a trace of each app it opened, which `launchApp` records ([Reports](#reports-and-traces)).

### How the update test runs

`apps/desktop/scripts/update-test.ts` takes an update the way a user's Windows does. It installs the latest release's installer silently, opens the app, signs a test user up and adds an item through its server. Then it installs the new build over it, and checks that the app opens with a window, its server answers at the new version, the SQLite key in `config.json` is the same, and the user logs in and finds the item.

- **Where it runs:** the Desktop workflow, on `windows-latest`. In the release, between packaging and publishing, a failure stops the release. On pull requests, its own job (`update`) runs when they change the installer (`apps/desktop/build/`, `electron-builder.yml`), the migrations, the desktop's `config.ts` or `database.ts`, or the test itself, and skips its steps otherwise.
- **Only on CI:** both installers carry the real app's `appId`, so on a computer with APC installed the first one would update it. The script refuses to run outside GitHub Actions' Windows runner, a new machine each time. To try an update on your own Windows, follow the installer tests' procedure instead ([apc-installer](../.claude/skills/apc-installer/SKILL.md)).
- **Its own data and port:** the app runs with a `userData` folder of its own (`APC_USER_DATA`) and a free port (`APC_SERVER_PORT`). When the test fails, that folder is uploaded in the `desktop-update-test-data` artifact, kept 7 days: the app's and the server's logs, `config.json` and the database.

### How the phone E2E run

Detox drives the phone app's release build on an Android emulator, through Jest (`e2e/jest.config.js`). Before each step it waits for the app to settle (its network calls, timers and animations), so a test never waits a fixed time. The build is the release made for the emulator's x86_64 with `-Papc.e2e=true` (`pnpm --filter @apc/mobile build:e2e`), with the test APK Detox runs it from; that build turns plain HTTP on for Detox's own connection to the app, which a release keeps off ([Architecture](architecture.md#phone-app-release--release-do-app-do-celular)).

- **The real API, not a stand-in:** each spec file starts the API with `useTestServer()` (`e2e/support/server.ts`), on a free port bound to `127.0.0.1`, with a SQLite file of its own in the system's temporary folder (`apc-e2e-*`), migrated and seeded with the test users and the seed's items. It answers HTTPS with a certificate made for the run, as a computer at home does, and stops, its folder removed, once the file's tests end. A test turns it off as the computer goes off (`pauseServer()`) and on again on the same port, with the same database and certificate (`resumeServer()`), to see the phone work away from it. So a test reaches no other server, and the phone's sync, which a stand-in would have to copy, runs as it does at the shop.
- **The computer's side:** `e2e/support/computer.ts` plays the computer, logging a test user in with a device key of its own, as the desktop app does. `pairingInvite()` gives what its Servidor dialog shows: the address as the emulator reaches it (`10.0.2.2:<port>`), the certificate's fingerprint and an entry code. `markTutorialSeen()` marks the Inventory's tutorial seen on the user, and `serverItems()` and `serverItemOnceSynced()` read what the server holds, to check what the phone sent, and `changeServerItem()` edits an item as the computer's Inventory does. The API trusts a device whose requests come from its own computer at once, and the emulator's come from `127.0.0.1`, so no device waits for approval.
- **A fresh install for each login:** `launchFreshApp()` (`e2e/support/device.ts`) sets the emulator's animation scales to 0, which React Native reads as reduced motion, hides Android's "isn't responding" dialogs, which a newly booted emulator shows over the app, and opens the app as a new install. `logIn(server)` (`e2e/locators/auth.ts`) then pairs it by typing in the codes, as a phone without a camera does, for a user who has seen the tutorial: the Dashboard on the Inventory, as most tests start. The pairing spec starts from the connect screen instead.
- **Elements through `e2e/locators/<scope>.ts`,** as the web E2E's: by the label Android reads out (`by.label`), then the text (`by.text`), then the style id (`by.id`) for what has neither, with no assertions. Android has a button's, a tab's, a header's and a toast's text in capitals, as their style shows it, so `button()` and `toast()` take the texts as the catalogs write them and match them in capitals. The texts come from the catalogs (`PHONE_TEXTS`, `INVENTORY_SCREEN_TEXTS`…), in the language the locator is given, Portuguese by default.
- **A toast** shows on a timer, which Detox would wait out before looking: the step that shows it and the check run inside `unsynced()`, which turns Detox's wait off for them.
- **Steps:** a test is split into `step(title, run)` (`e2e/support/step.ts`), titled in English after what each checks, as the web's `test.step`. A failure starts with the step it broke in. With `--screenshots`, each step also saves the screen it ended on ([Running the tests](#running-the-tests)).
- **Writing one:** the rules of [Writing a test](#writing-a-test) hold, with `Mobile:` as the prefix, the tags at the end of the title through `tagged()` ([Tags](#tags)), a spec per screen or flow named `<area>-<screen-or-flow>.e2e.ts`, and one test in English per screen. Jest runs the files one at a time (`maxWorkers: 1`), as there is one emulator. Besides them:
  - **No fixed waits:** Detox already waits for the app to settle. For what takes longer, such as a sync, use `waitFor(…).withTimeout()` or `serverItemOnceSynced()`.
  - **Check what reached the server,** not only the screen: the phone shows a change before it is sent, so a card alone doesn't prove it was saved.
  - **Scroll to an element before tapping it,** with `waitFor(…).toBeVisible().whileElement(…).scroll()`: what fits on one emulator's screen is below the fold on a 360×780 one. Scroll to what a step checks too: `toHaveText()` and `toExist()` pass on an element off the screen, which the user doesn't see and the screenshot doesn't show; `toBeVisible()` doesn't.
  - **Mind the keyboard,** which covers what is under it: a tap on a covered button lands on a key or on a suggestion, which changes the text typed. Close it first with `tapReturnKey()`. When a user couldn't reach the button either, the app is wrong, not the test.
  - **Create the data through the API** (`e2e/support/computer.ts`) or take it from the seed, and go through the screens only for what the test checks.
  - **Each file starts from a fresh install,** with its own server, and counts on nothing another file left.
- **The emulator** is one of the tests' own, `APC_E2E` or the one `DETOX_AVD` names, which Detox boots when it isn't running. `test:e2e` (`apps/mobile/scripts/test-e2e.ts`) closes the one it booted, and leaves one that was already open. Detox uninstalls the app from it before each login, with its data, so it never runs on an emulator where the app holds real data ([Running the tests](#running-the-tests)).

### Tags

Every Playwright test, web, demo and desktop, has one area tag and the kind tags that apply. They come from `TEST_TAGS` in `@apc/domain/test-tags`, so a typo doesn't compile:

```ts
test("Web: the web app reaches the API", { tag: [TEST_TAGS.setup, TEST_TAGS.smoke] }, async ({ page }) => {
```

A feature writes the same values as Gherkin tags, `@inventory @smoke` ([Writing a feature](#writing-a-feature)).

| Tag | Tests |
|---|---|
| `@auth`, `@dashboard`, `@catalog`, `@inventory`, `@notifications`, `@setup` | The area: the style-id scope the test covers. Each test has exactly one. |
| `@smoke` | The flows a release needs: the web app reaching the API, the login, the Inventory's list, creating and editing an item, browsing the Catalog down to an engine sheet, the desktop's sign-in, and on the phone the pairing, the Inventory's list, the item form and the Catalog down to an engine sheet |
| `@layout` | Sizes and scrolling |
| `@theme` | The styles and modes |
| `@a11y` | A screen's accessibility: `await expect(page).toBeAccessible()` runs axe and fails on a serious or critical violation, listing each with its elements. A violation that has its bug issue is in `KNOWN_VIOLATIONS` (`e2e/support/accessibility.ts`): the check leaves it out and names the issue in an `issue` annotation, until the pull request that fixes it removes the entry. When its issue finds axe wrong, the entry stays, with the link to axe-core's issue that says so, until the axe release that fixes it |
| `@motion` | A motion, with reduced motion off |
| `@demo` | The demo, as Pages serves it |
| `@bundled` | The desktop app with the server it ships, much slower than with the stand-in API |
| `@desktop-only` | A desktop screen: the web's `mobile` project leaves it out (`grepInvert` in `playwright.config.ts`) instead of skipping it |
| `@mobile-only` | A phone screen, such as the Dashboard's bottom bar: the web's `desktop` project leaves it out, the same way |

The title keeps its prefix (`Web:`, `Desktop:`), and the tags follow it in the report. A test skipped until an issue is done says so in an `issue` annotation, with the issue's link.

The phone's Detox tests carry the same tags at the end of their titles, through `tagged()` (`apps/mobile/e2e/support/tags.ts`), as Jest has no tags of its own: `pnpm --filter @apc/mobile test:e2e -t @smoke` runs the `@smoke` ones.

### Coverage map

What each E2E test checks, by area and by screen or flow, so a test that would repeat another shows before it is written. **Projects** says where it runs: both web projects (`desktop` 1280×720 and `mobile` 360×780), one of them (the test is `@desktop-only` or `@mobile-only`), the compiled app in Electron (the desktop E2E), or the phone app on an Android emulator (the phone E2E). **Spec** is `apps/web/e2e/<spec>.spec.ts`, or a Gherkin feature, `<name>.feature`, in `apps/web/features/`; `demo` is the demo's (`apps/web/e2e-demo/`), `desktop/<spec>` the desktop app's (`apps/desktop/e2e/`), and `mobile/<spec>` the phone app's (`apps/mobile/e2e/<spec>.e2e.ts`). **Kinds** lists its kind tags besides the area's. Each behavior is checked by one test; a test that adds, removes or moves a check updates its row ([Writing a test](#writing-a-test)).

#### Auth (`@auth`)

| Screen or flow | Checks | Spec | Projects | Kinds |
|---|---|---|---|---|
| Login | the brand and the form | `login` | both | `@layout` |
|  | the fields, a wrong user, the session saved | `login.feature` | both | `@smoke` |
|  | the forgotten-password notice | `login` | both |  |
|  | fits a 1360×768 notebook | `login` | desktop | `@layout` |
|  | in English: the form, what is missing, the Dashboard after it | `login` | both |  |
|  | the demo's login comes filled in | `demo` | both | `@demo` |
| Sign-up | signs up, lands on the Dashboard, logs in again | `register` | both |  |
|  | the fields, and the link back to the login | `register` | both |  |
| Route guard | logged out: to the login and back | `guard` | both |  |
|  | an unknown path asks for the login | `guard` | both |  |
|  | logged in: skips the login | `guard` | both |  |
|  | an expired session, said on the login | `guard` | both |  |
| Desktop app | signs in; window size; session, theme and tab kept after a restart | `desktop/smoke` | Electron | `@smoke` |
|  | a waiting phone is authorized and listed | `desktop/devices` | Electron |  |
| Phone app | pairs by typing in the computer's codes, and opens on the Inventory | `mobile/auth-pairing` | Android | `@smoke` |
|  | an entry code the server refuses is said, and nothing pairs | `mobile/auth-pairing` | Android |  |
| Accessibility | the login: axe finds no serious violation | `login` | both | `@a11y` |
|  | the sign-up: axe finds no serious violation | `register` | both | `@a11y` |

#### Dashboard (`@dashboard`)

| Screen or flow | Checks | Spec | Projects | Kinds |
|---|---|---|---|---|
| Tabs and routes | opens on the Inventory; the header or the bottom bar | `dashboard` | both |  |
|  | each tab's route; the last tab remembered | `dashboard` | both |  |
|  | a tab being built opens behind its notice | `dashboard` | both |  |
|  | the agents' seed: the Inventory tab opens (also in the first Dashboard test; kept as the agents' start) | `seed` | both |  |
|  | a link to a demo route opens it | `demo` | both | `@demo` |
|  | a path outside the demo: the site's 404 | `demo` | both | `@demo` |
| Layout | the page never scrolls; the header stays | `dashboard` | desktop | `@layout` |
|  | the bottom bar: order, routes, scrolling, Conta | `dashboard` | mobile | `@layout` |
| User menu | dark mode and style, kept after a reload | `user-menu` | both | `@theme` |
|  | Sair ends the session, keeps the preferences | `user-menu` | both |  |
|  | reordering the tabs by dragging | `user-menu` | both |  |
|  | Idioma: the whole session in English and back, kept after a reload | `user-menu` | both |  |
|  | Sobre esta versão: the version and its notes | `desktop/bundled` | Electron | `@bundled` |
|  | with English chosen, About this version shows the English notes | `desktop/bundled` | Electron | `@bundled` |
| Theme | each style and mode's colors and display font | `theme` | both | `@theme` |
| Phone app | the bottom bar: each tab, Alertas, and Conta with the user | `mobile/dashboard-bottom-bar` | Android |  |
|  | in English: the user menu, the bottom bar and its tabs | `mobile/dashboard-bottom-bar` | Android |  |
| Accessibility | the shell and its user menu: axe finds no serious violation | `dashboard` | both | `@a11y` |

#### Inventory (`@inventory`)

| Screen or flow | Checks | Spec | Projects | Kinds |
|---|---|---|---|---|
| List | every item, its stock alerts and counter; the table's columns on the desktop, the cards on a phone | `inventory-list.feature` | both | `@smoke` |
|  | the panel fills the window in each state | `inventory-list` | desktop | `@layout` |
|  | only the list scrolls, also on a notebook | `inventory-list` | desktop | `@layout` |
|  | sorting through the API | `inventory-list` | both |  |
|  | the Colunas menu: columns shown and hidden, kept on the device | `inventory-list` | desktop |  |
|  | loading, error and empty states | `inventory-list` | both |  |
|  | − and + save an item's quantity, kept after a reload; an item brought to 0 shows out of stock | `inventory-list.feature` | both | `@smoke` |
|  | paging: page, size, search, delete, new item | `inventory-list` | desktop |  |
|  | another device's change shows when the window comes back, not under a form | `inventory-list` | both |  |
|  | loads more as it scrolls, keeps its place | `inventory-list` | mobile |  |
|  | an item of several brands: a row per brand | `inventory-list` | desktop |  |
|  | a card of several brands opens its details | `inventory-list` | mobile |  |
|  | in English: the search, counter, filters, headers and Mais ações | `inventory-list` | both |  |
| By section | the sections in order with their counts, a code search, the view kept on the device | `inventory-sections.feature` | both | `@smoke` |
|  | the section bar turns a section off | `inventory-sections.feature` | desktop | `@smoke` |
|  | − and + save a part's quantity, kept after a reload; a part brought to 0 shows out of stock | `inventory-sections.feature` | both | `@smoke` |
|  | the sections printed as cards: only those chosen, one from its own button, a long one going on to the next A4 sheet | `inventory-sections-print.feature` | both | `@smoke` |
| Fields to check | a field shows in danger with "Conferir" until confirmed in the details; "A conferir" lists the items with any | `inventory-check.feature` | both | `@smoke` |
|  | the cards saved as a PDF of A4 pages, with no print dialog | `desktop/print` | Electron |  |
|  | the compiled app's layout in a notebook's window | `desktop/window` | Electron | `@layout` |
|  | the demo opens logged in, with its notice | `demo` | both | `@demo` `@layout` |
| Toolbar | the buttons at the panel's right edge | `inventory-toolbar` | desktop | `@layout` |
|  | the round + over a page that scrolls | `inventory-toolbar` | mobile | `@layout` |
|  | the Mais ações menu: its actions, by mouse and keyboard | `inventory-toolbar` | desktop |  |
|  | the header's ⋯ and its sheet | `inventory-toolbar` | mobile |  |
|  | the lists, CSV and About dialogs fill the screen | `inventory-toolbar` | mobile |  |
|  | the item dialogs close on the ×, sending nothing | `inventory-toolbar` | both |  |
| Search and filters | the search by name or part code | `inventory-search-filters` | both |  |
|  | the search by an original code | `inventory-search-filters` | both |  |
|  | the Filtros menu's query, sent on Aplicar | `inventory-search-filters` | desktop |  |
|  | the phone's filter sheet: counts, sort, Limpar, Escape | `inventory-search-filters` | mobile |  |
|  | the stock status chips, one at a time | `inventory-search-filters` | both |  |
|  | an item of two vehicles, found by each | `inventory-search-filters` | both |  |
| Item form | adding and editing an item | `inventory-form.feature` | both | `@smoke` |
|  | a part code in use, named as it is typed | `inventory-form` | both |  |
|  | names created with + Criar | `inventory-form` | both |  |
|  | photos copied from other items in the photo picker | `inventory-form` | both |  |
|  | the phone's form: chips, touch choices, two brands | `inventory-form` | mobile |  |
|  | a vehicle's generation and version, picked from the Catalog: saved, shown, filtered | `inventory-vehicle-generation` | both |  |
| Details | a row's details, editable after Editar | `inventory-details` | desktop |  |
|  | the phone's details: layout and their actions | `inventory-details` | mobile |  |
|  | duplicating, with or without the photos | `inventory-details` | both |  |
|  | deleting after the confirmation | `inventory-details` | both |  |
|  | the material and the short description | `inventory-material-description` | both |  |
| Photos | adding and removing photos | `inventory-photos` | both |  |
| Manage lists | renaming and cleaning up the lists | `inventory-lists` | both |  |
|  | a merged name keeps its items' filters | `inventory-lists` | both |  |
| CSV | importing: preview, errors, updates | `inventory-import` | both |  |
|  | exporting every page of the list as it is | `inventory-export` | both |  |
|  | exporting two sections as a spreadsheet: their items on the stock sheet, whatever the search, and their totals on the summary | `inventory-sections-export.feature` | both | `@smoke` |
|  | exporting for Mercado Livre: the zip with the listings and photos | `inventory-export` | both |  |
| Tutorial | the guided tutorial at the first login, its three parts in a row | `inventory-tutorial` | both |  |
|  | each of the three tutorials alone from Tutoriais, a part after the first making the test item | `inventory-tutorial` | both |  |
|  | an explanation of each feature from Tutoriais: the Mercado Livre export from Mais ações, the Catalog's brands and search, the bell on the open tab | `dashboard-tutorials` | both |  |
|  | the tour of a brand's photos from Tutoriais: two photos added, the first taken out and the second saved, by hand and with Fazer por mim, and skipped; the test item deleted at the end | `inventory-photos-tutorial` | both |  |
|  | the tour of importing a CSV from Tutoriais: the template downloaded, the sample file of two test items read, imported and shown, by hand and with Fazer por mim, and skipped; the test items deleted at the end | `inventory-import-tutorial` | both |  |
|  | the tour of the lists from Tutoriais: two test categories added, the first renamed, joined into the second and the second deleted, by hand and with Fazer por mim, and skipped; the other categories left as they were | `inventory-lists-tutorial` | both |  |
|  | the tour of a model's tree in the Catalog from Tutoriais: a test model built down to an engine with its sheet, a second version moved up, by hand on the desktop's tree and a phone's sheets and with Fazer por mim, and skipped; the test model taken out of the catalog | `catalog-tree-tutorial` | both |  |
| Demo | the demo's find, filter, add, edit, delete | `demo` | both | `@demo` |
| Phone app | the server's items, their stock alerts and counter | `mobile/inventory-list` | Android | `@smoke` |
|  | a stock status chip leaves only its items | `mobile/inventory-list` | Android |  |
|  | adding an item through the form, then editing its stock: the card and the server get both | `mobile/inventory-form` | Android | `@smoke` |
|  | by section: a section opened, − and + reaching the server, one waiting while it is off, Android's back, a code search | `mobile/inventory-sections` | Android |  |
|  | with the server off, a stock change and a new item wait on the phone, and reach the server once it is back | `mobile/sync-offline` | Android |  |
|  | a minimum stock changed on the computer and on the phone: the conflict is shown, the phone's kept, and the server ends with it | `mobile/sync-offline` | Android |  |
| Accessibility | the list, with stock alerts: axe finds no serious violation | `inventory-list` | both | `@a11y` |
|  | the item form: axe finds no serious violation | `inventory-form` | both | `@a11y` |
|  | the item details: axe finds no serious violation | `inventory-details` | both | `@a11y` |
|  | the print dialog: axe finds no serious violation | `inventory-print` | both | `@a11y` |

#### Catalog (`@catalog`)

| Screen or flow | Checks | Spec | Projects | Kinds |
|---|---|---|---|---|
| Browsing and search | brands, models and engine sheets | `catalog.feature` | desktop | `@smoke` |
|  | the searches: brands, models, parts by code | `catalog` | desktop |  |
|  | a brand to an engine sheet and back | `catalog.feature` | mobile | `@smoke` |
|  | a part found by code opens | `catalog` | mobile |  |
|  | fits a 1360×768 notebook without scrolling the page | `catalog` | desktop | `@layout` |
| Editing | the tree: add, rename, move, delete | `catalog-tree-editing` | desktop |  |
|  | deleting a brand after confirming | `catalog-tree-editing` | desktop |  |
|  | an engine and its sheet | `catalog-engine-sheet` | desktop |  |
|  | an engine copied to another period, by buttons and keys | `catalog-engine-sheet` | desktop |  |
|  | the phone: a brand down to a sheet, rename, delete | `catalog-editing-phone` | mobile |  |
|  | the phone: deleting a brand | `catalog-editing-phone` | mobile |  |
|  | the demo merges a brand into another | `demo` | both | `@demo` |
| Car sheets | a sheet's part opens its details | `catalog-car-parts` | both |  |
|  | a sheet opens the Inventory filtered | `catalog-car-parts` | both |  |
| Accessibility | the tree and a sheet, or a phone's brands: axe finds no serious violation | `catalog` | both | `@a11y` |
| Phone app | the migrated Catalog from the bottom bar: Chevrolet down to the Opala Diplomata's 1986 4.1 sheet, back to the models by ← and to the brands by Android's back | `mobile/catalog` | Android | `@smoke` |

#### Notifications (`@notifications`)

| Screen or flow | Checks | Spec | Projects | Kinds |
|---|---|---|---|---|
| Bell | the latest toasts, per user | `notifications` | desktop |  |
|  | the phone's Alertas screen | `notifications` | mobile |  |
|  | how long a toast stays | `notifications` | desktop |  |
|  | the minimum-stock warning, once | `notifications` | both |  |
|  | Windows notifications; a click opens the bell | `desktop/notifications` | Electron |  |
| Toasts | the success toast in every style and mode | `toast` | both | `@theme` |
|  | the error toast in every style and mode | `toast` | both | `@theme` |
|  | the warning toast in every style and mode | `toast` | both | `@theme` |
|  | the info toast in every style and mode | `toast` | both | `@theme` |
|  | a toast's motion | `toast` | both | `@motion` |
|  | a toast with reduced motion | `toast` | both | `@motion` |
| Accessibility | the bell with a count and open: axe finds no serious violation | `notifications` | both | `@a11y` |

#### Setup (`@setup`)

| Screen or flow | Checks | Spec | Projects | Kinds |
|---|---|---|---|---|
| API | the web app reaches the API | `health` | both | `@smoke` |
|  | a call no stand-in answers fails the test | `api-guard` | both |  |
|  | a call no stand-in answers fails the scenario | `api-guard.feature` | both |  |
|  | the stand-ins cover the shared route list | `stand-ins` | both |  |
|  | the stand-ins answer with the API's bodies | `stand-ins` | both |  |
|  | savedItem answers as the API's item | `stand-ins` | both |  |
| Desktop app | the stand-in API covers the shared route list | `desktop/stub-api` | Electron |  |
|  | the stand-in API answers with the API's bodies | `desktop/stub-api` | Electron |  |
|  | the page gets only the bridge, no Node | `desktop/smoke` | Electron |  |
|  | the installer's database choice | `desktop/smoke` | Electron |  |
|  | runs the server it ships, data in userData | `desktop/bundled` | Electron | `@bundled` |
|  | a fresh install's offer to import | `desktop/bundled` | Electron | `@bundled` |
|  | the tray keeps the server on until Sair | `desktop/bundled` | Electron | `@bundled` |
|  | a PostgreSQL address that fails keeps SQLite | `desktop/bundled` | Electron | `@bundled` |
|  | importing an old server's SQLite file | `desktop/bundled` | Electron | `@bundled` |
|  | PostgreSQL chosen at install asks its address | `desktop/bundled` | Electron | `@bundled` |
|  | the SQLite file is encrypted, its key kept | `desktop/bundled` | Electron | `@bundled` |
|  | a backup before new migrations | `desktop/bundled` | Electron | `@bundled` |
|  | a server that can't start says why | `desktop/bundled` | Electron | `@bundled` |
|  | the tray keeps the SQLite key | `desktop/bundled` | Electron | `@bundled` |
|  | a missing or wrong key is asked for | `desktop/bundled` | Electron | `@bundled` |
|  | changing the SQLite key | `desktop/bundled` | Electron | `@bundled` |
|  | a key change cut short is ended | `desktop/bundled` | Electron | `@bundled` |
|  | a taken port, and moving to another | `desktop/bundled` | Electron | `@bundled` |
|  | the phone's access: HTTPS on the network | `desktop/bundled` | Electron | `@bundled` |
|  | started hidden at sign-in | `desktop/bundled` | Electron | `@bundled` |

### Writing a test

1. Put it in the spec of its screen or flow (`inventory-form.spec.ts` for the item form, `catalog-tree-editing.spec.ts` for editing the Catalog's tree). A spec covers one screen or flow and is named after it, its area first when the area has more than one (`<area>-<screen-or-flow>.spec.ts`); a new screen or flow gets a new spec. The area tag stays on every test, so `--grep @inventory` still runs all of an area's.
2. Title it with the prefix, `Web:` or `Desktop:`, and the behavior in English; write what it checks and why in a comment right above it ([AGENTS.md](../AGENTS.md#writing-tests)). Give it its area tag and the kind tags that apply ([Tags](#tags)).
3. Import `test` and `expect` from `./support/fixtures.ts` and start from the state it needs: the Dashboard with a test user is the default, `test.use({ signedIn: false })` for the screens before the login, `test.use({ stock: { items } })` or `serveItems()` with only the items that matter (`item()` from `./data/items.ts` fills in the rest). Answer every API call the test makes: the guard fails any it doesn't.
4. Find elements through `./locators/<scope>.ts`, the file of the scope of the element's style id: `itemForm(page, "Novo item").save`, `dataTable(page).rows`, and flows many specs repeat, such as `logIn()`, `fillItem()` and `deleteItem()`. An element a spec reaches more than once is added there, with no assertions. A locator finds an element as a user does, in this order: `getByRole` with the accessible name, `getByLabel`, `getByText`. It uses the style id (`getByTestId("inventory.inventory-tab.filters.count")`) for an element with no role or text of its own, and CSS only for what has none of these (`html`, `body`, `header`). The demo's spec and the desktop E2E use the same locators.
5. Assert with Playwright's web-first assertions (`toBeVisible`, `toHaveText`, `toHaveURL`), `expect.poll` for a value read from the page. Never wait a fixed time. A color in `toHaveCSS` comes from the theme through `rgb()`, a page that must not scroll sideways is checked with `await expect(page).not.toScrollSideways()`, and a new screen gets an `@a11y` test with `await expect(page).toBeAccessible()`, all from `./support/expect.ts`.
6. Check the minimum sizes: the test runs in both projects. A test that only holds on a desktop screen gets `TEST_TAGS.desktopOnly`, and the `mobile` project leaves it out; one that only holds on a phone's gets `TEST_TAGS.mobileOnly`, and the `desktop` project leaves it out. A test that differs on the phone reads Playwright's `isMobile` fixture, never the project's name. Screens that fill the window are also checked on a notebook, in full screen and in a window, with `atNotebookSizes(page, async (size) => …)` from `./support/sizes.ts`, naming `size` in each assertion's message.
7. A test about a motion turns it on for itself: `page.emulateMedia({ reducedMotion: "no-preference" })`.
8. Split a test with more than one idea, or longer than about 30 lines, into `test.step`s titled in English after what each checks (`await test.step("the copy keeps the photos", async () => { … })`). A failure's report and trace then name the step it broke in, not only a list of actions. The comment above the test keeps the why, in up to 3 lines. A flow in `./locators/` runs as a boxed step (`test.step(title, body, { box: true })`), so a failure inside `logIn()` or `fillItem()` points at the test's line, not into the locator file.
9. Look the screen or flow up in the [coverage map](#coverage-map) first: a behavior another test checks is left to it. Then add the test's row, and update the rows of a test you remove or whose checks move.
10. Write it in Portuguese, the apps' first language. Each screen keeps one test in English, with `test.use({ language: "en-US" })` and the locators in the same language, so a text left out of the catalogs shows up there.

### Writing a feature

The `@smoke` web flows are Gherkin features, which read as the flow a user goes through without the code: the login, the Inventory's list, adding and editing an item, and browsing the Catalog down to an engine sheet, with a scenario that checks the API guard holds in a feature too. [playwright-bdd](https://vitalets.github.io/playwright-bdd/) writes each feature as a Playwright test, so its scenarios run in both projects, on CI, with the fixtures, reports and traces of a spec.

```
apps/web/features/
├── <flow>.feature        # login, inventory-list, inventory-form, catalog, api-guard
└── steps/
    ├── fixtures.ts       # the features' test: the E2E's (session, stock, stand-ins, guard) merged with playwright-bdd's
    ├── common.ts         # the steps every feature may use
    └── <flow>.ts         # each flow's steps
```

1. A feature is one flow, named after it as a spec is. Its `Feature:` says in a line what the flow does. Each `Scenario:` is titled as a test, `Web:` and the behavior in English, with what it checks and why in a `#` comment right above it. A scenario starts from the task's acceptance criteria, when the task has them ([AGENTS.md](../AGENTS.md#acceptance-criteria)): it keeps their title and steps, or the review agrees on the change.
2. Tags are Gherkin tags with the values of `TEST_TAGS`: the area and `@smoke` on the feature, `@desktop-only` or `@mobile-only` on a scenario that holds on one screen only. A scenario that differs by screen is split in two, one per screen, never a step that reads `isMobile`; what they share goes in a `Background:` or a scenario of its own. `@fail` marks a scenario that must fail, as `test.fail()` does.
3. A step says what a user does or sees, in English and without the screen's texts: `When they send a wrong password`, `Then the login says it was refused, and the password is emptied`. Its code takes the texts from the catalogs (`LOGIN_MESSAGES`, `INVENTORY_SCREEN_TEXTS`…). A value the scenario is about, such as an item's name or the fields it fills in, goes in the step as a `{string}` or an `{int}`, or in a data table.
4. Steps are made with `Given`, `When` and `Then` from `steps/fixtures.ts`, so each scenario starts from the fixtures' state and every API call is answered by a stand-in. They find elements through `e2e/locators/` and use the stand-ins and the test data of `e2e/`, as a spec does. A flow that starts elsewhere extends the test with its options and makes its steps from it, exported so bddgen finds it: the login's `signedOutTest = test.extend({ signedIn: false })`. A step another feature has is reused, not written again.
5. bddgen writes the features' tests in `.features-gen/`, which is in `.gitignore`, and `test:e2e` runs it first. Each screen size has two projects with its name, one for the specs and one for those tests, so `--project=desktop` runs both. Never edit the generated tests: a failure is fixed in the feature or its steps.
6. A behavior a feature checks isn't checked again in a spec, and its row in the [coverage map](#coverage-map) names the feature.

### Writing tests with Playwright's agents

Claude Code can read the app as a test does, and plan, write and fix tests by running them, through Playwright's MCP and its test agents:

| | What it is | Where |
|---|---|---|
| `playwright` | Playwright's MCP (`@playwright/mcp` 0.0.80, on Playwright 1.63 and its Chromium): a browser at 1280×720 with a profile kept in memory, which Claude Code drives by the page's accessibility tree | `.mcp.json` |
| `playwright-test` | The test runner's MCP: it opens the page from a seed spec, records what the generator does, writes a test file, and runs and debugs the tests through `apps/web/playwright.config.ts` | `.mcp.json` |
| `playwright-test-planner`, `playwright-test-generator`, `playwright-test-healer` | Playwright's test agents, made by `playwright init-agents --loop=claude`, with the project's rules added | `.claude/agents/` |
| `e2e/seed.spec.ts` | The seed: the Dashboard with a test user and an empty stock, from the fixtures | `apps/web/` |
| `specs/` | The planner's test plans | `apps/web/` |

**Setting it up.** Open Claude Code at the repository's root and approve the two servers of `.mcp.json` when it asks; `/mcp` lists them. Both start through `cmd /c`, as Windows needs. The browser is Playwright's Chromium, downloaded with `playwright install chromium` ([Running the tests](#running-the-tests)). The servers save their page snapshots in `.playwright-mcp/`, which is in `.gitignore`. [CLAUDE.md](../CLAUDE.md#tests-made-with-playwrights-agents) has the rules every test they make follows.

**Exploring a screen.** Ask Claude Code to open the demo with the `playwright` server, on the Pages site (https://chriscamilo.github.io/apc-universal-repair/demo/) or from `site/` served on :4174, and read the screen's accessibility tree: the roles and names a locator needs are there. Never point it at the web app on an API you didn't start: a server on port 3333 may be the installed desktop app, with real data.

**From a screen to a test.**

1. Ask for the `playwright-test-planner` agent. It opens the app from the seed, on the API and web app the test server's run starts itself, explores the screen, and saves a plan in `apps/web/specs/<screen-or-flow>.plan.md`.
2. Ask for the `playwright-test-generator` agent with a scenario of the plan. It does each step on the page and writes the test to a new `e2e/<scope>-<behavior>.spec.ts`, never to a spec that exists, as its tool replaces the whole file.
3. Bring the test into the project's shape, as CLAUDE.md says: its locators into `e2e/locators/<scope>.ts`, the title prefix, the comment above it, the tags, and no comment before each step (those are not `test.step`s; a long test is split into steps as in [Writing a test](#writing-a-test)). Move it into the spec of its screen or flow when there is one; a flow of its own keeps its file, named `<area>-<flow>.spec.ts`.
4. Run it in both projects, then the whole suite ([Running the tests](#running-the-tests)).

**Fixing a failing test.** Ask for the `playwright-test-healer` agent. It runs the tests, pauses on a failure with the page's snapshot, fixes the test and runs it again. It never weakens an assertion, skips the test or adds a wait: when the app is wrong, it leaves the test failing and says what the app does.

**Reviewing what the agents change.** Read the diff as any other, and check:

- every assertion the test had is still there, with the same expected values, unless the app's intended behavior changed;
- there is no `waitForTimeout`, longer timeout, `test.fixme()` or `test.skip()`;
- the locators come from `e2e/locators/`, and the state from the fixtures, not from steps that build it;
- the test adds coverage no other test has, as the [coverage map](#coverage-map) shows, and has its row there. Otherwise drop it, with its plan.

**After an update of Playwright,** `playwright init-agents --loop=claude` in `apps/web` writes the new agents to `apps/web/.claude/agents/`, with a seed and a `.mcp.json` of its own. Move the agents to `.claude/agents/` and add back the project's paragraphs, keep `e2e/seed.spec.ts` and the root's `.mcp.json`, and pin the `@playwright/mcp` release built on the same Playwright.

### Running the tests

Before the first run, download Chromium:

```bash
pnpm --filter @apc/web exec playwright install chromium
```

| Command | What it does |
|---|---|
| `pnpm --filter @apc/web test:e2e` | Web E2E, both projects: bddgen writes the features' tests, then Playwright runs them with the specs |
| `pnpm --filter @apc/web exec bddgen` | Writes the features' tests, before running Playwright by hand |
| `pnpm --filter @apc/web exec playwright test e2e/login.spec.ts` | One spec |
| `pnpm --filter @apc/web exec playwright test e2e/login.spec.ts:31` | The test on that line |
| `pnpm --filter @apc/web exec playwright test -g "user menu"` | Tests whose title matches |
| `pnpm --filter @apc/web test:e2e:smoke` | The `@smoke` tests; `@apc/desktop` has the same script |
| `pnpm --filter @apc/web exec playwright test --grep @inventory` | The tests with a tag; `--grep-invert @layout` leaves a tag out |
| `pnpm --filter @apc/web exec playwright test --list --grep @smoke` | Lists the tests with a tag, without running them |
| `pnpm --filter @apc/web exec playwright test --project=mobile` | Only the 360×780 project |
| `pnpm --filter @apc/web test:e2e:ui` | UI mode: pick, watch and time-travel the tests |
| `pnpm --filter @apc/web exec playwright test --headed` | With the browser on screen |
| `pnpm --filter @apc/web exec playwright test --debug` | Step by step in the Playwright Inspector |
| `pnpm --filter @apc/web exec playwright codegen localhost:5173` | Records clicks as locators, to start a test from |
| `pnpm --filter @apc/web test:e2e:demo` | Demo E2E (put `site/` together first, below) |
| `pnpm --filter @apc/desktop test:e2e` | Desktop E2E (build the web app and the desktop app first) |
| `pnpm --filter @apc/mobile build:e2e` | Builds the phone app and its test APK for the emulator |
| `pnpm --filter @apc/mobile test:e2e` | Phone E2E, on the tests' emulator (below) |
| `pnpm --filter @apc/mobile test:e2e e2e/inventory-form.e2e.ts` | One phone spec; `-t @smoke` runs the tests with a tag |

**The web run starts its own API and web app.** If something already answers on port 3333 or 5173, the run fails with `… is already used`: on 3333 that may be the installed desktop app, serving its real data. Close it, or find who holds the port in PowerShell (nothing printed means nothing listens there):

```powershell
Get-NetTCPConnection -LocalPort 3333 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Get-CimInstance Win32_Process -Filter "ProcessId=$($_.OwningProcess)" | Select-Object ProcessId, CommandLine }
```

To reuse an API and a web app you started yourself (`pnpm dev`), for quicker runs, set `E2E_REUSE=1`. Check who answers on 3333 first: the web E2E only send fake tokens, but a test should never reach real data.

```bash
E2E_REUSE=1 pnpm --filter @apc/web test:e2e
```

**Demo:** the suite runs on the site as Pages serves it, so put it together in `site/` as the Pages workflow does:

```bash
pnpm --filter @apc/web run build:demo
```

```bash
mkdir -p site && rm -rf site/demo && cp -r apps/web/dist-demo site/demo && cp docs/site/404.html site/
```

```bash
pnpm --filter @apc/web test:e2e:demo
```

**Desktop:** build both apps, then run the suite:

```bash
pnpm turbo run build --filter=@apc/web --filter=@apc/desktop
```

```bash
pnpm --filter @apc/desktop test:e2e
```

**Phone:** the suite needs the Android SDK (`ANDROID_HOME`), Java 17 and an emulator of its own, made once with the SDK's tools (or Android Studio's Device Manager) on the system image CI uses:

```bash
sdkmanager "system-images;android-37.0;google_apis;x86_64"
```

```bash
avdmanager create avd --name APC_E2E --package "system-images;android-37.0;google_apis;x86_64" --device pixel_7
```

Detox boots `APC_E2E`, or the AVD `DETOX_AVD` names. It uninstalls the app from it, with its data, before each login: never give it an emulator where the app holds real data. Build the APKs, the first time and after each change to the app, then run the suite; Detox boots the emulator when it isn't running. When the run ends, whether the tests pass, fail or are interrupted, `test:e2e` closes the emulator it booted, and leaves one that was already open. It warns when the APK is older than the app's code. The tests start their own API on free ports, so nothing has to run first, and they never reach a server on port 3333.

```bash
pnpm --filter @apc/mobile build:e2e
```

```bash
pnpm --filter @apc/mobile test:e2e
```

The options after it are Detox's and Jest's: a file (`e2e/catalog.e2e.ts`), or the tests whose title has a text (`-t "a brand"`). `--screenshots` is the script's own: each step saves the screen it ended on in `apps/mobile/artifacts/steps/<test>/<number> <step>.png`, a failed one with `(failed)` in its name. The folder holds the last run only.

```bash
pnpm --filter @apc/mobile test:e2e --screenshots
```

### Screenshot tests

The base components' look is compared with reference images: the button, the text field, the select, the filter chip, the confirm dialog, the toast and the table row, each in the 4 styles and the 2 modes, 56 screenshots. Each test renders a story of the component with Storybook's preview (`composeStory`), with its theme, fonts and decorators, so the screenshot shows what the story shows, and Vitest Browser Mode's `toMatchScreenshot` fails when it differs from its reference.

| Component | Story | What it shows |
|---|---|---|
| Button | `States` | each variant at rest, disabled and busy |
| Text field | `States` | empty, filled, with help, with an error, disabled, a number, several lines and a search |
| Select | `States` | nothing, one and several chosen, a single choice and disabled |
| Filter chip | `States` | each chip on and off, in both sizes |
| Confirm dialog | `Confirm` | the dialog, opened from Excluir item |
| Toast | `Kinds` | a success, an error, a warning and an info toast |
| Table row | `Inventory` | items with photos, below their minimum and out of stock |

```
apps/web/
├── vitest.screenshots.config.ts    # the screenshot tests, apart from `pnpm test`, on a 1280×720 page
└── src/
    ├── test-screenshots.tsx        # screenshotInEveryTheme(): a story compared in each style and mode
    └── components/<Component>/
        ├── <Component>.screenshot.test.tsx
        └── __screenshots__/<Component>.screenshot.test.tsx/
            └── <story>-<style>-<mode>-chromium-linux.png   # the references
```

A new base component gets its file, with `screenshotInEveryTheme("<what it shows, in the plural>", stories, "<story>")` and the comment above it, as any test. A story that must open something first passes `open`, and the `element` to take, as the dialog's does.

**The references are Linux images, made in Playwright's image** (`mcr.microsoft.com/playwright:v1.63.0-noble`, the one CI's `lint-build-test` job runs in). Fonts and anti-aliasing differ from one system to another, so a reference only holds where it was made: that is why the screenshot tests stay out of `pnpm test` and run in their own step of `ci.yml`. On Windows or macOS,

```bash
pnpm --filter @apc/web test:screenshots
```

writes references of that system (`-win32.png`, `-darwin.png`) on its first run and compares with them after, which shows what a change does to a component before it is pushed. `.gitignore` leaves them out; only the Linux ones are committed.

**A screenshot that changed fails** with the reference, the screenshot taken and their diff attached, in `apps/web/.vitest/attachments/` locally. On CI the job uploads them, with any reference it wrote, in the `screenshots` artifact, kept 7 days.

**Adding or updating references** needs no Docker, as CI makes them:

1. A new test has no reference yet. For a component whose look changed on purpose, delete the references that failed (`git rm` their `-linux.png` files).
2. Push. CI's step runs with `--update=new`: it writes each missing reference and fails its test, so a pull request never passes with a reference missing.
3. Download the artifact into `apps/web`, which puts each image in place (the run's id is in its URL, or in `gh run list --branch <branch>`):

   ```bash
   gh run download <run-id> -n screenshots -D apps/web
   ```

4. Look at each new reference, and at the diff of each that changed, before committing it: a reference is what the test holds as right. Commit the `-linux.png` files and push; the step passes.

### Reports and traces

- **A failed test leaves a trace, a screenshot and the HTML report,** locally and on CI. Locally every test records a trace, kept only when it fails (`retain-on-failure`); on CI the first retry records one (`on-first-retry`). The terminal still lists the results; the HTML report is written on every run and never opens by itself:

  | Suite | HTML report | Traces and screenshots |
  |---|---|---|
  | Web | `apps/web/playwright-report/` | `apps/web/test-results/<test>/` |
  | Demo | `apps/web/playwright-report-demo/` | `apps/web/test-results-demo/<test>/` |
  | Desktop | `apps/desktop/playwright-report/` | `apps/desktop/test-results/<test>/` |

  ```bash
  pnpm --filter @apc/web exec playwright show-report
  ```

  `show-report playwright-report-demo` opens the demo's; `pnpm --filter @apc/desktop exec playwright show-report`, the desktop's.
- **A trace** opens from the failed test's page in the report, or with (`exec` runs in `apps/web`, so the path starts there):

  ```bash
  pnpm --filter @apc/web exec playwright show-trace test-results/<test>/trace.zip
  ```

  To keep one of a test that passes, pass `--trace on`.
- **Desktop:** Playwright's screenshot captures the app's windows, but its `trace.zip` holds only the test's steps. So `launchApp` records each app the test opened by the same `trace` option, in `trace-1.zip`, `trace-2.zip`…, attached to the test. An app's trace is saved as it closes, through the test's `app.close()` or once the test ends; an app that quits some other way has none.
- **Phone:** Detox prints each test and its failure in the terminal. With `--record-logs failing --take-screenshots failing --record-videos failing --artifacts-location <folder>` it keeps the app's log, a screenshot and a recording of each failed test in that folder, as CI does: the *Android* workflow's `e2e` job, which runs when the workflow is run by hand and before every release, a failure stopping the release (pull requests skip it), uploads them in the `android-e2e-artifacts` artifact when a test fails, kept 7 days. On Windows Detox can't save them, as it names their folders with ✓ and ✗, which `adb pull` can't write there: run with `--screenshots` instead, which saves each step's screen on any system ([Running the tests](#running-the-tests)).
- **On CI** the `github` reporter puts each failure on the pull request's lines, and the HTML report is uploaded when the job fails, kept 7 days:

  | Workflow | Suite | Artifact |
  |---|---|---|
  | `ci.yml` (every pull request, and each push to main) | Web E2E | `playwright-report` |
  | `desktop.yml` (pull requests that touch the desktop, web or shared) | Desktop E2E, on `windows-latest` | `desktop-playwright-report` |
  | `pages.yml` (pull requests that touch the API, web, shared or the site) | Demo E2E | `demo-playwright-report` |

  Download the artifact from the run's *Summary* page, unzip it and open it with `playwright show-report <folder>`. The traces of the retried tests are inside.

  On a push to main, `ci.yml` uploads the web E2E report on every run, kept 30 days, and the Pages workflow puts the latest from a green run on the site, at [`/report/`](https://chriscamilo.github.io/apc-universal-repair/report/): CI passing on main publishes it again, and a failed run leaves the last good one up.
- `test-results/`, `playwright-report/`, the demo's `test-results-demo/` and `playwright-report-demo/`, and `blob-report/` are in `.gitignore`.

### Code coverage

Each package measures how much of its code its unit and component tests run, and the API's database tests too: the share of its lines, branches and functions. Each package's lines have a floor a run can't go under, a little under its share when it was set ([Floors](#floors)); the branches and functions are measured only. The E2E don't count toward it: they run the built app in a browser, and what they cover is in the [coverage map](#coverage-map).

| Package | How it measures | Counts |
|---|---|---|
| `@apc/web` | Vitest's `@vitest/coverage-v8`, read by V8 in the tests' Chromium | every file of `src/` but the tests, the stories and `test-*`, a file no test loads at 0% |
| `@apc/mobile` | Jest's `--coverage` | every file of `src/` but the tests, a file no test loads at 0% |
| `@apc/api`, `@apc/desktop`, `@apc/domain`, `@apc/tokens`, `@apc/ui-spec` | Node's `--experimental-test-coverage`, through `scripts/test-coverage.mjs` | the files of `src/` the tests load, without the tests and the code Prisma generates (`src/generated/`); a file no test loads is left out. The API adds its database tests' report to its unit tests': a line, branch or function counts as run when either ran it |

| Command | What it does |
|---|---|
| `pnpm test:coverage` | Every package's unit and component tests, measuring coverage, then a table of each package's lines, branches and functions (`scripts/coverage-summary.mjs`) |
| `pnpm --filter @apc/web test:coverage` | One package's, with its summary or its table per file after the tests |
| `pnpm --filter @apc/api test:db:coverage` | The API's database tests, measuring coverage, in `coverage/db.info`, which the table adds to the unit tests' report. Like `test:db`, it runs on the database `DATABASE_URL` names: a scratch one, migrated and seeded, never one with real data |

**Reading it.** Each package writes `coverage/lcov.info`, in `.gitignore`, and the table adds up every `.info` report in a package's `coverage/`; the web and the phone also write `coverage/lcov-report/index.html`, which shows each file's lines the tests never run. A low share in a file points at the code to test, in the cheapest layer that catches its defects; a high one doesn't say the tests check what that code does. The tools count functions and branches differently (Node counts each function V8 compiles, Vitest and Jest the ones in the source), so compare a package with itself over time, not with another.

**On CI,** the `lint-build-test` job runs each package's `test:coverage` in place of `pnpm test` and uploads every package's `coverage/` as the `coverage` artifact; each `migrations` job runs `test:db:coverage` on its database and uploads its report as `coverage-db-postgresql` or `coverage-db-sqlite`. All are kept 7 days. Once they pass, the `coverage` job adds them up and writes the table to the run's *Summary* page and its log. Turbo caches each package's reports with its tests, so a package that didn't change brings back its last ones.

#### Floors

`FLOORS` in `scripts/coverage-summary.mjs` holds each package's floor: the share of its lines its tests must run, less than a point under its share when it was set, rounded down to the half point. After the table, the summary checks each package against its floor, and fails `pnpm test:coverage` and CI's `coverage` job when one is under it, with no floor or with no report, saying which and by how much. The API's floor counts its database tests, so it is checked only when their reports are there: on CI, or locally after `test:db:coverage`; `pnpm test:coverage` alone says it isn't checked.

- **Under the floor:** test the code the pull request left untested, in the cheapest layer that catches its defects. Never lower a floor to let a pull request through.
- **The share went up for good:** raise the floor in the same pull request or a later one, to less than a point under the new share, so the gain is kept.
- **A new package with `test:coverage`:** add its floor; `coverage-summary.test.mjs` fails while a package that measures coverage has none.

### Keeping the tests up

- **UI copy changes:** the E2E find elements by their Portuguese names. Rename the text in the test too, or better, read it from the shared module that already holds it (`LOGIN_MESSAGES`, `REGISTER_MESSAGES`, `ENGINE_SHEETS`), as the login and sign-up specs do.
- **API changes:** a route added or changed reaches three stand-ins: `apps/web/e2e/stubs/items.ts`/`users.ts` (web E2E), `apps/desktop/e2e/stubApi.ts` (desktop E2E) and `apps/web/src/demo/demoApi.ts` (the demo). CI checks all three against `@apc/domain/api-routes`: `e2e/stand-ins.spec.ts`, `e2e/stub-api.spec.ts` and `demoRoutes.test.ts` call each route a stand-in answers and read its body with the API's schema, and fail on a route of the list that is neither called nor named as one the stand-in leaves out. Update the stand-ins, or that list, in the same pull request. The phone E2E run the real API, so they have no stand-in; a change to the pairing's, the session's or the item routes reaches `apps/mobile/e2e/support/computer.ts`.
- **Style ids change** with a component's file name or slots. A test that reads one fails with "element not found": search the id in `e2e/locators/` and follow the new one there, and the specs follow too. A renamed label is changed there the same way.
- **A base component's look changes:** its screenshot tests fail on CI, with the diffs in the `screenshots` artifact. When the change is meant, update the references as [Screenshot tests](#screenshot-tests) says; when it isn't, fix the component.
- **A work-in-progress tab** keeps its tests skipped, behind a `test.skip` that reads the tab's `wip` mark (as the Catalog's specs did until #449). They come back by themselves once `wip` is gone.
- **A flaky test:** CI fails a test that passed only on a retry and names it as flaky in the report, with its retry's trace. Run it many times to see it fail (`--repeat-each=20 --workers=4`), record a trace (`--trace on`), and fix the wait, not the timeout: wait for what the user would see (`toBeVisible`, `toHaveURL`, `expect.poll`), never `waitForTimeout`. When the app is what's wrong, open a bug with its severity (AGENTS.md "Bugs").
- **Upgrading Playwright:** `@playwright/test` and `playwright` in `apps/web`, `@playwright/test` in `apps/desktop` and `@vitest/browser-playwright` move together. Then download the browser again (`playwright install chromium`), and change the tag of Playwright's image in `.github/workflows/ci.yml` and `pages.yml` (`mcr.microsoft.com/playwright:v<version>-noble`) to the new version: CI's jobs with Playwright run in that image, which brings its browser and the libraries it needs, and `scripts/playwright-image.mjs` fails CI while the tag and the lockfile differ. A new image brings a new Chromium, which may draw the components a little differently: update the screenshot references the run fails on, as [Screenshot tests](#screenshot-tests) says.

---

## 🇧🇷 Português (Brasil)

### Tipos de teste

| Tipo | Ferramenta | Onde | Comando |
|---|---|---|---|
| Unitário (shared, API) | test runner do Node (`tsx --test` na API) | `packages/*/src/**/*.test.ts`, `apps/api/src/**/*.test.ts` | `pnpm test` |
| API contra um banco | test runner do Node, um arquivo por vez | `apps/api/src/**/*.db-test.ts` | `pnpm --filter @apc/api test:db` |
| Componente (web) | Vitest Browser Mode, Chromium pelo provider do Playwright | ao lado do componente, na pasta dele, `apps/web/src/**/*.test.tsx` | `pnpm test` |
| Screenshot (web) | `toMatchScreenshot` do Vitest Browser Mode, na imagem do Playwright no CI | ao lado do componente, `apps/web/src/**/*.screenshot.test.tsx` | `pnpm --filter @apc/web test:screenshots` ([Testes de screenshot](#testes-de-screenshot)) |
| Celular | Jest com `react-test-renderer` | ao lado de cada arquivo, `apps/mobile/src/**/*.test.tsx` | `pnpm test` |
| Processo principal do desktop | test runner do Node | `apps/desktop/src/**/*.test.ts` | `pnpm test` |
| **E2E (web)** | Playwright Test | `apps/web/e2e/*.spec.ts` | `pnpm --filter @apc/web test:e2e` |
| **E2E (demo da web)** | Playwright Test | `apps/web/e2e-demo/*.spec.ts` | `pnpm --filter @apc/web test:e2e:demo` |
| **E2E (desktop)** | suporte a Electron do Playwright | `apps/desktop/e2e/*.spec.ts` | `pnpm --filter @apc/desktop test:e2e` |
| **E2E (celular)** | Detox pelo Jest, num emulador Android | `apps/mobile/e2e/*.e2e.ts` | `pnpm --filter @apc/mobile test:e2e` ([Como o E2E do celular roda](#como-o-e2e-do-celular-roda)) |

`pnpm test:e2e` na raiz roda o `test:e2e` do Turbo, que faz o build antes (`dependsOn: ["build"]`) e depois roda os E2E da web, do desktop e do celular; o do celular precisa dos APKs gerados e de um emulador ([Rodando os testes](#rodando-os-testes)). O E2E da demo roda à parte. O `pnpm test:coverage` roda os testes unitários e de componente medindo a cobertura deles ([Cobertura de código](#cobertura-de-código)).

### As três suítes do Playwright

| | Web (`apps/web/playwright.config.ts`) | Demo (`apps/web/playwright.demo.config.ts`) | Desktop (`apps/desktop/playwright.config.ts`) |
|---|---|---|---|
| Roda contra | O servidor de desenvolvimento do Vite na :5173, que repassa `/api` para a API de desenvolvimento na :3333 | O site do Pages em `site/`, servido pelo `scripts/serve-pages.mjs` na :4174 em `/apc-universal-repair/demo/` | O app compilado (`dist/main.js`) com o build da web, aberto pelo `_electron.launch` |
| Servidores que sobe | `pnpm --filter @apc/api run dev` e `pnpm dev` (`webServer`), reaproveitados localmente só com `E2E_REUSE=1` | `serve-pages.mjs` | Nenhum: cada spec sobe sua API substituta ou o servidor do próprio app |
| Projetos | `desktop` 1280×720, `mobile` 360×780 (toque, `isMobile`), cada um rodado por dois projetos com o nome dele: as specs e as [features](#escrevendo-uma-feature) | os mesmos dois | nenhum (um app Electron) |
| Paralelismo | `fullyParallel`, no máximo 4 workers, já que um só Vite serve todos | `fullyParallel` | `workers: 1`, 60 s por teste |
| Retentativas | 2 no CI, 0 local; um teste que só passa numa retentativa derruba a execução | igual | igual |
| Reporter | `list` + `html` local; `github` + `html` no CI | igual, em `playwright-report-demo/` | igual |
| Trace | `retain-on-failure` local, `on-first-retry` no CI | igual, em `test-results-demo/` | igual, gravado pelo `launchApp` (veja [Relatórios](#relatórios-e-traces)) |
| Screenshot | `only-on-failure` | `only-on-failure` | `only-on-failure` |
| Movimento | `reducedMotion: "reduce"` | `reducedMotion: "reduce"` | `reduceMotion(app)` de `e2e/reducedMotion.ts` |

O `forbidOnly` fica ligado no CI, então um `test.only` esquecido derruba a execução. O `failOnFlakyTests` também: as retentativas continuam rodando e gravando um trace, mas um teste que falhou e depois passou numa retentativa derruba o job, com esse trace no relatório. Um teste instável é um bug, do teste ou do app, e é corrigido ([Mantendo os testes](#mantendo-os-testes)), não escondido pelas retentativas.

### Arquivos

```
apps/web/
├── playwright.config.ts        # E2E da web
├── playwright.demo.config.ts   # E2E da demo
├── tsconfig.e2e.json           # checa os tipos de e2e/, e2e-demo/, features/ e das duas configs
├── features/                   # os fluxos @smoke como features em Gherkin, e os passos delas (Escrevendo uma feature)
├── .features-gen/              # os testes que o bddgen escreve a partir delas, no .gitignore
├── e2e/
│   ├── support/
│   │   ├── fixtures.ts         # test e expect de toda spec: sessão, estoque, usuários, guarda da API
│   │   ├── expect.ts           # expect com not.toScrollSideways() e toBeAccessible(); rgb() para cores calculadas
│   │   ├── accessibility.ts    # KNOWN_VIOLATIONS: as violações do axe que já têm issue de bug
│   │   ├── sizes.ts            # atNotebookSizes(): uma conferência em 1360×768 e 1360×689
│   │   ├── api.ts              # apiUrl(): a RegExp pela qual uma substituta roteia um caminho da API
│   │   └── inventory.ts        # openInventory(), layout(): os passos que as specs do Estoque dividem
│   ├── stubs/
│   │   ├── session.ts          # signIn(): uma sessão salva antes de a página carregar
│   │   ├── users.ts            # serveUsers(): substituto do cadastro, login, logout e tutorial
│   │   └── items.ts            # serveItems(), savedItem(): substituto de /items e das listas de itens
│   ├── data/
│   │   └── items.ts            # item(): um item de teste a partir dos campos que importam; ITEMS: os itens das specs do Estoque
│   ├── locators/               # os elementos que as specs encontram, um arquivo por escopo de style id:
│   │   ├── common.ts           # dialog(), modals(), dataTable(), pagination(), options(), toasts(), tour()
│   │   ├── auth.ts             # loginForm(), registerForm(), logIn()
│   │   ├── dashboard.ts        # dashboard(), userMenu(), aboutDialog(), logOut()
│   │   ├── inventory.ts        # inventory(), itemForm(), itemDetails(), deleteDialog(), manageLists()…
│   │   ├── notifications.ts    # bell()
│   │   ├── catalog.ts          # catalog()
│   │   └── setup.ts            # o que só o desktop mostra: serverSettings(), recoveryKey(), devices()…
│   ├── api-guard.spec.ts       # confere que a guarda reprova uma chamada que nenhum substituto responde
│   ├── stand-ins.spec.ts       # confere os substitutos contra o @apc/domain/api-routes
│   ├── seed.spec.ts            # de onde partem os agentes de teste do Playwright (abaixo)
│   └── <tela-ou-fluxo>.spec.ts # uma por tela ou fluxo: inventory-list, inventory-form, inventory-details,
│                               # catalog-tree-editing, login, register, user-menu…
├── e2e-demo/
│   └── demo.spec.ts
└── specs/                      # os planos de teste do agente planejador do Playwright

apps/desktop/
├── playwright.config.ts
└── e2e/
    ├── support/fixtures.ts     # test e expect de toda spec: launchApp, stubApi, logIn()
    ├── reducedMotion.ts        # reduceMotion(app): toda janela informa movimento reduzido
    ├── stubApi.ts              # startStubApi(items): uma API substituta numa porta livre
    ├── stub-api.spec.ts        # confere o stubApi.ts contra o @apc/domain/api-routes
    ├── smoke.spec.ts           # login, reinício, ponte sem Node, banco escolhido no instalador
    ├── window.spec.ts          # a janela de 1360×689 do notebook
    ├── notifications.spec.ts   # notificações do Windows
    ├── print.spec.ts           # os cartões das seções salvos como PDF
    └── bundled.spec.ts         # o servidor que o app traz: chave do SQLite, importação, portas, bandeja, PostgreSQL

apps/mobile/
├── .detoxrc.js                 # o app (o APK de release e o APK de teste), o emulador, o runner do Jest
├── android/app/src/androidTest/…/DetoxTest.kt   # a entrada do APK de teste, de onde o Detox roda o app
├── scripts/test-e2e.ts         # `test:e2e`: roda o Detox e depois fecha o emulador que ele ligou
└── e2e/
    ├── jest.config.js          # o runner do Jest do Detox: um arquivo por vez, 4 minutos por teste
    ├── tsconfig.json           # checa os tipos do e2e/ à parte do app (`pnpm typecheck`)
    ├── support/
    │   ├── server.ts           # useTestServer(): a API de verdade para uma spec, em HTTPS, com um SQLite semeado
    │   ├── computer.ts         # o computador do servidor: pairingInvite(), markTutorialSeen(), serverItems()…
    │   ├── device.ts           # launchFreshApp(): movimento reduzido e uma instalação nova; unsynced() para toasts
    │   ├── step.ts             # step(): dá nome a uma parte do teste, e salva o screenshot dela quando pedido
    │   └── tags.ts             # tagged(): as TEST_TAGS no fim do título de um teste
    ├── locators/               # os elementos que as specs encontram, um arquivo por escopo de style id:
    │   ├── common.ts           # button(), field(), toast(), tour()
    │   ├── auth.ts             # connectScreen(), pair(), logIn()
    │   ├── dashboard.ts        # dashboard(), notifications(), userMenu()
    │   └── inventory.ts        # inventory(), itemForm(), fillItem()
    └── <área>-<tela-ou-fluxo>.e2e.ts    # auth-pairing, dashboard-bottom-bar, inventory-list, inventory-form
```

Os dados de teste compartilhados com os outros tipos de teste ficam no `@apc/domain`: `TEST_USERS` (`@apc/domain/test-users`), `testItem()` (`@apc/domain/test-items`), `itemListsOf()` (`@apc/domain/test-lists`). Os tamanhos de tela vêm de `@apc/ui-spec/screens` e as mensagens dos módulos compartilhados (`LOGIN_MESSAGES`, `REGISTER_MESSAGES`…), então um teste nunca repete um número ou uma mensagem.

### Como o E2E da web substitui a API

O E2E da web não depende de banco. Fora o `health.spec.ts`, que confere que o app web alcança a API de verdade pelo proxy (o `page.request` não passa pelas rotas da página), toda spec responde a API dentro da página com `page.route`.

Toda spec importa `test` e `expect` de `e2e/support/fixtures.ts`, não de `@playwright/test`. A `page` dela começa com:

- **um usuário de teste logado,** a não ser que a spec diga `test.use({ signedIn: false })`, como fazem as specs de login, cadastro e guarda para as telas antes do login;
- **o estoque da spec:** `test.use({ stock: { items: ITEMS } })` para os itens que o `GET /api/items` responde, copiados para cada teste; nenhum por padrão;
- **o português,** a não ser que a spec diga `test.use({ language: "en-US" })`, que guarda o inglês no dispositivo antes de a página carregar; os locators recebem o mesmo idioma (`loginForm(page, "en-US")`) e leem os nomes dos catálogos;
- **o substituto dos usuários,** cuja lista o teste lê na fixture `users` para conferir um cadastro;
- **a guarda da API:** toda chamada a `/api/**` que nenhum substituto ou teste respondeu recebe um 501, e o teste falha quando termina, listando cada chamada. Assim um teste nunca alcança a API que estiver escutando na porta 3333, e uma chamada esquecida aparece no resultado dele.

As fixtures usam estes substitutos, que um teste também pode iniciar ele mesmo, com itens próprios:

- **`signIn(page, tutorialSeen?, user?)`** salva a sessão de um usuário de teste no `localStorage` com `addInitScript`, antes de qualquer script do app rodar, para o teste começar no Dashboard. O token é `token-<id>`, que nenhum substituto confere. Marcar o tutorial como visto é respondido com 204.
- **`serveUsers(page)`** responde o cadastro (`POST /api/users`), o login (`POST /api/sessions`), o tutorial e o logout, a partir de `TEST_USERS` e de quem se cadastrar no meio do teste. Devolve os usuários que conhece, para o teste conferir um cadastro.
- **`serveItems(page, stock, onQuery?)`** responde `GET /api/items` com busca, filtros, ordenação e páginas como a API faz, e as listas de itens (criar, renomear, mesclar, excluir). O `stock` é lido a cada requisição, então o teste pode alterá-lo no caminho. Métodos que não são GET em `/api/items` passam adiante (`route.fallback()`) para as rotas que o teste registrou **antes** dele.
- **`savedItem(sent, held?)`** monta o que a API responde a uma criação ou edição.

O Playwright tenta primeiro as rotas registradas por último. As fixtures registram primeiro a guarda, que assim é tentada por último, depois a sessão e o estoque, depois os usuários; as rotas do próprio teste vêm depois de todas. Então um teste que responde ele mesmo a uma escrita registra o seu `page.route("**/api/items", …)` antes do seu `serveItems`, e um teste que precisa sobrepor um GET (sessão expirada, erro da API) registra depois. Um teste nunca chama `page.unrouteAll()`, que tiraria a guarda também.

Uma rota é casada por um glob (`"**/api/items"`) ou uma RegExp (`apiUrl("/items")` de `e2e/support/api.ts`, para um caminho com qualquer query), nunca por uma função. O Playwright não consegue passar uma função para o lado do navegador, então uma única rota casada por função manda toda requisição da página para o teste perguntar se ela casa, inclusive as poucas centenas de módulos do Vite a cada carregamento, e cada carregamento chega a levar o dobro do tempo.

Rotas, `localStorage` e init scripts pertencem ao contexto de navegador do próprio teste, que o Playwright descarta depois de cada teste: não é preciso `afterEach` para limpar.

### Como o E2E do desktop roda

Toda spec importa `test` e `expect` de `e2e/support/fixtures.ts`. Um teste abre o app com a fixture `launchApp`, quantas vezes precisar:

```ts
test("Desktop: …", { tag: [TEST_TAGS.setup] }, async ({ launchApp }) => {
  const { app, userData, server } = await launchApp({ files: { "installer-database.txt": "postgresql" } });
```

- **As opções dela:** `args` depois da pasta do app (`--hidden`), `files` para deixar no `userData` antes (as respostas do instalador, um `config.json`), o `userData` de uma abertura anterior do mesmo teste, para abrir de novo (um reinício), e a `port` do servidor que o app traz.
- **Ela devolve** o app rodando, o `userData` dele e o endereço do servidor que ele usa.
- **Cada abertura ganha seu próprio `userData`** na pasta temporária do sistema (`apc-desktop-*`), então um teste nunca mexe nos dados do app instalado. Ela também apaga `ELECTRON_RUN_AS_NODE` do ambiente do app (com ela definida, o Electron roda como Node puro) e faz toda janela informar movimento reduzido.
- **Quando o teste termina, passando ou falhando,** todo app que ele abriu e ainda está rodando é fechado, com o servidor que traz, e as pastas `userData` que ele criou são apagadas. Assim uma asserção que falha não deixa Electron, porta nem arquivo para o próximo teste no único worker, e um teste não precisa de `try/finally` nem de um último `app.close()`. Ele ainda fecha um app por conta própria para abrir o mesmo `userData` de novo, ou para conferir o que sair do app faz.
- **API substituta** (o padrão; `smoke`, `window`, `notifications`, `print`): a fixture `stubApi`, com escopo de worker, iniciada uma vez para os testes da spec; o app recebe o endereço dela em `APC_API_URL`. Responde health (na versão do próprio app, para ele não avisar de um servidor em outra), o login dos usuários de teste, o tutorial, o logout, `/items` e listas de itens vazias, só para requisições que levam o token de um usuário de teste e são endereçadas a `127.0.0.1`/`localhost`. O `test.use({ stubStock: { items: ITEMS } })` dá os itens do `GET /items`.
- **O servidor que o app traz** (`bundled`): `test.use({ server: "bundled" })`. Sem `APC_API_URL`, uma porta livre em `APC_SERVER_PORT` e o SQLite do próprio app no `userData` dele. Uma instalação nova mostra primeiro a chave de recuperação, que o `keepRecoveryKey()` guarda.
- **`logIn(page, user)`** digita um usuário no login e espera o Estoque.
- **Os elementos vêm dos locators do E2E da web** (`apps/web/e2e/locators/`), já que uma janela do Electron é uma `Page` do Playwright: `dashboard()`, `userMenu()`, `inventory()` e os demais, e o `setup.ts` para o que só o desktop mostra, como o diálogo Servidor, a chave de recuperação, o aviso de atualização e um dispositivo esperando aprovação.
- **Um teste que falha** ganha um trace de cada app que abriu, gravado pelo `launchApp` ([Relatórios](#relatórios-e-traces)).

### Como o teste de atualização roda

O `apps/desktop/scripts/update-test.ts` faz uma atualização do jeito que o Windows de um usuário faz. Ele instala em silêncio o instalador da última release, abre o app, cadastra um usuário de teste e cria um item pelo servidor dele. Depois instala o build novo por cima e confere que o app abre com uma janela, que o servidor responde na versão nova, que a chave do SQLite no `config.json` é a mesma, e que o usuário entra e encontra o item.

- **Onde roda:** no workflow Desktop, no `windows-latest`. Na release, entre o empacotamento e a publicação, uma falha para a release. Nos pull requests, o job próprio dele (`update`) roda quando eles mudam o instalador (`apps/desktop/build/`, `electron-builder.yml`), as migrations, o `config.ts` ou o `database.ts` do desktop, ou o próprio teste, e pula os passos nos outros.
- **Só no CI:** os dois instaladores levam o `appId` do app de verdade, então num computador com o APC instalado o primeiro o atualizaria. O script se recusa a rodar fora da máquina Windows do GitHub Actions, uma máquina nova a cada vez. Para testar uma atualização no seu Windows, siga o procedimento dos testes do instalador ([apc-installer](../.claude/skills/apc-installer/SKILL.md)).
- **Dados e porta próprios:** o app roda com uma pasta `userData` própria (`APC_USER_DATA`) e uma porta livre (`APC_SERVER_PORT`). Quando o teste falha, essa pasta é enviada no artefato `desktop-update-test-data`, guardado por 7 dias: os logs do app e do servidor, o `config.json` e o banco.

### Como o E2E do celular roda

O Detox move o build de release do app do celular num emulador Android, pelo Jest (`e2e/jest.config.js`). Antes de cada passo ele espera o app se acalmar (as chamadas de rede, os timers e as animações), então um teste nunca espera um tempo fixo. O build é o de release feito para o x86_64 do emulador com `-Papc.e2e=true` (`pnpm --filter @apc/mobile build:e2e`), com o APK de teste de onde o Detox o roda; esse build liga o HTTP simples para a conexão do próprio Detox com o app, que um release mantém desligado ([Arquitetura](architecture.md#phone-app-release--release-do-app-do-celular)).

- **A API de verdade, não um substituto:** cada spec sobe a API com o `useTestServer()` (`e2e/support/server.ts`), numa porta livre presa a `127.0.0.1`, com um arquivo SQLite só dela na pasta temporária do sistema (`apc-e2e-*`), migrado e semeado com os usuários de teste e os itens do seed. Ela responde em HTTPS com um certificado feito para a execução, como um computador de casa faz, e para, com a pasta apagada, quando os testes do arquivo terminam. Um teste a desliga como o computador se desliga (`pauseServer()`) e a liga de novo na mesma porta, com o mesmo banco e o mesmo certificado (`resumeServer()`), para ver o celular trabalhar longe dela. Assim um teste não alcança nenhum outro servidor, e a sincronização do celular, que um substituto teria de copiar, roda como na loja.
- **O lado do computador:** o `e2e/support/computer.ts` faz o papel do computador, entrando com um usuário de teste com uma chave de dispositivo própria, como o app desktop faz. O `pairingInvite()` dá o que o diálogo Servidor dele mostra: o endereço como o emulador o alcança (`10.0.2.2:<porta>`), a impressão digital do certificado e um código de entrada. O `markTutorialSeen()` marca o tutorial do Estoque como visto no usuário, e o `serverItems()` e o `serverItemOnceSynced()` leem o que o servidor guarda, para conferir o que o celular mandou, e o `changeServerItem()` edita um item como o Estoque do computador faz. A API confia na hora num dispositivo cujas requisições vêm do próprio computador, e as do emulador vêm de `127.0.0.1`, então nenhum dispositivo espera aprovação.
- **Uma instalação nova a cada login:** o `launchFreshApp()` (`e2e/support/device.ts`) põe as escalas de animação do emulador em 0, que o React Native lê como movimento reduzido, esconde os diálogos "não está respondendo" do Android, que um emulador recém-ligado mostra por cima do app, e abre o app como uma instalação nova. O `logIn(server)` (`e2e/locators/auth.ts`) então o pareia digitando os códigos, como um celular sem câmera faz, para um usuário que já viu o tutorial: o Dashboard no Estoque, como a maioria dos testes começa. A spec do pareamento começa da tela de conexão.
- **Elementos pelo `e2e/locators/<escopo>.ts`,** como os do E2E da web: pelo rótulo que o Android lê (`by.label`), depois pelo texto (`by.text`), depois pelo style id (`by.id`) para o que não tem nenhum dos dois, sem asserções. O Android guarda o texto de um botão, de uma aba, de um cabeçalho e de um toast em maiúsculas, como o estilo deles mostra, então o `button()` e o `toast()` recebem os textos como os catálogos os escrevem e os procuram em maiúsculas. Os textos vêm dos catálogos (`PHONE_TEXTS`, `INVENTORY_SCREEN_TEXTS`…), no idioma que o locator recebe, português por padrão.
- **Um toast** aparece por um tempo marcado num timer, que o Detox esperaria acabar antes de olhar: o passo que o mostra e a conferência rodam dentro do `unsynced()`, que desliga a espera do Detox para eles.
- **Passos:** um teste é dividido em `step(título, parte)` (`e2e/support/step.ts`), com títulos em inglês que dizem o que cada um confere, como o `test.step` da web. Uma falha começa pelo passo em que quebrou. Com `--screenshots`, cada passo também salva a tela em que terminou ([Rodando os testes](#rodando-os-testes)).
- **Escrevendo um:** valem as regras de [Escrevendo um teste](#escrevendo-um-teste), com `Mobile:` como prefixo, as tags no fim do título pelo `tagged()` ([Tags](#tags)), uma spec por tela ou fluxo chamada `<área>-<tela-ou-fluxo>.e2e.ts` e um teste em inglês por tela. O Jest roda os arquivos um por vez (`maxWorkers: 1`), já que há um emulador. Além delas:
  - **Nenhuma espera fixa:** o Detox já espera o app se acalmar. Para o que demora mais, como uma sincronização, use o `waitFor(…).withTimeout()` ou o `serverItemOnceSynced()`.
  - **Confira o que chegou ao servidor,** não só a tela: o celular mostra uma mudança antes de mandá-la, então o cartão sozinho não prova que ela foi salva.
  - **Role até um elemento antes de tocar nele,** com `waitFor(…).toBeVisible().whileElement(…).scroll()`: o que cabe na tela de um emulador fica abaixo da dobra num de 360×780. Role também até o que um passo confere: o `toHaveText()` e o `toExist()` passam com um elemento fora da tela, que o usuário não vê e o screenshot não mostra; o `toBeVisible()` não.
  - **Cuidado com o teclado,** que cobre o que está embaixo dele: um toque num botão coberto cai numa tecla ou numa sugestão, que muda o texto digitado. Feche-o antes com `tapReturnKey()`. Quando um usuário também não alcançaria o botão, o errado é o app, não o teste.
  - **Crie os dados pela API** (`e2e/support/computer.ts`) ou use os do seed, e passe pelas telas só para o que o teste confere.
  - **Cada arquivo começa de uma instalação nova,** com um servidor próprio, e não conta com nada que outro arquivo deixou.
- **O emulador** é um só dos testes, o `APC_E2E` ou o que o `DETOX_AVD` nomeia, que o Detox liga quando ele não está rodando. O `test:e2e` (`apps/mobile/scripts/test-e2e.ts`) fecha o que ele ligou, e deixa um que já estava aberto. O Detox desinstala o app dele antes de cada login, com os dados, então ele nunca roda num emulador em que o app guarda dados de verdade ([Rodando os testes](#rodando-os-testes)).

### Tags

Todo teste do Playwright, da web, da demo e do desktop, tem uma tag de área e as tags de tipo que se aplicam. Elas vêm de `TEST_TAGS` em `@apc/domain/test-tags`, então um erro de digitação não compila:

```ts
test("Web: the web app reaches the API", { tag: [TEST_TAGS.setup, TEST_TAGS.smoke] }, async ({ page }) => {
```

Uma feature escreve os mesmos valores como tags do Gherkin, `@inventory @smoke` ([Escrevendo uma feature](#escrevendo-uma-feature)).

| Tag | Testes |
|---|---|
| `@auth`, `@dashboard`, `@catalog`, `@inventory`, `@notifications`, `@setup` | A área: o escopo de style id que o teste cobre. Cada teste tem exatamente uma. |
| `@smoke` | Os fluxos de que uma versão precisa: o app web alcançando a API, o login, a lista do Estoque, criar e editar um item, navegar pelo Catálogo até uma ficha de motor, o login do desktop, e no celular o pareamento, a lista do Estoque, o formulário do item e o Catálogo até uma ficha de motor |
| `@layout` | Tamanhos e rolagem |
| `@theme` | Os estilos e modos |
| `@a11y` | A acessibilidade de uma tela: `await expect(page).toBeAccessible()` roda o axe e reprova uma violação séria ou crítica, listando cada uma com os elementos dela. Uma violação que já tem issue de bug fica em `KNOWN_VIOLATIONS` (`e2e/support/accessibility.ts`): a checagem a deixa de fora e cita a issue numa anotação `issue`, até o pull request que a corrige tirar a entrada. Quando a issue conclui que o axe está errado, a entrada fica, com o link para a issue do axe-core que diz isso, até a versão do axe que o corrige |
| `@motion` | Um movimento, com o movimento reduzido desligado |
| `@demo` | A demo, como o Pages a serve |
| `@bundled` | O app desktop com o servidor que ele traz, bem mais lento que com a API substituta |
| `@desktop-only` | Uma tela de desktop: o projeto `mobile` da web o deixa de fora (`grepInvert` no `playwright.config.ts`) em vez de pulá-lo |
| `@mobile-only` | Uma tela de celular, como a barra inferior do Dashboard: o projeto `desktop` da web o deixa de fora, do mesmo jeito |

O título mantém o prefixo (`Web:`, `Desktop:`), e as tags vêm depois dele no relatório. Um teste pulado até uma issue ficar pronta diz isso numa anotação `issue`, com o link da issue.

Os testes do Detox do celular levam as mesmas tags no fim do título, pelo `tagged()` (`apps/mobile/e2e/support/tags.ts`), já que o Jest não tem tags próprias: `pnpm --filter @apc/mobile test:e2e -t @smoke` roda os `@smoke`.

### Mapa de cobertura

O que cada teste E2E confere, por área e por tela ou fluxo, para que um teste que repetiria outro apareça antes de ser escrito. **Projetos** diz onde ele roda: nos dois projetos da web (`desktop` 1280×720 e `mobile` 360×780), num deles (o teste é `@desktop-only` ou `@mobile-only`), no app compilado no Electron (o E2E do desktop), ou no app do celular num emulador Android (o E2E do celular). **Spec** é `apps/web/e2e/<spec>.spec.ts`, ou uma feature em Gherkin, `<nome>.feature`, em `apps/web/features/`; `demo` é a da demo (`apps/web/e2e-demo/`), `desktop/<spec>` a do app desktop (`apps/desktop/e2e/`), e `mobile/<spec>` a do app do celular (`apps/mobile/e2e/<spec>.e2e.ts`). **Tipos** lista as tags de tipo além da área. Cada comportamento é conferido por um teste; um teste que acrescenta, remove ou move uma conferência atualiza a linha dele ([Escrevendo um teste](#escrevendo-um-teste)).

#### Autenticação (`@auth`)

| Tela ou fluxo | Confere | Spec | Projetos | Tipos |
|---|---|---|---|---|
| Login | a marca e o formulário | `login` | ambos | `@layout` |
|  | os campos, um usuário errado, a sessão salva | `login.feature` | ambos | `@smoke` |
|  | o aviso de senha esquecida | `login` | ambos |  |
|  | cabe num notebook de 1360×768 | `login` | desktop | `@layout` |
|  | em inglês: o formulário, o que falta, o Dashboard depois | `login` | ambos |  |
|  | o login da demo vem preenchido | `demo` | ambos | `@demo` |
| Cadastro | cadastra, cai no Dashboard, entra de novo | `register` | ambos |  |
|  | os campos, e o link de volta ao login | `register` | ambos |  |
| Guarda de rotas | deslogado: vai ao login e volta | `guard` | ambos |  |
|  | um caminho desconhecido pede o login | `guard` | ambos |  |
|  | logado: pula o login | `guard` | ambos |  |
|  | uma sessão expirada, avisada no login | `guard` | ambos |  |
| App desktop | entra; tamanho da janela; sessão, tema e aba mantidos após reiniciar | `desktop/smoke` | Electron | `@smoke` |
|  | um celular esperando é autorizado e listado | `desktop/devices` | Electron |  |
| App do celular | pareia digitando os códigos do computador e abre no Estoque | `mobile/auth-pairing` | Android | `@smoke` |
|  | um código de entrada que o servidor recusa é dito, e nada pareia | `mobile/auth-pairing` | Android |  |
| Acessibilidade | o login: o axe não acha violação séria | `login` | ambos | `@a11y` |
|  | o cadastro: o axe não acha violação séria | `register` | ambos | `@a11y` |

#### Dashboard (`@dashboard`)

| Tela ou fluxo | Confere | Spec | Projetos | Tipos |
|---|---|---|---|---|
| Abas e rotas | abre no Estoque; o cabeçalho ou a barra de baixo | `dashboard` | ambos |  |
|  | a rota de cada aba; a última aba lembrada | `dashboard` | ambos |  |
|  | uma aba em construção abre atrás do aviso | `dashboard` | ambos |  |
|  | a semente dos agentes: a aba Estoque abre (também no primeiro teste do Dashboard; mantido como início dos agentes) | `seed` | ambos |  |
|  | um link para uma rota da demo a abre | `demo` | ambos | `@demo` |
|  | um caminho fora da demo: o 404 do site | `demo` | ambos | `@demo` |
| Layout | a página nunca rola; o cabeçalho fica | `dashboard` | desktop | `@layout` |
|  | a barra de baixo: ordem, rotas, rolagem, Conta | `dashboard` | mobile | `@layout` |
| Menu do usuário | modo escuro e estilo, mantidos após recarregar | `user-menu` | ambos | `@theme` |
|  | Sair encerra a sessão, mantém as preferências | `user-menu` | ambos |  |
|  | reordenar as abas arrastando | `user-menu` | ambos |  |
|  | Idioma: a sessão inteira em inglês e de volta, mantida após recarregar | `user-menu` | ambos |  |
|  | Sobre esta versão: a versão e as notas | `desktop/bundled` | Electron | `@bundled` |
|  | com o inglês escolhido, About this version mostra as notas em inglês | `desktop/bundled` | Electron | `@bundled` |
| Tema | as cores e a fonte de cada estilo e modo | `theme` | ambos | `@theme` |
| App do celular | a barra inferior: cada aba, Alertas, e Conta com o usuário | `mobile/dashboard-bottom-bar` | Android |  |
|  | em inglês: o menu do usuário, a barra inferior e as abas | `mobile/dashboard-bottom-bar` | Android |  |
| Acessibilidade | a moldura e o menu do usuário: o axe não acha violação séria | `dashboard` | ambos | `@a11y` |

#### Estoque (`@inventory`)

| Tela ou fluxo | Confere | Spec | Projetos | Tipos |
|---|---|---|---|---|
| Lista | cada item, seus alertas de estoque e o contador; as colunas da tabela no desktop, os cards no celular | `inventory-list.feature` | ambos | `@smoke` |
|  | o painel ocupa a janela em cada estado | `inventory-list` | desktop | `@layout` |
|  | só a lista rola, também num notebook | `inventory-list` | desktop | `@layout` |
|  | ordenar pela API | `inventory-list` | ambos |  |
|  | o menu Colunas: colunas mostradas e ocultas, guardadas no dispositivo | `inventory-list` | desktop |  |
|  | estados de carregando, erro e vazio | `inventory-list` | ambos |  |
|  | − e + salvam a quantidade de um item, mantida depois de recarregar; um item levado a 0 aparece esgotado | `inventory-list.feature` | ambos | `@smoke` |
|  | paginação: página, tamanho, busca, exclusão, item novo | `inventory-list` | desktop |  |
|  | carrega mais ao rolar, mantém o lugar | `inventory-list` | mobile |  |
|  | item de várias marcas: uma linha por marca | `inventory-list` | desktop |  |
|  | um card de várias marcas abre os detalhes | `inventory-list` | mobile |  |
|  | em inglês: a busca, o contador, os filtros, os cabeçalhos e Mais ações | `inventory-list` | ambos |  |
| Por seção | as seções em ordem com as contagens, a busca por código, a visão guardada no aparelho | `inventory-sections.feature` | ambos | `@smoke` |
|  | a barra de seções desliga uma seção | `inventory-sections.feature` | desktop | `@smoke` |
|  | − e + salvam a quantidade de uma peça, mantida depois de recarregar; uma peça levada a 0 aparece esgotada | `inventory-sections.feature` | ambos | `@smoke` |
|  | as seções impressas como cartões: só as escolhidas, uma pelo botão dela, uma longa seguindo na próxima folha A4 | `inventory-sections-print.feature` | ambos | `@smoke` |
| Campos a conferir | um campo aparece em vermelho com "Conferir" até ser confirmado nos detalhes; "A conferir" lista os itens que têm algum | `inventory-check.feature` | ambos | `@smoke` |
|  | os cartões salvos como um PDF de páginas A4, sem diálogo de impressão | `desktop/print` | Electron |  |
|  | o layout do app compilado na janela de um notebook | `desktop/window` | Electron | `@layout` |
|  | a demo abre logada, com o aviso | `demo` | ambos | `@demo` `@layout` |
| Barra de ferramentas | os botões na borda direita do painel | `inventory-toolbar` | desktop | `@layout` |
|  | o + redondo sobre a página que rola | `inventory-toolbar` | mobile | `@layout` |
|  | o menu Mais ações: suas ações, pelo mouse e pelo teclado | `inventory-toolbar` | desktop |  |
|  | o ⋯ do cabeçalho e sua folha | `inventory-toolbar` | mobile |  |
|  | os diálogos de listas, CSV e Sobre ocupam a tela | `inventory-toolbar` | mobile |  |
|  | os diálogos do item fecham no ×, sem enviar nada | `inventory-toolbar` | ambos |  |
| Busca e filtros | a busca por nome ou código | `inventory-search-filters` | ambos |  |
|  | a busca por um código original | `inventory-search-filters` | ambos |  |
|  | a query do menu Filtros, enviada no Aplicar | `inventory-search-filters` | desktop |  |
|  | a folha de filtros do celular: contagem, ordem, Limpar, Escape | `inventory-search-filters` | mobile |  |
|  | os chips de status do estoque, um por vez | `inventory-search-filters` | ambos |  |
|  | um item de dois veículos, achado por cada um | `inventory-search-filters` | ambos |  |
| Formulário do item | cadastrar e editar um item | `inventory-form.feature` | ambos | `@smoke` |
|  | um código em uso, avisado enquanto é digitado | `inventory-form` | ambos |  |
|  | nomes criados com + Criar | `inventory-form` | ambos |  |
|  | fotos copiadas de outras peças no seletor de fotos | `inventory-form` | ambos |  |
|  | o formulário do celular: chips, escolhas por toque, duas marcas | `inventory-form` | mobile |  |
|  | geração e versão do veículo, escolhidas no Catálogo: salvas, mostradas, filtradas | `inventory-vehicle-generation` | ambos |  |
| Detalhes | os detalhes da linha, editáveis após Editar | `inventory-details` | desktop |  |
|  | os detalhes do celular: layout e as ações | `inventory-details` | mobile |  |
|  | duplicar, com ou sem as fotos | `inventory-details` | ambos |  |
|  | excluir após a confirmação | `inventory-details` | ambos |  |
|  | o material e a descrição curta | `inventory-material-description` | ambos |  |
| Fotos | adicionar e remover fotos | `inventory-photos` | ambos |  |
| Gerenciar listas | renomear e limpar as listas | `inventory-lists` | ambos |  |
|  | um nome mesclado mantém os filtros dos itens | `inventory-lists` | ambos |  |
| CSV | importar: prévia, erros, atualizações | `inventory-import` | ambos |  |
|  | exportar todas as páginas da lista como está | `inventory-export` | ambos |  |
|  | exportar duas seções como planilha: os itens delas na aba do estoque, qualquer que seja a busca, e os totais no resumo | `inventory-sections-export.feature` | ambos | `@smoke` |
|  | exportar para o Mercado Livre: o zip com os anúncios e as fotos | `inventory-export` | ambos |  |
| Tutorial | o tutorial guiado no primeiro login, as três partes seguidas | `inventory-tutorial` | ambos |  |
|  | cada um dos três tutoriais sozinho pelo Tutoriais, uma parte depois da primeira criando o item de teste | `inventory-tutorial` | ambos |  |
|  | uma explicação de cada funcionalidade pelo Tutoriais: a exportação para o Mercado Livre em Mais ações, as marcas e a busca do Catálogo, o sino na aba aberta | `dashboard-tutorials` | ambos |  |
|  | o tour das fotos de uma marca pelo Tutoriais: duas fotos adicionadas, a primeira tirada e a segunda salva, à mão e com Fazer por mim, e pulado; o item de teste excluído no fim | `inventory-photos-tutorial` | ambos |  |
|  | o tour da importação de um CSV pelo Tutoriais: o modelo baixado, o arquivo de exemplo com duas peças de teste lido, importado e mostrado, à mão e com Fazer por mim, e pulado; as peças de teste excluídas no fim | `inventory-import-tutorial` | ambos |  |
|  | o tour das listas pelo Tutoriais: duas categorias de teste criadas, a primeira renomeada, juntada à segunda e a segunda excluída, à mão e com Fazer por mim, e pulado; as outras categorias como estavam | `inventory-lists-tutorial` | ambos |  |
|  | o tour da árvore de um modelo no Catálogo pelo Tutoriais: um modelo de teste montado até um motor com a ficha, uma segunda versão movida para cima, à mão na árvore do desktop e nas folhas do celular e com Fazer por mim, e pulado; o modelo de teste tirado do catálogo | `catalog-tree-tutorial` | ambos |  |
| Demo | buscar, filtrar, cadastrar, editar, excluir na demo | `demo` | ambos | `@demo` |
| App do celular | os itens do servidor, os alertas de estoque e o contador | `mobile/inventory-list` | Android | `@smoke` |
|  | um chip de situação do estoque deixa só os itens dela | `mobile/inventory-list` | Android |  |
|  | cadastrar um item pelo formulário e depois editar o estoque: o card e o servidor recebem os dois | `mobile/inventory-form` | Android | `@smoke` |
|  | por seção: uma seção aberta, − e + chegando ao servidor, um esperando enquanto ele está desligado, o voltar do Android, a busca por código | `mobile/inventory-sections` | Android |  |
|  | com o servidor desligado, uma mudança de estoque e um item novo esperam no celular, e chegam ao servidor quando ele volta | `mobile/sync-offline` | Android |  |
|  | uma quantidade mínima mudada no computador e no celular: o conflito aparece, a do celular é mantida, e o servidor fica com ela | `mobile/sync-offline` | Android |  |
| Acessibilidade | a lista, com os alertas de estoque: o axe não acha violação séria | `inventory-list` | ambos | `@a11y` |
|  | o formulário do item: o axe não acha violação séria | `inventory-form` | ambos | `@a11y` |
|  | os detalhes do item: o axe não acha violação séria | `inventory-details` | ambos | `@a11y` |
|  | o diálogo de impressão: o axe não acha violação séria | `inventory-print` | ambos | `@a11y` |

#### Catálogo (`@catalog`)

| Tela ou fluxo | Confere | Spec | Projetos | Tipos |
|---|---|---|---|---|
| Navegação e busca | marcas, modelos e fichas de motor | `catalog.feature` | desktop | `@smoke` |
|  | as buscas: marcas, modelos, peças por código | `catalog` | desktop |  |
|  | de uma marca a uma ficha de motor e de volta | `catalog.feature` | mobile | `@smoke` |
|  | uma peça achada pelo código abre | `catalog` | mobile |  |
|  | cabe num notebook de 1360×768 sem rolar a página | `catalog` | desktop | `@layout` |
| Edição | a árvore: adicionar, renomear, mover, excluir | `catalog-tree-editing` | desktop |  |
|  | excluir uma marca após confirmar | `catalog-tree-editing` | desktop |  |
|  | um motor e sua ficha | `catalog-engine-sheet` | desktop |  |
|  | um motor copiado para outro período, por botões e teclas | `catalog-engine-sheet` | desktop |  |
|  | o celular: uma marca até a ficha, renomear, excluir | `catalog-editing-phone` | mobile |  |
|  | o celular: excluir uma marca | `catalog-editing-phone` | mobile |  |
|  | a demo mescla uma marca em outra | `demo` | ambos | `@demo` |
| Fichas de carro | uma peça da ficha abre os detalhes | `catalog-car-parts` | ambos |  |
|  | uma ficha abre o Estoque filtrado | `catalog-car-parts` | ambos |  |
| Acessibilidade | a árvore e uma ficha, ou as marcas no celular: o axe não acha violação séria | `catalog` | ambos | `@a11y` |
| App do celular | o Catálogo das migrações pela barra inferior: da Chevrolet à ficha do 4.1 de 1986 do Opala Diplomata, de volta aos modelos pelo ← e às marcas pelo voltar do Android | `mobile/catalog` | Android | `@smoke` |

#### Notificações (`@notifications`)

| Tela ou fluxo | Confere | Spec | Projetos | Tipos |
|---|---|---|---|---|
| Sino | os últimos avisos, por usuário | `notifications` | desktop |  |
|  | a tela Alertas do celular | `notifications` | mobile |  |
|  | quanto tempo um aviso fica | `notifications` | desktop |  |
|  | o aviso de estoque mínimo, uma vez | `notifications` | ambos |  |
|  | notificações do Windows; um clique abre o sino | `desktop/notifications` | Electron |  |
| Avisos | o aviso de sucesso em cada estilo e modo | `toast` | ambos | `@theme` |
|  | o aviso de erro em cada estilo e modo | `toast` | ambos | `@theme` |
|  | o aviso de alerta em cada estilo e modo | `toast` | ambos | `@theme` |
|  | o aviso informativo em cada estilo e modo | `toast` | ambos | `@theme` |
|  | o movimento de um aviso | `toast` | ambos | `@motion` |
|  | um aviso com movimento reduzido | `toast` | ambos | `@motion` |
| Acessibilidade | o sino com contagem e aberto: o axe não acha violação séria | `notifications` | ambos | `@a11y` |

#### Instalação (`@setup`)

| Tela ou fluxo | Confere | Spec | Projetos | Tipos |
|---|---|---|---|---|
| API | o app web alcança a API | `health` | ambos | `@smoke` |
|  | uma chamada sem substituto reprova o teste | `api-guard` | ambos |  |
|  | uma chamada sem substituto reprova o cenário | `api-guard.feature` | ambos |  |
|  | os substitutos cobrem a lista de rotas compartilhada | `stand-ins` | ambos |  |
|  | os substitutos respondem com os corpos da API | `stand-ins` | ambos |  |
|  | o savedItem responde como o item da API | `stand-ins` | ambos |  |
| App desktop | a API substituta cobre a lista de rotas compartilhada | `desktop/stub-api` | Electron |  |
|  | a API substituta responde com os corpos da API | `desktop/stub-api` | Electron |  |
|  | a página só recebe a ponte, sem Node | `desktop/smoke` | Electron |  |
|  | a escolha de banco do instalador | `desktop/smoke` | Electron |  |
|  | roda o servidor que traz, dados no userData | `desktop/bundled` | Electron | `@bundled` |
|  | a oferta de importar de uma instalação nova | `desktop/bundled` | Electron | `@bundled` |
|  | a bandeja mantém o servidor até Sair | `desktop/bundled` | Electron | `@bundled` |
|  | um endereço PostgreSQL que falha mantém o SQLite | `desktop/bundled` | Electron | `@bundled` |
|  | importar o SQLite de um servidor antigo | `desktop/bundled` | Electron | `@bundled` |
|  | PostgreSQL escolhido na instalação pede o endereço | `desktop/bundled` | Electron | `@bundled` |
|  | o SQLite é criptografado, a chave guardada | `desktop/bundled` | Electron | `@bundled` |
|  | uma cópia antes de migrações novas | `desktop/bundled` | Electron | `@bundled` |
|  | um servidor que não liga diz por quê | `desktop/bundled` | Electron | `@bundled` |
|  | a bandeja mantém a chave do SQLite | `desktop/bundled` | Electron | `@bundled` |
|  | uma chave ausente ou errada é pedida | `desktop/bundled` | Electron | `@bundled` |
|  | trocar a chave do SQLite | `desktop/bundled` | Electron | `@bundled` |
|  | uma troca de chave interrompida é concluída | `desktop/bundled` | Electron | `@bundled` |
|  | uma porta ocupada, e a troca por outra | `desktop/bundled` | Electron | `@bundled` |
|  | o acesso do celular: HTTPS na rede | `desktop/bundled` | Electron | `@bundled` |
|  | iniciado oculto no login do Windows | `desktop/bundled` | Electron | `@bundled` |

### Escrevendo um teste

1. Coloque-o na spec da sua tela ou fluxo (`inventory-form.spec.ts` para o formulário do item, `catalog-tree-editing.spec.ts` para editar a árvore do Catálogo). Uma spec cobre uma tela ou um fluxo e leva o nome dele, com a área na frente quando a área tem mais de uma (`<área>-<tela-ou-fluxo>.spec.ts`); uma tela ou fluxo novo ganha uma spec nova. A tag da área continua em todo teste, então o `--grep @inventory` ainda roda todos os de uma área.
2. Dê o título com o prefixo, `Web:` ou `Desktop:`, e o comportamento em inglês; escreva o que ele confere e por quê num comentário logo acima ([AGENTS.md](../AGENTS.md#writing-tests)). Dê a ele a tag da área e as tags de tipo que se aplicam ([Tags](#tags-1)).
3. Importe `test` e `expect` de `./support/fixtures.ts` e comece do estado de que ele precisa: o Dashboard com um usuário de teste é o padrão, `test.use({ signedIn: false })` para as telas antes do login, `test.use({ stock: { items } })` ou `serveItems()` só com os itens que importam (o `item()` de `./data/items.ts` completa o resto). Responda toda chamada à API que o teste faz: a guarda reprova as que ficarem sem resposta.
4. Encontre os elementos por `./locators/<escopo>.ts`, o arquivo do escopo do style id do elemento: `itemForm(page, "Novo item").save`, `dataTable(page).rows`, e fluxos que muitas specs repetem, como `logIn()`, `fillItem()` e `deleteItem()`. Um elemento que uma spec alcança mais de uma vez entra lá, sem asserções. Um locator encontra o elemento como um usuário encontra, nesta ordem: `getByRole` com o nome acessível, `getByLabel`, `getByText`. Ele usa o style id (`getByTestId("inventory.inventory-tab.filters.count")`) para um elemento sem papel ou texto próprio, e CSS só para o que não tem nenhum deles (`html`, `body`, `header`). A spec da demo e o E2E do desktop usam os mesmos locators.
5. Verifique com as asserções web-first do Playwright (`toBeVisible`, `toHaveText`, `toHaveURL`), e `expect.poll` para um valor lido da página. Nunca espere um tempo fixo. Uma cor no `toHaveCSS` vem do tema pelo `rgb()`, uma página que não pode rolar para o lado é conferida com `await expect(page).not.toScrollSideways()`, e uma tela nova ganha um teste `@a11y` com `await expect(page).toBeAccessible()`, todos de `./support/expect.ts`.
6. Confira os tamanhos mínimos: o teste roda nos dois projetos. Um teste que só vale numa tela de desktop ganha `TEST_TAGS.desktopOnly`, e o projeto `mobile` o deixa de fora; um que só vale na de um celular ganha `TEST_TAGS.mobileOnly`, e o projeto `desktop` o deixa de fora. Um teste que muda no celular lê a fixture `isMobile` do Playwright, nunca o nome do projeto. Telas que ocupam a janela também são conferidas num notebook, em tela cheia e numa janela, com `atNotebookSizes(page, async (size) => …)` de `./support/sizes.ts`, citando `size` na mensagem de cada asserção.
7. Um teste sobre um movimento o liga para si: `page.emulateMedia({ reducedMotion: "no-preference" })`.
8. Divida um teste com mais de uma ideia, ou com mais de umas 30 linhas, em `test.step`s com títulos em inglês, cada um dizendo o que confere (`await test.step("the copy keeps the photos", async () => { … })`). O relatório e o trace de uma falha mostram então o passo em que ela quebrou, não só uma lista de ações. O comentário acima do teste guarda o porquê, em até 3 linhas. Um fluxo em `./locators/` roda como um passo encaixotado (`test.step(título, corpo, { box: true })`), então uma falha dentro de `logIn()` ou `fillItem()` aponta para a linha do teste, não para dentro do arquivo de locators.
9. Procure a tela ou o fluxo no [mapa de cobertura](#mapa-de-cobertura) antes: um comportamento que outro teste confere fica com ele. Depois acrescente a linha do teste, e atualize as linhas de um teste que você remove ou cujas conferências mudam de lugar.
10. Escreva-o em português, o primeiro idioma dos apps. Cada tela mantém um teste em inglês, com `test.use({ language: "en-US" })` e os locators no mesmo idioma, para um texto que ficou fora dos catálogos aparecer ali.

### Escrevendo uma feature

Os fluxos `@smoke` da web são features em Gherkin, que se leem como o fluxo que o usuário percorre, sem o código: o login, a lista do Estoque, cadastrar e editar um item, e navegar pelo Catálogo até uma ficha de motor, com um cenário que confere que a guarda da API vale numa feature também. O [playwright-bdd](https://vitalets.github.io/playwright-bdd/) escreve cada feature como um teste do Playwright, então os cenários dela rodam nos dois projetos, no CI, com as fixtures, os relatórios e os traces de uma spec.

```
apps/web/features/
├── <fluxo>.feature       # login, inventory-list, inventory-form, catalog, api-guard
└── steps/
    ├── fixtures.ts       # o test das features: o do E2E (sessão, estoque, substitutos, guarda) junto com o do playwright-bdd
    ├── common.ts         # os passos que qualquer feature pode usar
    └── <fluxo>.ts        # os passos de cada fluxo
```

1. Uma feature é um fluxo, com o nome dele, como uma spec. O `Feature:` diz numa linha o que o fluxo faz. Cada `Scenario:` tem o título de um teste, `Web:` e o comportamento em inglês, com o que confere e por quê num comentário `#` logo acima. Um cenário parte dos critérios de aceite da task, quando ela os tem ([AGENTS.md](../AGENTS.md#acceptance-criteria)): mantém o título e os passos deles, ou a revisão aceita a mudança.
2. As tags são tags do Gherkin com os valores de `TEST_TAGS`: a área e `@smoke` na feature, `@desktop-only` ou `@mobile-only` num cenário que só vale numa tela. Um cenário que muda com a tela vira dois, um por tela, nunca um passo que lê `isMobile`; o que eles têm em comum vai num `Background:` ou num cenário próprio. `@fail` marca um cenário que tem que falhar, como o `test.fail()`.
3. Um passo diz o que o usuário faz ou vê, em inglês e sem os textos da tela: `When they send a wrong password`, `Then the login says it was refused, and the password is emptied`. O código dele pega os textos dos catálogos (`LOGIN_MESSAGES`, `INVENTORY_SCREEN_TEXTS`…). Um valor de que o cenário trata, como o nome de um item ou os campos que ele preenche, vai no passo como `{string}` ou `{int}`, ou numa tabela de dados.
4. Os passos são feitos com `Given`, `When` e `Then` de `steps/fixtures.ts`, então cada cenário parte do estado das fixtures e toda chamada à API é respondida por um substituto. Eles acham os elementos por `e2e/locators/` e usam os substitutos e os dados de teste de `e2e/`, como uma spec. Um fluxo que começa em outro lugar estende o test com as opções dele e faz os passos a partir dele, exportado para o bddgen achá-lo: o `signedOutTest = test.extend({ signedIn: false })` do login. Um passo que outra feature tem é reaproveitado, não escrito de novo.
5. O bddgen escreve os testes das features em `.features-gen/`, que está no `.gitignore`, e o `test:e2e` o roda antes. Cada tamanho de tela tem dois projetos com o nome dele, um para as specs e um para esses testes, então `--project=desktop` roda os dois. Nunca edite os testes gerados: uma falha se corrige na feature ou nos passos dela.
6. Um comportamento que uma feature confere não é conferido de novo numa spec, e a linha dele no [mapa de cobertura](#mapa-de-cobertura) cita a feature.

### Escrevendo testes com os agentes do Playwright

O Claude Code pode ler o app como um teste lê, e planejar, escrever e corrigir testes rodando-os, pelo MCP do Playwright e pelos agentes de teste dele:

| | O que é | Onde |
|---|---|---|
| `playwright` | O MCP do Playwright (`@playwright/mcp` 0.0.80, no Playwright 1.63 e no Chromium dele): um navegador em 1280×720 com o perfil guardado na memória, que o Claude Code conduz pela árvore de acessibilidade da página | `.mcp.json` |
| `playwright-test` | O MCP do executor de testes: abre a página a partir de uma spec semente, grava o que o gerador faz, escreve o arquivo do teste e roda e depura os testes pelo `apps/web/playwright.config.ts` | `.mcp.json` |
| `playwright-test-planner`, `playwright-test-generator`, `playwright-test-healer` | Os agentes de teste do Playwright, feitos pelo `playwright init-agents --loop=claude`, com as regras do projeto acrescentadas | `.claude/agents/` |
| `e2e/seed.spec.ts` | A semente: o Dashboard com um usuário de teste e o estoque vazio, pelas fixtures | `apps/web/` |
| `specs/` | Os planos de teste do planejador | `apps/web/` |

**Configurando.** Abra o Claude Code na raiz do repositório e aprove os dois servidores do `.mcp.json` quando ele pedir; o `/mcp` os lista. Os dois sobem pelo `cmd /c`, como o Windows exige. O navegador é o Chromium do Playwright, baixado com `playwright install chromium` ([Rodando os testes](#rodando-os-testes)). Os servidores salvam os snapshots das páginas em `.playwright-mcp/`, que está no `.gitignore`. O [CLAUDE.md](../CLAUDE.md#tests-made-with-playwrights-agents) tem as regras que todo teste feito com eles segue.

**Explorando uma tela.** Peça ao Claude Code para abrir a demo com o servidor `playwright`, no site do Pages (https://chriscamilo.github.io/apc-universal-repair/demo/) ou a partir do `site/` servido na :4174, e ler a árvore de acessibilidade da tela: os papéis e nomes de que um locator precisa estão ali. Nunca o aponte para o app web numa API que você não subiu: um servidor na porta 3333 pode ser o app desktop instalado, com dados reais.

**De uma tela a um teste.**

1. Peça o agente `playwright-test-planner`. Ele abre o app a partir da semente, na API e no app web que a execução do servidor de testes sobe ela mesma, explora a tela e salva um plano em `apps/web/specs/<tela-ou-fluxo>.plan.md`.
2. Peça o agente `playwright-test-generator` com um cenário do plano. Ele faz cada passo na página e escreve o teste num novo `e2e/<escopo>-<comportamento>.spec.ts`, nunca numa spec que já existe, porque a ferramenta dele substitui o arquivo inteiro.
3. Deixe o teste no formato do projeto, como o CLAUDE.md diz: os locators em `e2e/locators/<escopo>.ts`, o prefixo no título, o comentário acima dele, as tags, e nenhum comentário antes de cada passo (eles não são `test.step`s; um teste longo é dividido em passos como em [Escrevendo um teste](#escrevendo-um-teste)). Leve-o para a spec da tela ou do fluxo dele quando houver uma; um fluxo próprio mantém o arquivo, com o nome `<área>-<fluxo>.spec.ts`.
4. Rode-o nos dois projetos, e depois a suíte inteira ([Rodando os testes](#rodando-os-testes)).

**Corrigindo um teste que falha.** Peça o agente `playwright-test-healer`. Ele roda os testes, pausa numa falha com o snapshot da página, corrige o teste e o roda de novo. Ele nunca enfraquece uma asserção, pula o teste ou acrescenta uma espera: quando o app está errado, deixa o teste falhando e diz o que o app faz.

**Revisando o que os agentes mudam.** Leia o diff como qualquer outro, e confira:

- toda asserção que o teste tinha continua lá, com os mesmos valores esperados, a menos que o comportamento pretendido do app tenha mudado;
- não há `waitForTimeout`, timeout maior, `test.fixme()` nem `test.skip()`;
- os locators vêm de `e2e/locators/`, e o estado das fixtures, não de passos que o montam;
- o teste acrescenta uma cobertura que nenhum outro tem, como o [mapa de cobertura](#mapa-de-cobertura) mostra, e tem a linha dele lá. Se não, descarte-o, com o plano dele.

**Depois de uma atualização do Playwright,** o `playwright init-agents --loop=claude` em `apps/web` escreve os novos agentes em `apps/web/.claude/agents/`, com uma semente e um `.mcp.json` próprios. Leve os agentes para `.claude/agents/` e devolva os parágrafos do projeto, mantenha o `e2e/seed.spec.ts` e o `.mcp.json` da raiz, e fixe a versão do `@playwright/mcp` feita no mesmo Playwright.

### Rodando os testes

Antes da primeira execução, baixe o Chromium:

```bash
pnpm --filter @apc/web exec playwright install chromium
```

| Comando | O que faz |
|---|---|
| `pnpm --filter @apc/web test:e2e` | E2E da web, nos dois projetos: o bddgen escreve os testes das features, e o Playwright os roda com as specs |
| `pnpm --filter @apc/web exec bddgen` | Escreve os testes das features, antes de rodar o Playwright à mão |
| `pnpm --filter @apc/web exec playwright test e2e/login.spec.ts` | Uma spec |
| `pnpm --filter @apc/web exec playwright test e2e/login.spec.ts:31` | O teste daquela linha |
| `pnpm --filter @apc/web exec playwright test -g "user menu"` | Os testes cujo título casa |
| `pnpm --filter @apc/web test:e2e:smoke` | Os testes `@smoke`; o `@apc/desktop` tem o mesmo script |
| `pnpm --filter @apc/web exec playwright test --grep @inventory` | Os testes com uma tag; `--grep-invert @layout` deixa uma tag de fora |
| `pnpm --filter @apc/web exec playwright test --list --grep @smoke` | Lista os testes com uma tag, sem rodá-los |
| `pnpm --filter @apc/web exec playwright test --project=mobile` | Só o projeto 360×780 |
| `pnpm --filter @apc/web test:e2e:ui` | Modo UI: escolher, acompanhar e voltar no tempo dos testes |
| `pnpm --filter @apc/web exec playwright test --headed` | Com o navegador na tela |
| `pnpm --filter @apc/web exec playwright test --debug` | Passo a passo no Playwright Inspector |
| `pnpm --filter @apc/web exec playwright codegen localhost:5173` | Grava cliques como locators, para começar um teste |
| `pnpm --filter @apc/web test:e2e:demo` | E2E da demo (monte o `site/` antes, abaixo) |
| `pnpm --filter @apc/desktop test:e2e` | E2E do desktop (faça antes o build da web e do desktop) |
| `pnpm --filter @apc/mobile build:e2e` | Gera o app do celular e o APK de teste para o emulador |
| `pnpm --filter @apc/mobile test:e2e` | E2E do celular, no emulador dos testes (abaixo) |
| `pnpm --filter @apc/mobile test:e2e e2e/inventory-form.e2e.ts` | Uma spec do celular; `-t @smoke` roda os testes com uma tag |

**O E2E da web sobe a própria API e o próprio app web.** Se algo já responde na porta 3333 ou na 5173, a execução falha com `… is already used`: na 3333 pode ser o app desktop instalado, servindo seus dados reais. Feche-o, ou descubra quem ocupa a porta no PowerShell (se nada aparecer, ninguém escuta ali):

```powershell
Get-NetTCPConnection -LocalPort 3333 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Get-CimInstance Win32_Process -Filter "ProcessId=$($_.OwningProcess)" | Select-Object ProcessId, CommandLine }
```

Para reaproveitar uma API e um app web que você mesmo subiu (`pnpm dev`), e rodar mais rápido, defina `E2E_REUSE=1`. Confira antes quem responde na 3333: o E2E da web só manda tokens falsos, mas um teste nunca deve alcançar dados reais.

```bash
E2E_REUSE=1 pnpm --filter @apc/web test:e2e
```

**Demo:** a suíte roda no site como o Pages o serve, então monte-o em `site/` como o workflow do Pages faz:

```bash
pnpm --filter @apc/web run build:demo
```

```bash
mkdir -p site && rm -rf site/demo && cp -r apps/web/dist-demo site/demo && cp docs/site/404.html site/
```

```bash
pnpm --filter @apc/web test:e2e:demo
```

**Desktop:** faça o build dos dois apps e rode a suíte:

```bash
pnpm turbo run build --filter=@apc/web --filter=@apc/desktop
```

```bash
pnpm --filter @apc/desktop test:e2e
```

**Celular:** a suíte precisa do SDK do Android (`ANDROID_HOME`), do Java 17 e de um emulador só dela, criado uma vez com as ferramentas do SDK (ou o Device Manager do Android Studio) na imagem de sistema que o CI usa:

```bash
sdkmanager "system-images;android-37.0;google_apis;x86_64"
```

```bash
avdmanager create avd --name APC_E2E --package "system-images;android-37.0;google_apis;x86_64" --device pixel_7
```

O Detox liga o `APC_E2E`, ou o AVD que o `DETOX_AVD` nomeia. Ele desinstala o app dele, com os dados, antes de cada login: nunca lhe dê um emulador em que o app guarda dados de verdade. Gere os APKs, na primeira vez e depois de cada mudança no app, e rode a suíte; o Detox liga o emulador quando ele não está rodando. Quando a execução termina, com os testes passando, falhando ou interrompidos, o `test:e2e` fecha o emulador que ela ligou, e deixa um que já estava aberto. Ele avisa quando o APK é mais antigo que o código do app. Os testes sobem a própria API em portas livres, então nada precisa rodar antes, e eles nunca alcançam um servidor na porta 3333.

```bash
pnpm --filter @apc/mobile build:e2e
```

```bash
pnpm --filter @apc/mobile test:e2e
```

As opções depois dele são do Detox e do Jest: um arquivo (`e2e/catalog.e2e.ts`), ou os testes com um texto no título (`-t "a brand"`). `--screenshots` é do próprio script: cada passo salva a tela em que terminou em `apps/mobile/artifacts/steps/<teste>/<número> <passo>.png`, e o que falhou leva `(failed)` no nome. A pasta guarda só a última execução.

```bash
pnpm --filter @apc/mobile test:e2e --screenshots
```

### Testes de screenshot

A aparência dos componentes base é comparada com imagens de referência: o botão, o campo de texto, o select, o chip de filtro, o diálogo de confirmação, o toast e a linha de tabela, cada um nos 4 estilos e nos 2 modos, 56 screenshots. Cada teste renderiza uma story do componente com o preview do Storybook (`composeStory`), com o tema, as fontes e os decorators dele, então o screenshot mostra o que a story mostra, e o `toMatchScreenshot` do Vitest Browser Mode reprova quando ele difere da referência.

| Componente | Story | O que mostra |
|---|---|---|
| Botão | `States` | cada variante em repouso, desabilitada e ocupada |
| Campo de texto | `States` | vazio, preenchido, com ajuda, com erro, desabilitado, um número, várias linhas e uma busca |
| Select | `States` | nada, uma e várias escolhas, uma escolha única e desabilitado |
| Chip de filtro | `States` | cada chip ligado e desligado, nos dois tamanhos |
| Diálogo de confirmação | `Confirm` | o diálogo, aberto pelo Excluir item |
| Toast | `Kinds` | um toast de sucesso, um de erro, um de aviso e um de informação |
| Linha de tabela | `Inventory` | itens com fotos, abaixo do mínimo e sem estoque |

```
apps/web/
├── vitest.screenshots.config.ts    # os testes de screenshot, à parte do `pnpm test`, numa página de 1280×720
└── src/
    ├── test-screenshots.tsx        # screenshotInEveryTheme(): uma story comparada em cada estilo e modo
    └── components/<Componente>/
        ├── <Componente>.screenshot.test.tsx
        └── __screenshots__/<Componente>.screenshot.test.tsx/
            └── <story>-<estilo>-<modo>-chromium-linux.png   # as referências
```

Um componente base novo ganha o seu arquivo, com `screenshotInEveryTheme("<o que mostra, no plural, em inglês>", stories, "<story>")` e o comentário acima, como qualquer teste. Uma story que precisa abrir algo antes passa o `open`, e o `element` a fotografar, como a do diálogo faz.

**As referências são imagens Linux, feitas na imagem do Playwright** (`mcr.microsoft.com/playwright:v1.63.0-noble`, a mesma em que o job `lint-build-test` do CI roda). Fontes e anti-aliasing mudam de um sistema para outro, então uma referência só vale onde foi feita: por isso os testes de screenshot ficam fora do `pnpm test` e rodam num passo próprio do `ci.yml`. No Windows ou no macOS,

```bash
pnpm --filter @apc/web test:screenshots
```

grava referências daquele sistema (`-win32.png`, `-darwin.png`) na primeira execução e compara com elas depois, o que mostra o que uma mudança faz num componente antes do push. O `.gitignore` as deixa de fora; só as Linux são commitadas.

**Um screenshot que mudou reprova** com a referência, o screenshot tirado e a diferença entre eles anexados, em `apps/web/.vitest/attachments/` localmente. No CI o job os sobe, com toda referência que gravou, no artefato `screenshots`, guardado por 7 dias.

**Adicionar ou atualizar referências** não precisa de Docker, porque o CI as faz:

1. Um teste novo ainda não tem referência. Para um componente cuja aparência mudou de propósito, apague as referências que reprovaram (`git rm` nos arquivos `-linux.png` delas).
2. Faça o push. O passo do CI roda com `--update=new`: grava cada referência que falta e reprova o teste dela, então um pull request nunca passa com uma referência faltando.
3. Baixe o artefato em `apps/web`, o que põe cada imagem no lugar (o id da execução está na URL dela, ou no `gh run list --branch <branch>`):

   ```bash
   gh run download <run-id> -n screenshots -D apps/web
   ```

4. Olhe cada referência nova, e a diferença de cada uma que mudou, antes de commitá-la: a referência é o que o teste tem como certo. Commite os arquivos `-linux.png` e faça o push; o passo passa.

### Relatórios e traces

- **Um teste que falha deixa um trace, um screenshot e o relatório HTML,** localmente e no CI. Localmente todo teste grava um trace, guardado só quando falha (`retain-on-failure`); no CI a primeira retentativa grava um (`on-first-retry`). O terminal continua listando os resultados; o relatório HTML é gerado a cada execução e nunca abre sozinho:

  | Suíte | Relatório HTML | Traces e screenshots |
  |---|---|---|
  | Web | `apps/web/playwright-report/` | `apps/web/test-results/<teste>/` |
  | Demo | `apps/web/playwright-report-demo/` | `apps/web/test-results-demo/<teste>/` |
  | Desktop | `apps/desktop/playwright-report/` | `apps/desktop/test-results/<teste>/` |

  ```bash
  pnpm --filter @apc/web exec playwright show-report
  ```

  `show-report playwright-report-demo` abre o da demo; `pnpm --filter @apc/desktop exec playwright show-report`, o do desktop.
- **Um trace** abre na página do teste que falhou no relatório, ou com (o `exec` roda em `apps/web`, então o caminho começa ali):

  ```bash
  pnpm --filter @apc/web exec playwright show-trace test-results/<teste>/trace.zip
  ```

  Para guardar o de um teste que passa, passe `--trace on`.
- **Desktop:** o screenshot do Playwright captura as janelas do app, mas o `trace.zip` dele só tem os passos do teste. Então o `launchApp` grava cada app que o teste abriu, pela mesma opção `trace`, em `trace-1.zip`, `trace-2.zip`…, anexados ao teste. O trace de um app é salvo quando ele fecha, pelo `app.close()` do teste ou quando o teste termina; um app que sai de outro jeito fica sem.
- **Celular:** o Detox mostra cada teste e a falha dele no terminal. Com `--record-logs failing --take-screenshots failing --record-videos failing --artifacts-location <pasta>` ele guarda o log do app, um screenshot e uma gravação de cada teste que falhou nessa pasta, como o CI faz: o job `e2e` do workflow *Android*, que roda quando o workflow é rodado à mão e antes de cada release, e uma falha para a release (os pull requests o pulam), os envia no artefato `android-e2e-artifacts` quando um teste falha, guardado por 7 dias. No Windows o Detox não consegue salvá-los, porque nomeia as pastas deles com ✓ e ✗, que o `adb pull` não consegue gravar lá: rode com `--screenshots`, que salva a tela de cada passo em qualquer sistema ([Rodando os testes](#rodando-os-testes)).
- **No CI** o reporter `github` marca cada falha nas linhas do pull request, e o relatório HTML é enviado quando o job falha, guardado por 7 dias:

  | Workflow | Suíte | Artefato |
  |---|---|---|
  | `ci.yml` (todo pull request, e cada push na main) | E2E da web | `playwright-report` |
  | `desktop.yml` (pull requests que mexem no desktop, na web ou no shared) | E2E do desktop, no `windows-latest` | `desktop-playwright-report` |
  | `pages.yml` (pull requests que mexem na API, na web, no shared ou no site) | E2E da demo | `demo-playwright-report` |

  Baixe o artefato na página *Summary* da execução, descompacte e abra com `playwright show-report <pasta>`. Os traces dos testes que tiveram retentativa estão dentro.

  Num push na main, o `ci.yml` envia o relatório do E2E da web em toda execução, guardado por 30 dias, e o workflow do Pages põe o da última execução verde no site, em [`/report/`](https://chriscamilo.github.io/apc-universal-repair/report/): o CI passando na main o publica de novo, e uma execução que falha deixa o último bom no ar.
- `test-results/`, `playwright-report/`, os `test-results-demo/` e `playwright-report-demo/` da demo, e `blob-report/` estão no `.gitignore`.

### Cobertura de código

Cada pacote mede quanto do seu código os testes unitários e de componente rodam, e a API também os seus testes de banco: a parcela das linhas, dos branches e das funções. As linhas de cada pacote têm um piso abaixo do qual uma execução não pode ficar, um pouco abaixo da parcela de quando ele foi definido ([Pisos](#pisos)); os branches e as funções só são medidos. Os E2E não contam para ela: eles rodam o app construído num navegador, e o que cobrem está no [mapa de cobertura](#mapa-de-cobertura).

| Pacote | Como mede | Conta |
|---|---|---|
| `@apc/web` | O `@vitest/coverage-v8` do Vitest, lido pelo V8 no Chromium dos testes | todo arquivo de `src/` menos os testes, as stories e os `test-*`, um arquivo que nenhum teste carrega com 0% |
| `@apc/mobile` | O `--coverage` do Jest | todo arquivo de `src/` menos os testes, um arquivo que nenhum teste carrega com 0% |
| `@apc/api`, `@apc/desktop`, `@apc/domain`, `@apc/tokens`, `@apc/ui-spec` | O `--experimental-test-coverage` do Node, pelo `scripts/test-coverage.mjs` | os arquivos de `src/` que os testes carregam, sem os testes e o código que o Prisma gera (`src/generated/`); um arquivo que nenhum teste carrega fica de fora. A API soma o relatório dos testes de banco ao dos unitários: uma linha, um branch ou uma função conta como rodada quando qualquer um dos dois a rodou |

| Comando | O que faz |
|---|---|
| `pnpm test:coverage` | Os testes unitários e de componente de todos os pacotes, medindo a cobertura, e depois uma tabela com as linhas, os branches e as funções de cada pacote (`scripts/coverage-summary.mjs`) |
| `pnpm --filter @apc/web test:coverage` | Os de um pacote, com o resumo ou a tabela por arquivo depois dos testes |
| `pnpm --filter @apc/api test:db:coverage` | Os testes de banco da API, medindo a cobertura, em `coverage/db.info`, que a tabela soma ao relatório dos unitários. Como o `test:db`, roda no banco que o `DATABASE_URL` aponta: um de rascunho, migrado e com o seed, nunca um com dados de verdade |

**Lendo a cobertura.** Cada pacote escreve `coverage/lcov.info`, no `.gitignore`, e a tabela soma todo relatório `.info` do `coverage/` de um pacote; a web e o celular escrevem também `coverage/lcov-report/index.html`, que mostra as linhas de cada arquivo que os testes nunca rodam. Uma parcela baixa num arquivo aponta o código a testar, na camada mais barata que pega os defeitos dele; uma alta não diz que os testes conferem o que esse código faz. As ferramentas contam funções e branches de jeitos diferentes (o Node conta cada função que o V8 compila, o Vitest e o Jest as do código-fonte), então compare um pacote com ele mesmo ao longo do tempo, não com outro.

**No CI,** o job `lint-build-test` roda o `test:coverage` de cada pacote no lugar de `pnpm test` e sobe o `coverage/` de cada pacote como o artefato `coverage`; cada job `migrations` roda o `test:db:coverage` no seu banco e sobe o relatório como `coverage-db-postgresql` ou `coverage-db-sqlite`. Todos ficam guardados por 7 dias. Quando eles passam, o job `coverage` os soma e escreve a tabela na página *Summary* da execução e no log dele. O Turbo guarda em cache os relatórios de cada pacote junto com os testes, então um pacote que não mudou traz de volta os últimos.

#### Pisos

O `FLOORS` do `scripts/coverage-summary.mjs` guarda o piso de cada pacote: a parcela das linhas que os testes dele precisam rodar, menos de um ponto abaixo da parcela de quando ele foi definido, arredondada para baixo até o meio ponto. Depois da tabela, o resumo confere cada pacote com o seu piso, e reprova o `pnpm test:coverage` e o job `coverage` do CI quando um fica abaixo dele, sem piso ou sem relatório, dizendo qual e por quanto. O piso da API conta os testes de banco, então só é conferido quando os relatórios deles estão lá: no CI, ou localmente depois do `test:db:coverage`; o `pnpm test:coverage` sozinho diz que ele não foi conferido.

- **Abaixo do piso:** teste o código que o pull request deixou sem teste, na camada mais barata que pega os defeitos dele. Nunca baixe um piso para um pull request passar.
- **A parcela subiu de vez:** suba o piso no mesmo pull request ou num seguinte, para menos de um ponto abaixo da parcela nova, e o ganho fica guardado.
- **Um pacote novo com `test:coverage`:** acrescente o piso dele; o `coverage-summary.test.mjs` reprova enquanto um pacote que mede a cobertura não tiver piso.

### Mantendo os testes

- **Mudou um texto da interface:** o E2E encontra os elementos pelos nomes em português. Troque o texto no teste também, ou melhor, leia-o do módulo compartilhado que já o guarda (`LOGIN_MESSAGES`, `REGISTER_MESSAGES`, `ENGINE_SHEETS`), como as specs de login e cadastro fazem.
- **Mudou a API:** uma rota nova ou alterada chega a três substitutos: `apps/web/e2e/stubs/items.ts`/`users.ts` (E2E da web), `apps/desktop/e2e/stubApi.ts` (E2E do desktop) e `apps/web/src/demo/demoApi.ts` (a demo). O CI confere os três contra o `@apc/domain/api-routes`: `e2e/stand-ins.spec.ts`, `e2e/stub-api.spec.ts` e `demoRoutes.test.ts` chamam cada rota que um substituto responde e leem o corpo com o schema da API, e reprovam uma rota da lista que nem é chamada nem está nomeada como uma que o substituto deixa de fora. Atualize os substitutos, ou essa lista, no mesmo pull request. O E2E do celular roda a API de verdade, então não tem substituto; uma mudança nas rotas de pareamento, de sessão ou de itens chega ao `apps/mobile/e2e/support/computer.ts`.
- **Style ids mudam** com o nome do arquivo de um componente ou seus slots. Um teste que lê um deles falha com "element not found": procure o id em `e2e/locators/` e siga o novo ali, que as specs seguem junto. Um rótulo renomeado muda ali do mesmo jeito.
- **Mudou a aparência de um componente base:** os testes de screenshot dele reprovam no CI, com as diferenças no artefato `screenshots`. Quando a mudança é de propósito, atualize as referências como diz [Testes de screenshot](#testes-de-screenshot); quando não é, corrija o componente.
- **Uma aba em construção** deixa seus testes pulados, atrás de um `test.skip` que lê a marca `wip` da aba (como as specs do Catálogo fizeram até a #449). Eles voltam sozinhos quando o `wip` sai.
- **Um teste instável:** o CI derruba um teste que só passou numa retentativa e o marca como flaky no relatório, com o trace da retentativa. Rode-o muitas vezes para vê-lo falhar (`--repeat-each=20 --workers=4`), grave um trace (`--trace on`) e corrija a espera, não o timeout: espere pelo que o usuário veria (`toBeVisible`, `toHaveURL`, `expect.poll`), nunca `waitForTimeout`. Quando o errado é o app, abra um bug com a sua severidade ("Bugs" no AGENTS.md).
- **Atualizando o Playwright:** `@playwright/test` e `playwright` no `apps/web`, `@playwright/test` no `apps/desktop` e `@vitest/browser-playwright` andam juntos. Depois baixe o navegador de novo (`playwright install chromium`) e troque a tag da imagem do Playwright no `.github/workflows/ci.yml` e no `pages.yml` (`mcr.microsoft.com/playwright:v<versão>-noble`) pela versão nova: os jobs do CI com Playwright rodam nessa imagem, que traz o navegador e as bibliotecas de que ele precisa, e o `scripts/playwright-image.mjs` reprova o CI enquanto a tag e o lockfile forem diferentes. Uma imagem nova traz um Chromium novo, que pode desenhar os componentes um pouco diferente: atualize as referências de screenshot em que a execução reprovar, como diz [Testes de screenshot](#testes-de-screenshot).
