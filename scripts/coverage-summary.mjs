// Writes each package's code coverage as a Markdown table (#615), from the coverage/lcov.info its test:coverage writes:
// the share of lines, branches and functions its unit and component tests run. `pnpm test:coverage` prints it after
// the tests, and CI adds it to the job's summary. Coverage is measured, not a gate: this never fails on a low number.
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** The repository's folder. */
const ROOT = path.join(import.meta.dirname, "..");
/** The folders that hold the workspace's packages. */
const WORKSPACES = ["apps", "packages"];

/**
 * @typedef {{ found: number, hit: number }} Count How many of a kind the code has, and how many the tests ran.
 * @typedef {{ lines: Count, branches: Count, functions: Count }} Coverage A package's coverage.
 */

/**
 * Adds up an lcov report's lines, branches and functions over its files.
 * @param {string} lcov The report's text: per file, LF/LH for lines, BRF/BRH for branches and FNF/FNH for functions.
 * @returns {Coverage} The totals.
 */
export function totals(lcov) {
  /** @type {Coverage} */
  const coverage = { lines: { found: 0, hit: 0 }, branches: { found: 0, hit: 0 }, functions: { found: 0, hit: 0 } };
  const kinds = { LF: ["lines", "found"], LH: ["lines", "hit"], BRF: ["branches", "found"], BRH: ["branches", "hit"], FNF: ["functions", "found"], FNH: ["functions", "hit"] };
  for (const [, key, value] of lcov.matchAll(/^(LF|LH|BRF|BRH|FNF|FNH):(\d+)\s*$/gm)) {
    const [kind, count] = kinds[key];
    coverage[kind][count] += Number(value);
  }
  return coverage;
}

/**
 * Writes a count as a share.
 * @param {Count} count The count.
 * @returns {string} E.g. "82.7% (3917/4735)", or "—" when the code has none of that kind.
 */
export function share({ found, hit }) {
  return found === 0 ? "—" : `${((hit / found) * 100).toFixed(1)}% (${hit}/${found})`;
}

/**
 * Writes the packages' coverage as a Markdown table.
 * @param {Record<string, Coverage>} packages Each package's coverage, by its name.
 * @returns {string} The table, under a heading.
 */
export function table(packages) {
  const rows = Object.entries(packages).map(([name, { lines, branches, functions }]) => `| \`${name}\` | ${share(lines)} | ${share(branches)} | ${share(functions)} |`);
  return ["### Code coverage", "", "| Package | Lines | Branches | Functions |", "|---|---|---|---|", ...rows, ""].join("\n");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  /** @type {Record<string, Coverage>} */
  const packages = {};
  for (const workspace of WORKSPACES) {
    for (const folder of readdirSync(path.join(ROOT, workspace)).sort()) {
      const report = path.join(ROOT, workspace, folder, "coverage", "lcov.info");
      if (existsSync(report)) {
        const { name } = JSON.parse(readFileSync(path.join(ROOT, workspace, folder, "package.json"), "utf8"));
        packages[name] = totals(readFileSync(report, "utf8"));
      }
    }
  }
  const summary = table(packages);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  }
}
