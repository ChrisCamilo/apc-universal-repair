import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { readHealth, waitForApi, watchServer } from "./server.ts";

/** The address the tests ask, as the app's settings give it. */
const API = "https://127.0.0.1:3333";

/**
 * Makes a fetcher that answers each call with the next answer, and keeps the addresses asked.
 * @param answers What each call gives: a response, or an error it throws.
 * @returns The fetcher and the addresses it was asked.
 */
function fetcherOf(...answers: (Response | Error)[]) {
  const asked: string[] = [];
  const fetcher = async (url: string) => {
    asked.push(url);
    const answer = answers[Math.min(asked.length, answers.length) - 1];
    if (answer instanceof Error) {
      throw answer;
    }
    return answer;
  };
  return { fetcher, asked };
}

/**
 * Lets a wait for the API run under mocked timers, a second at a time, until it ends.
 * @param t The test, whose timers are mocked.
 * @param waiting The wait.
 * @returns What the wait gave, and how many seconds it took.
 */
async function runWait(t: TestContext, waiting: Promise<boolean>): Promise<{ answered: boolean; seconds: number }> {
  let ended: boolean | undefined;
  void waiting.then((answered) => (ended = answered));
  let seconds = 0;
  for (; ended === undefined && seconds < 200; seconds++) {
    // The ask is a chain of promises: let it settle before the next second.
    await new Promise((resolve) => setImmediate(resolve));
    if (ended === undefined) {
      t.mock.timers.tick(1_000);
    }
  }
  return { answered: await waiting, seconds };
}

/**
 * Waits for the timers queued now to run.
 * @param ms How long, in ms.
 * @returns Once they ran.
 */
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Watches a server that answers, misses once, answers again and then misses twice, and checks it is called gone only
// after two misses in a row, once, and isn't asked again after.
test("Desktop: a server the app didn't start is gone after two missed answers in a row", async () => {
  const answers = [true, false, true, false, false, true];
  let asked = 0;
  let gone = 0;
  watchServer(async () => answers[asked++] ?? true, () => gone++, 2);
  // On a busy machine the timers run late: wait for the watch to end, then a while more for an ask it shouldn't make.
  for (let tries = 0; gone === 0 && tries < 200; tries++) {
    await wait(5);
  }
  await wait(30);
  assert.deepEqual([asked, gone], [5, 1]);
});

// Watches a server and stops watching, and checks it isn't asked again.
test("Desktop: a server's watch stops when asked", async () => {
  let asked = 0;
  const stop = watchServer(async () => (asked++, false), () => {}, 2);
  stop();
  await wait(20);
  assert.equal(asked, 0);
});

// Asks /health of a server that answers with its version, one before 0.2.0 that answers without it, one whose body
// isn't JSON and one whose version isn't text: each is up, with the version only when it is one.
test("Desktop: a server's health gives its version when it sends one", async () => {
  const version = fetcherOf(Response.json({ status: "ok", version: "1.4.0" }));
  assert.deepEqual(await readHealth(API, version.fetcher), { version: "1.4.0" });
  assert.deepEqual(version.asked, [`${API}/health`]);
  assert.deepEqual(await readHealth(API, fetcherOf(Response.json({ status: "ok" })).fetcher), {});
  assert.deepEqual(await readHealth(API, fetcherOf(new Response("ok")).fetcher), {});
  assert.deepEqual(await readHealth(API, fetcherOf(Response.json({ version: 2 })).fetcher), {});
});

// A server that answers with an error, or one that can't be reached, isn't up: the app then starts its own.
test("Desktop: a server that answers with an error or can't be reached has no health", async () => {
  assert.equal(await readHealth(API, fetcherOf(new Response(null, { status: 503 })).fetcher), null);
  assert.equal(await readHealth(API, fetcherOf(new TypeError("fetch failed")).fetcher), null);
});

// A starting server that can't be reached twice and then answers: the wait ends at its third ask, two seconds in.
test("Desktop: the wait for a starting server ends once it answers", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const { fetcher, asked } = fetcherOf(new TypeError("fetch failed"), new Response(null, { status: 503 }), Response.json({}));
  const { answered, seconds } = await runWait(t, waitForApi(API, undefined, fetcher));
  assert.equal(answered, true);
  assert.equal(asked.length, 3);
  assert.equal(seconds, 3);
});

// A server that never answers: the app waits 90 seconds, asking once a second, and then gives up, opening anyway.
test("Desktop: the wait for a server that never answers gives up after 90 seconds", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const { fetcher, asked } = fetcherOf(new TypeError("fetch failed"));
  const { answered, seconds } = await runWait(t, waitForApi(API, undefined, fetcher));
  assert.equal(answered, false);
  assert.equal(asked.length, 90);
  assert.equal(seconds, 91);
});

// The server gives up starting while the app waits: the wait ends at once, with no more asks; a wait whose signal
// already ended doesn't ask at all.
test("Desktop: the wait for a starting server ends when its signal aborts", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const gaveUp = new AbortController();
  const { fetcher, asked } = fetcherOf(new TypeError("fetch failed"));
  const waiting = waitForApi(API, gaveUp.signal, async (url) => {
    gaveUp.abort();
    return fetcher(url);
  });
  const { answered } = await runWait(t, waiting);
  assert.equal(answered, false);
  assert.equal(asked.length, 1);

  const never = fetcherOf(Response.json({}));
  assert.equal(await waitForApi(API, AbortSignal.abort(), never.fetcher), false);
  assert.deepEqual(never.asked, []);
});
