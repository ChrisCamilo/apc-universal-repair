import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { request } from 'node:https';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { TLSSocket } from 'node:tls';
import { generate } from 'selfsigned';

// The server the app pairs with in the end-to-end tests, one for each test file (useTestServer): the API itself
// (apps/api), on a free port of this computer's loopback, which the emulator reaches at 10.0.2.2, answering HTTPS with
// a certificate made for the run, as the desktop app's does (apps/desktop/src/server/certificate.ts). Its SQLite file
// and photos live in a folder of their own in the system's temporary folder, migrated and seeded with the test users and
// sample items (prisma/seed.ts), so the tests never touch a database of this computer's, and each file starts from the
// same data. The emulator's requests reach it from 127.0.0.1, which it takes for
// the server's own computer: the app's device is authorized at once, with no wait for "Aguardando autorização". A test
// can turn it off as the computer goes off (pauseServer) and on again as it was (resumeServer), to see the phone work
// away from it.

/** The API's folder. */
const API_DIR = path.resolve(__dirname, '../../../api');
/** How long the API has to answer /health once started, in ms. */
const START_TIMEOUT_MS = 60_000;

/** The API started for the tests: its port and its certificate's fingerprint, as the pairing carries it. */
export type TestServer = { port: number; fingerprint: string };
/** The API's process, its environment and its folder, to stop it, start it again and remove its folder after the tests. */
export type RunningServer = TestServer & { process: ChildProcess; env: NodeJS.ProcessEnv; dir: string };

/**
 * Finds a port no program holds on the loopback.
 * @returns The port.
 */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });
}

/**
 * Runs one of the API's scripts with tsx, as `pnpm --filter @apc/api` would.
 * @param script The script, from apps/api, e.g. "prisma/seed.ts".
 * @param args Its arguments.
 * @param env The environment.
 */
function runApiScript(script: string, args: string[], env: NodeJS.ProcessEnv): void {
  const run = spawnSync(process.execPath, ['--import', 'tsx', script, ...args], { cwd: API_DIR, env, encoding: 'utf8' });
  if (run.status !== 0) {
    throw new Error(`${script} ${args.join(' ')} failed:\n${run.stdout}\n${run.stderr}`);
  }
}

/**
 * Calls the API started for the tests, from this computer.
 * @param server The API.
 * @param method The HTTP method.
 * @param route The route, e.g. "/health".
 * @param body The JSON body, if any.
 * @param token A session's token, for a route behind one.
 * @returns The JSON answer, or undefined for an empty one.
 */
export function callServer<T>(server: TestServer, method: string, route: string, body?: unknown, token?: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = body === undefined ? {} : { 'content-type': 'application/json' };
    if (token) {
      headers.authorization = `Bearer ${token}`;
    }
    // The certificate names no address, as the desktop app's: the tests trust this one by its fingerprint. Each call
    // opens its own connection (no agent), since a reused or resumed one doesn't show the certificate again.
    const call = request(
      { host: '127.0.0.1', port: server.port, path: route, method, headers, rejectUnauthorized: false, agent: false },
      (response) => {
        // Read while the connection is open: once the answer ends, the socket may be closed.
        const peer = (response.socket as TLSSocket).getPeerX509Certificate();
        let data = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => (data += chunk));
        response.on('end', () => {
          if (!peer || fingerprintOf(peer) !== server.fingerprint) {
            reject(new Error(`${route} answered with another certificate`));
          } else if ((response.statusCode ?? 500) >= 300) {
            reject(new Error(`${method} ${route}: ${response.statusCode} ${data}`));
          } else {
            resolve(data ? (JSON.parse(data) as T) : (undefined as T));
          }
        });
      },
    );
    call.on('error', reject);
    call.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

/**
 * Gives a certificate's fingerprint, as the pairing carries it.
 * @param certificate The certificate.
 * @returns The SHA-256 of its DER, in base64url without padding.
 */
function fingerprintOf(certificate: X509Certificate): string {
  return createHash('sha256').update(certificate.raw).digest('base64url');
}

/**
 * Starts the API for the tests, with a new database and certificate, once it answers /health.
 * @returns The API.
 */
export async function startServer(): Promise<RunningServer> {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'apc-e2e-'));
  const made = await generate([{ name: 'commonName', value: 'APC Universal Repair E2E' }], {
    keyType: 'ec',
    curve: 'P-256',
    algorithm: 'sha256',
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, critical: true },
      { name: 'extKeyUsage', serverAuth: true },
    ],
  });
  const port = await freePort();
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: `file:${path.join(dir, 'apc.db').replace(/\\/g, '/')}`,
    PHOTOS_DIR: path.join(dir, 'photos'),
    PORT: String(port),
    APC_HOST: '127.0.0.1',
    HTTPS_CERT: made.cert,
    HTTPS_KEY: made.private,
  };
  runApiScript('scripts/db.ts', ['migrate'], env);
  runApiScript('prisma/seed.ts', [], env);
  const server = { port, fingerprint: fingerprintOf(new X509Certificate(made.cert)), env, dir };
  try {
    return { ...server, process: await launch(server) };
  } catch (error) {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    throw error;
  }
}

/**
 * Starts the API's process, and waits until it answers /health.
 * @param server The API: its port, its certificate's fingerprint and its environment.
 * @returns The process.
 */
async function launch(server: TestServer & { env: NodeJS.ProcessEnv }): Promise<ChildProcess> {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], { cwd: API_DIR, env: server.env, stdio: 'ignore' });
  const endsAt = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    try {
      await callServer(server, 'GET', '/health');
      return child;
    } catch (error) {
      if (Date.now() > endsAt || child.exitCode !== null) {
        await exit(child);
        throw new Error(`The API didn't start: ${(error as Error).message}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}

/**
 * Stops the API's process, unless it has already exited.
 * @param child The process.
 */
async function exit(child: ChildProcess): Promise<void> {
  if (child.exitCode === null && child.signalCode === null) {
    const exited = new Promise((resolve) => child.once('exit', resolve));
    child.kill();
    await exited;
  }
}

/**
 * Turns the API off, as the computer goes off, keeping its database and certificate for resumeServer.
 * @param server The API.
 */
export async function pauseServer(server: RunningServer): Promise<void> {
  await exit(server.process);
}

/**
 * Turns the API on again after pauseServer, on the same port, with the same database and certificate, once it answers
 * /health.
 * @param server The API.
 */
export async function resumeServer(server: RunningServer): Promise<void> {
  server.process = await launch(server);
}

/**
 * Stops the API and, once it has exited and let go of its SQLite file, removes its folder.
 * @param server The API.
 */
export async function stopServer(server: RunningServer): Promise<void> {
  await exit(server.process);
  rmSync(server.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

/**
 * Starts the API before the file's tests and stops it after them, so each file starts from the seeded data.
 * @returns Gives the API, once started.
 */
export function useTestServer(): () => RunningServer {
  let server: RunningServer | undefined;
  beforeAll(async () => {
    server = await startServer();
  });
  afterAll(async () => {
    if (server) {
      await stopServer(server);
    }
  });
  return () => {
    if (!server) {
      throw new Error("The test server hasn't started.");
    }
    return server;
  };
}
