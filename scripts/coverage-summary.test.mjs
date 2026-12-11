import assert from "node:assert/strict";
import { test } from "node:test";
import { merge, share, table } from "./coverage-summary.mjs";

// The coverage summary CI writes to its run's summary (scripts/coverage-summary.mjs): how it adds up a package's lcov
// reports and writes each package's row.

/** An lcov report of two files, as Node, Vitest and Jest write it: two functions named `a`, as two methods may be. */
const UNIT = [
  "TN:",
  "SF:src/a.ts",
  "FN:1,a",
  "FN:5,anonymous_1",
  "FN:9,a",
  "FNDA:2,a",
  "FNDA:0,anonymous_1",
  "FNDA:0,a",
  "FNF:3",
  "FNH:1",
  "BRDA:1,0,0,3",
  "BRDA:1,0,1,-",
  "BRF:2",
  "BRH:1",
  "DA:1,3",
  "DA:2,0",
  "DA:5,0",
  "DA:9,1",
  "LF:4",
  "LH:2",
  "end_of_record",
  "SF:src/b.ts",
  "DA:1,1",
  "LF:1",
  "LH:1",
  "end_of_record",
  "",
].join("\r\n");

/**
 * The database tests' report of the same package, as another run numbers them: the anonymous function and the blocks
 * get other numbers, and it loads a file the unit tests don't.
 */
const DATABASE = [
  "TN:",
  "SF:src/a.ts",
  "FN:1,a",
  "FN:5,anonymous_0",
  "FN:9,a",
  "FNDA:0,a",
  "FNDA:4,anonymous_0",
  "FNDA:0,a",
  "BRDA:1,7,0,0",
  "BRDA:1,7,1,5",
  "DA:1,0",
  "DA:2,4",
  "DA:5,1",
  "DA:9,0",
  "end_of_record",
  "SF:src/c.ts",
  "DA:1,0",
  "end_of_record",
  "",
].join("\n");

// Checks one report's lines, branches and functions are added up over its files, with Windows line endings, and a
// function that shares its name with another counts by its own FNDA.
test("Repo: the coverage summary adds up an lcov report's files", () => {
  assert.deepEqual(merge([UNIT]), { lines: { found: 5, hit: 3 }, branches: { found: 2, hit: 1 }, functions: { found: 3, hit: 1 } });
});

// Checks the API's unit and database reports count each line, branch and function once, as run when either ran it,
// though the two runs number its anonymous functions and blocks apart (#657).
test("Repo: the coverage summary joins a package's reports", () => {
  assert.deepEqual(merge([UNIT, DATABASE]), { lines: { found: 6, hit: 5 }, branches: { found: 2, hit: 2 }, functions: { found: 3, hit: 2 } });
});

// Checks a share is written with one decimal and its counts, and a kind the code has none of as a dash, not 0% or NaN.
test("Repo: the coverage summary writes a share, or a dash when there is nothing to cover", () => {
  assert.equal(share({ found: 4735, hit: 3917 }), "82.7% (3917/4735)");
  assert.equal(share({ found: 0, hit: 0 }), "—");
});

// Checks the table has a row per package, by its name, with its lines, branches and functions.
test("Repo: the coverage summary has a row per package", () => {
  const summary = table({ "@apc/domain": merge([UNIT]) });
  assert.match(summary, /^\| Package \| Lines \| Branches \| Functions \|$/m);
  assert.match(summary, /^\| `@apc\/domain` \| 60\.0% \(3\/5\) \| 50\.0% \(1\/2\) \| 33\.3% \(1\/3\) \|$/m);
});
