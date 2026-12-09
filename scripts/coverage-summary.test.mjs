import assert from "node:assert/strict";
import { test } from "node:test";
import { share, table, totals } from "./coverage-summary.mjs";

// The coverage summary CI writes to its job's summary (scripts/coverage-summary.mjs): how it adds up an lcov report
// and writes each package's row.

/** An lcov report of two files, as Node, Vitest and Jest write it. */
const LCOV = [
  "TN:",
  "SF:src/a.ts",
  "FNF:4",
  "FNH:3",
  "BRF:10",
  "BRH:5",
  "LF:20",
  "LH:18",
  "end_of_record",
  "SF:src/b.ts",
  "FNF:1",
  "FNH:1",
  "BRF:0",
  "BRH:0",
  "LF:5",
  "LH:2",
  "end_of_record",
  "",
].join("\r\n");

// Checks the lines, branches and functions of every file are added up, with Windows line endings too.
test("Repo: the coverage summary adds up an lcov report's files", () => {
  assert.deepEqual(totals(LCOV), { lines: { found: 25, hit: 20 }, branches: { found: 10, hit: 5 }, functions: { found: 5, hit: 4 } });
});

// Checks a share is written with one decimal and its counts, and a kind the code has none of as a dash, not 0% or NaN.
test("Repo: the coverage summary writes a share, or a dash when there is nothing to cover", () => {
  assert.equal(share({ found: 4735, hit: 3917 }), "82.7% (3917/4735)");
  assert.equal(share({ found: 0, hit: 0 }), "—");
});

// Checks the table has a row per package, by its name, with its lines, branches and functions.
test("Repo: the coverage summary has a row per package", () => {
  const summary = table({ "@apc/domain": totals(LCOV) });
  assert.match(summary, /^\| Package \| Lines \| Branches \| Functions \|$/m);
  assert.match(summary, /^\| `@apc\/domain` \| 80\.0% \(20\/25\) \| 50\.0% \(5\/10\) \| 80\.0% \(4\/5\) \|$/m);
});
