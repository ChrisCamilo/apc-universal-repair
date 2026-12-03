// Reads apps/api/.env (DATABASE_URL, PORT, PHOTOS_DIR) before anything uses it; variables already set win. With
// APC_SQLITE_KEY, as the desktop app sets it, the SQLite file is encrypted first if it is still plain, and the server
// refuses to start when the key doesn't open it (see db/cipher.ts). With APC_MIGRATE_ON_START=1, as the desktop app
// runs the server it ships, the API then applies the pending migrations of its database (see db/tasks/migrate.ts), so it
// migrates itself on every update, after copying a SQLite file to backups/ (see db/tasks/backup.ts); in development
// `db:migrate` does. Then it turns WAL on for SQLite and listens on PORT, or else on DEV_SERVER_PORT when started for
// development (`pnpm dev`, which passes --dev) and on SERVER_PORT otherwise, as the desktop app and `pnpm start` run it,
// on the address APC_HOST names, or on every one (NETWORK_HOST), as development, the emulator and a phone need.
// Once listening, it drops the deletions the change feed no longer keeps (see sync/changes.ts); a failure there only
// warns, so the server also starts with no database, as the web's E2E tests run it, every call answered by a stand-in.
// With HTTPS_CERT and HTTPS_KEY, a certificate and its private key in PEM, as the desktop app sets them while the
// phone's access is on, it answers HTTPS on that port; without them, plain HTTP, as in development.
// A port another program holds exits with PORT_IN_USE_EXIT_CODE, a SQLite key that doesn't open the file with
// WRONG_KEY_EXIT_CODE, any other failure with 1.
import "dotenv/config";
import { DEV_SERVER_PORT, NETWORK_HOST, PORT_IN_USE_EXIT_CODE, SERVER_PORT, WRONG_KEY_EXIT_CODE } from "@apc/domain/server";
import { buildApp } from "./app.js";
import { backupBeforeMigrating } from "./db/tasks/backup.js";
import { ensureEncrypted, WRONG_KEY_ERROR } from "./db/cipher.js";
import { prepareDatabase } from "./db/client.js";
import { migrate } from "./db/tasks/migrate.js";
import { databaseUrl } from "./db/provider.js";
import { pruneTombstones } from "./sync/changes.js";
import { API_VERSION } from "./health/routes/health.js";

const { HTTPS_CERT: cert, HTTPS_KEY: key } = process.env;
const dev = process.argv.includes("--dev");
// The API's docs at /docs only in development: imported here, so the desktop app and `pnpm start` never load them.
const docs = dev ? (await import("./docs/apiDocs.js")).registerApiDocs : undefined;
const app = buildApp({ https: cert && key ? { cert, key } : undefined, docs });
const port = Number(process.env.PORT ?? (dev ? DEV_SERVER_PORT : SERVER_PORT));
const host = process.env.APC_HOST || NETWORK_HOST;

Promise.resolve()
  .then(() => {
    if (ensureEncrypted(databaseUrl()) === "encrypted") {
      app.log.info("Encrypted the SQLite file with its key.");
    }
  })
  .then(async () => {
    if (process.env.APC_MIGRATE_ON_START !== "1") {
      return;
    }
    const backup = await backupBeforeMigrating(databaseUrl(), API_VERSION);
    if ("made" in backup) {
      app.log.info(`Copied the database to ${backup.made} before migrating.`);
    } else if (backup.skipped === "postgresql") {
      app.log.warn("New migrations will run on PostgreSQL, which isn't copied first: keep a pg_dump from before the update.");
    }
    await migrate(databaseUrl(), (name) => app.log.info(`Applied the migration ${name}`));
  })
  .then(prepareDatabase)
  .then(() => app.listen({ port, host }))
  .then(
    () =>
      pruneTombstones().then(
        (dropped) => dropped > 0 && app.log.info(`Dropped ${dropped} deletion(s) older than the change feed keeps.`),
        (error: Error) => app.log.warn(`Couldn't drop the change feed's old deletions: ${error.message}`),
      ),
    (error) => {
      app.log.error(error);
      const { code } = error as NodeJS.ErrnoException;
      process.exit(code === "EADDRINUSE" ? PORT_IN_USE_EXIT_CODE : code === WRONG_KEY_ERROR ? WRONG_KEY_EXIT_CODE : 1);
    },
  );
