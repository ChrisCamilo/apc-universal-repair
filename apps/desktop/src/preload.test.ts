import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

// The sandboxed preload can only load Electron's renderer modules, not serverSettings.ts, deviceKey.ts, pdf.ts or
// texts.ts, so it writes their channels itself; checks every channel they name is in the preload, the failure, retry and language
// ones included.
test("Desktop: the preload uses the same server channels as the main process", () => {
  const read = (file: string) => readFileSync(path.join(import.meta.dirname, file), "utf8");
  const channels = new Set(`${read("server/serverSettings.ts")}${read("system/deviceKey.ts")}${read("window/pdf.ts")}${read("texts.ts")}`.match(/"apc:[a-z-]+"/g));
  const preload = read("preload.cts");
  assert.ok(channels.has('"apc:server-failed"') && channels.has('"apc:server-retry"') && channels.has('"apc:locale"') && channels.has('"apc:save-pdf"'));
  assert.deepEqual([...channels].filter((channel) => !preload.includes(channel)), []);
});

// The window gets the language the page starts in as an argument; checks the preload reads the same one.
test("Desktop: the preload reads the language argument the main process gives the window", () => {
  const read = (file: string) => readFileSync(path.join(import.meta.dirname, file), "utf8");
  const argument = /export const LOCALE_ARG = "([^"]+)";/.exec(read("texts.ts"))![1];
  assert.equal(argument, "--apc-locale=");
  assert.ok(read("preload.cts").includes(`arg.startsWith("${argument}")`));
});
