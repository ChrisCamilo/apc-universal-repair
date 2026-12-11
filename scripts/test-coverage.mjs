// Runs a package's Node tests with coverage (#615): the test:coverage of the API, the desktop app and the shared
// packages. It takes the arguments of the package's test script after `node`, e.g.
// `node ../../scripts/test-coverage.mjs --experimental-strip-types "src/**/*.test.ts"`, and adds Node's coverage of
// the package's own code in src/, without its tests and the code Prisma generates (#657): a table after the tests,
// and coverage/lcov.info, which CI's summary reads (scripts/coverage-summary.mjs). Node doesn't make the report's folder, so this does.
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync("coverage", { recursive: true });
const { status } = spawnSync(
  process.execPath,
  [
    "--enable-source-maps",
    "--experimental-test-coverage",
    "--test-coverage-include=src/**/*.ts",
    "--test-coverage-exclude=src/**/*.test.ts",
    "--test-coverage-exclude=src/**/*.db-test.ts",
    "--test-coverage-exclude=src/generated/**",
    "--test-reporter=spec",
    "--test-reporter-destination=stdout",
    "--test-reporter=lcov",
    "--test-reporter-destination=coverage/lcov.info",
    "--test",
    ...process.argv.slice(2),
  ],
  { stdio: "inherit" },
);
process.exitCode = status ?? 1;
