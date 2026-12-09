import { availableParallelism } from "node:os";
import { defineConfig, devices } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from "@apc/ui-spec/screens";
import { DEV_SERVER_PORT } from "@apc/domain/server";
import { TEST_TAGS } from "@apc/domain/test-tags";

const isCI = !!process.env.CI;
// The run starts the API and the web app itself, and fails if something already answers on their ports: on 3333 that
// may be the installed desktop app with its real data. E2E_REUSE=1 reuses servers you started yourself.
const reuse = !isCI && process.env.E2E_REUSE === "1";

// The @smoke flows are Gherkin features (features/*.feature), whose steps (features/steps/) reuse the E2E's fixtures,
// locators and stand-ins: bddgen, which test:e2e runs first, writes each feature as a test in .features-gen/, the folder
// this returns. playwright-bdd finds its config by the test folder, so the features run in projects of their own.
const features = defineBddConfig({ features: "features/*.feature", steps: "features/steps/*.ts", outputDir: ".features-gen" });

// Minimum supported screen sizes from AGENTS.md. Each leaves out the tests of the other's screen.
const screens = [
  {
    name: "desktop",
    grepInvert: new RegExp(TEST_TAGS.mobileOnly),
    use: { ...devices["Desktop Chrome"], viewport: { width: MIN_DESKTOP_WIDTH, height: MIN_DESKTOP_HEIGHT } },
  },
  {
    name: "mobile",
    grepInvert: new RegExp(TEST_TAGS.desktopOnly),
    use: { ...devices["Desktop Chrome"], viewport: { width: MIN_MOBILE_WIDTH, height: MIN_MOBILE_HEIGHT }, isMobile: true, hasTouch: true },
  },
];

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // Half the cores, as Playwright's default, but at most 4: one Vite dev server serves every worker's pages, a few
  // hundred modules a load, and serves hardly more of them past 4 workers. More workers only make each load wait longer:
  // on a 28-core machine, 14 workers made the tests with a few loads run out of time whenever the machine slowed down.
  workers: Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2))),
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // A test that passes only on a retry fails the run on CI, with the trace of its retry: a flaky test is a bug, in the
  // test or in the app, not something the retries hide.
  failOnFlakyTests: isCI,
  // A failed test leaves a trace, a screenshot and the HTML report, which never opens by itself: on CI the trace of its
  // first retry, locally of its one run.
  reporter: [[isCI ? "github" : "list"], ["html", { open: "never" }]],
  // Reduced motion, as in the component tests: dialogs, menus and lists open and close at once, so a test never reads
  // one halfway through a transition.
  use: {
    baseURL: "http://localhost:5173",
    reducedMotion: "reduce",
    trace: isCI ? "on-first-retry" : "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // Each screen runs the specs in e2e/ and the features, in two projects with its name: --project=desktop picks both.
  projects: screens.flatMap((screen) => [screen, { ...screen, testDir: features }]),
  webServer: [
    {
      command: "pnpm --filter @apc/api run dev",
      url: `http://localhost:${DEV_SERVER_PORT}/health`,
      reuseExistingServer: reuse,
    },
    {
      command: "pnpm dev",
      url: "http://localhost:5173",
      reuseExistingServer: reuse,
    },
  ],
});
