// Writes each package's code coverage as a Markdown table (#615), from the lcov reports in its coverage/ folder: the
// coverage/lcov.info its test:coverage writes, and for the API the db-<database>.info of its database tests, which
// CI's migrations jobs write (#657). It is the share of lines, branches and functions those tests run. `pnpm
// test:coverage` prints it after the tests, and CI's coverage job adds it to the run's summary. Coverage is measured,
// not a gate: this never fails on a low number.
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
 * Adds up a package's lcov reports, one or more, as the API's unit and database tests write them (#657): a line, branch
 * or function counts once, as run when any report ran it. Lines are told apart by their number, a function by its first
 * line and the order of the functions on it, and a branch by its line and the order of the branches on it, as each
 * run numbers its blocks and anonymous functions in the order it met them.
 * @param {string[]} reports The reports' texts: per file (SF), its lines (DA), branches (BRDA) and functions (FN, FNDA).
 * @returns {Coverage} The totals.
 */
export function merge(reports) {
  /** @type {Map<string, { lines: Map<string, number>, branches: Map<string, number>, functions: Map<string, number> }>} */
  const files = new Map();
  for (const report of reports) {
    let file;
    /** How many branches and functions the file has had on each line so far, by kind and line. */
    let seen = new Map();
    /** The keys of the functions of each name in this file, in order: two methods may share a name, and their FNDA come in the order of their FN. */
    let functionKeys = new Map();
    const keyOn = (kind, line) => {
      const order = seen.get(`${kind}${line}`) ?? 0;
      seen.set(`${kind}${line}`, order + 1);
      return `${line}#${order}`;
    };
    const record = (counts, key, hits) => counts.set(key, Math.max(counts.get(key) ?? 0, hits));
    for (const text of report.split(/\r?\n/)) {
      const colon = text.indexOf(":");
      const [tag, fields] = [text.slice(0, colon), text.slice(colon + 1).split(",")];
      if (tag === "SF") {
        file = files.get(fields.join(",")) ?? { lines: new Map(), branches: new Map(), functions: new Map() };
        files.set(fields.join(","), file);
        seen = new Map();
        functionKeys = new Map();
      } else if (tag === "DA") {
        record(file.lines, fields[0], Number(fields[1]));
      } else if (tag === "BRDA") {
        record(file.branches, keyOn("BRDA", fields[0]), fields[3] === "-" ? 0 : Number(fields[3]));
      } else if (tag === "FN") {
        const key = keyOn("FN", fields[0]);
        functionKeys.set(fields.at(-1), [...(functionKeys.get(fields.at(-1)) ?? []), key]);
        record(file.functions, key, 0);
      } else if (tag === "FNDA") {
        const key = functionKeys.get(fields.at(-1))?.shift();
        if (key !== undefined) {
          record(file.functions, key, Number(fields[0]));
        }
      }
    }
  }
  /** @type {Coverage} */
  const coverage = { lines: { found: 0, hit: 0 }, branches: { found: 0, hit: 0 }, functions: { found: 0, hit: 0 } };
  for (const file of files.values()) {
    for (const kind of /** @type {const} */ (["lines", "branches", "functions"])) {
      coverage[kind].found += file[kind].size;
      coverage[kind].hit += [...file[kind].values()].filter((hits) => hits > 0).length;
    }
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
      const reports = path.join(ROOT, workspace, folder, "coverage");
      const files = existsSync(reports) ? readdirSync(reports).filter((file) => file.endsWith(".info")).sort() : [];
      if (files.length > 0) {
        const { name } = JSON.parse(readFileSync(path.join(ROOT, workspace, folder, "package.json"), "utf8"));
        packages[name] = merge(files.map((file) => readFileSync(path.join(reports, file), "utf8")));
      }
    }
  }
  const summary = table(packages);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  }
}
