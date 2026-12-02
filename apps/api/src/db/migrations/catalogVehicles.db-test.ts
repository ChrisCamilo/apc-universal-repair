import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import Database from "better-sqlite3";
import pg from "pg";
import { catalogIdParamsSchema } from "@apc/domain/catalog";
import { optionKey } from "@apc/domain/items";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { createPrisma } from "../client.js";
import { migrate, migrationNames, migrationsFolder } from "../tasks/migrate.js";
import type { DatabaseProvider } from "../provider.js";

// The migration that puts the researched vehicles in the Catalog (20261202000000_catalog_vehicles, written by
// scripts/catalog-migration.mjs from docs/catalog-research/catalog-vehicles.json), on new SQLite files and, when
// TEST_POSTGRES_URL names a PostgreSQL server whose user can create databases, on a new PostgreSQL database
// (`pnpm --filter @apc/api test:db`). Each database is migrated up to the migration before, given a version of the
// user's own under the Opala's third generation and a period of the user's own under the Gol GTS, with the same years
// as a researched one, then migrated on: the generations named in words become G1, G2…, every researched generation,
// version, period and engine is there, the user's version and period are kept, the period with the researched years
// keeps only the user's engine, the Gol's first generation is widened to the researched years, and running the
// migration again changes nothing.

/** The migration under test. */
const MIGRATION = "20261202000000_catalog_vehicles";
/** A folder for this run's SQLite files and the migrations before MIGRATION. */
const FOLDER = mkdtempSync(path.join(tmpdir(), "apc-catalog-vehicles-"));
/** The research the migration was written from. */
const RESEARCH = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "..", "..", "..", "..", "..", "docs", "catalog-research", "catalog-vehicles.json"), "utf8"),
) as Research;
/** The clients this run opens, closed at the end. */
const opened: PrismaClient[] = [];
/** The user's own version, under the Opala's third generation. */
const OWN_VERSION = { id: "00000000-0000-4000-8000-000000000001", name: "Opala do cliente" };
/** The user's own period of the Gol GTS, with the years of a researched one, and its engine. */
const OWN_PERIOD = { id: "00000000-0000-4000-8000-000000000002", engineId: "00000000-0000-4000-8000-000000000003", summary: "Motor do cliente" };

type Research = {
  brands: {
    name: string;
    models: {
      name: string;
      generations: {
        name: string;
        firstYear: number;
        lastYear: number | null;
        versions: { name: string; periods: { year: number; lastYear: number; engines: { summary: string }[] }[] }[];
      }[];
    }[];
  }[];
};

after(async () => {
  delete process.env.APC_MIGRATIONS_DIR;
  await Promise.all(opened.map((client) => client.$disconnect()));
  rmSync(FOLDER, { recursive: true, force: true });
});

/**
 * Migrates a database up to the migration before MIGRATION, from a copy of the migrations without it and the ones
 * after it.
 * @param url The database's DATABASE_URL.
 * @param provider Its database.
 */
async function migrateBefore(url: string, provider: DatabaseProvider) {
  const folder = path.join(FOLDER, `migrations-${randomBytes(3).toString("hex")}`);
  for (const name of migrationNames(provider).filter((each) => each < MIGRATION)) {
    cpSync(path.join(migrationsFolder(provider), name), path.join(folder, provider, name), { recursive: true });
  }
  process.env.APC_MIGRATIONS_DIR = folder;
  try {
    await migrate(url);
  } finally {
    delete process.env.APC_MIGRATIONS_DIR;
  }
}

/**
 * Adds the user's version and period, as a server from before held them.
 * @param run Runs one statement with its values, numbered $1, $2… on PostgreSQL and ?, ?… on SQLite.
 * @param mark The placeholder of the value at a 1-based place.
 */
async function writeOld(run: (sql: string, values: unknown[]) => Promise<unknown>, mark: (place: number) => string) {
  const generation = (model: string, name: string) =>
    `(SELECT g."id" FROM "CatalogGeneration" g JOIN "CatalogModel" m ON m."id" = g."modelId" JOIN "VehicleModel" v ON v."id" = m."vehicleModelId" WHERE v."nameKey" = '${model}' AND g."name" = '${name}')`;
  await run(`INSERT INTO "CatalogVersion" ("id", "generationId", "position", "name") VALUES (${mark(1)}, ${generation("opala", "Terceira geração")}, 9, ${mark(2)})`, [
    OWN_VERSION.id,
    OWN_VERSION.name,
  ]);
  await run(
    `INSERT INTO "CatalogYear" ("id", "versionId", "position", "year", "lastYear") VALUES (${mark(1)}, (SELECT "id" FROM "CatalogVersion" WHERE "generationId" = ${generation("gol", "Primeira geração")} AND "name" = 'GTS'), 9, 1987, 1994)`,
    [OWN_PERIOD.id],
  );
  await run(
    `INSERT INTO "CatalogEngine" ("id", "yearId", "position", "displacementDl", "cylinders", "drive", "summary") VALUES (${mark(1)}, ${mark(2)}, 0, 18, 4, 'FRONT', ${mark(3)})`,
    [OWN_PERIOD.engineId, OWN_PERIOD.id, OWN_PERIOD.summary],
  );
}

/**
 * Checks something was found.
 * @param value What a search answered.
 * @param what What was searched for, to name it when it's missing.
 * @returns The value found.
 */
function found<T>(value: T | undefined, what: string): T {
  assert.ok(value, what);
  return value;
}

/**
 * Reads the migrated catalog and checks the renamed generations, the researched tree, the user's rows, the widened
 * generation, that every period stays inside its generation, and that every id is a UUID.
 * @param client The migrated database.
 */
async function checkMigrated(client: PrismaClient) {
  const models = await client.catalogModel.findMany({
    include: {
      vehicleModel: { include: { brand: true } },
      generations: { orderBy: { position: "asc" }, include: { versions: { include: { years: { include: { engines: { orderBy: { position: "asc" } } } } } } } },
    },
  });
  const generations = models.flatMap((model) => model.generations);
  assert.deepEqual(generations.filter((generation) => generation.name.endsWith(" geração")).map((generation) => generation.name), []);
  for (const brand of RESEARCH.brands) {
    for (const researched of brand.models) {
      const model = found(
        models.find((each) => each.vehicleModel.brand.nameKey === optionKey(brand.name) && each.vehicleModel.nameKey === optionKey(researched.name)),
        `${brand.name} ${researched.name}`,
      );
      for (const gen of researched.generations) {
        const generation = found(
          model.generations.find((each) => each.name === gen.name),
          `${researched.name} ${gen.name}`,
        );
        assert.ok(generation.firstYear <= gen.firstYear, `${researched.name} ${gen.name} first year`);
        for (const version of gen.versions) {
          const saved = found(
            generation.versions.find((each) => each.name === version.name),
            `${researched.name} ${gen.name} ${version.name}`,
          );
          for (const period of version.periods) {
            const year = found(
              saved.years.find((each) => each.year === period.year && each.lastYear === period.lastYear),
              `${researched.name} ${gen.name} ${version.name} ${period.year}-${period.lastYear}`,
            );
            const expected = year.id === OWN_PERIOD.id ? [OWN_PERIOD.summary] : period.engines.map((engine) => engine.summary);
            assert.deepEqual(year.engines.map((engine) => engine.summary), expected);
          }
        }
      }
    }
  }
  const opala = models.find((model) => model.vehicleModel.nameKey === "opala")!;
  assert.deepEqual(opala.generations.map((generation) => [generation.name, generation.firstYear, generation.lastYear]), [
    ["G1", 1968, 1974],
    ["G2", 1975, 1979],
    ["G3", 1980, 1992],
  ]);
  assert.ok(opala.generations[2].versions.some((version) => version.id === OWN_VERSION.id));
  const gol = models.find((model) => model.vehicleModel.nameKey === "gol")!;
  assert.deepEqual([gol.generations[0].name, gol.generations[0].firstYear, gol.generations[0].lastYear], ["G1", 1980, 1996]);
  for (const generation of generations) {
    for (const year of generation.versions.flatMap((version) => version.years)) {
      assert.ok(year.year >= generation.firstYear && year.lastYear <= (generation.lastYear ?? 9999), `${generation.name} ${year.year}-${year.lastYear}`);
    }
  }
  const versions = generations.flatMap((generation) => generation.versions);
  const years = versions.flatMap((version) => version.years);
  for (const row of [...models, ...generations, ...versions, ...years, ...years.flatMap((year) => year.engines)]) {
    catalogIdParamsSchema.parse({ id: row.id });
  }
}

/**
 * Counts the catalog's rows on every level.
 * @param client The migrated database.
 * @returns The counts, brands to engines.
 */
async function countCatalog(client: PrismaClient) {
  return Promise.all([
    client.catalogBrand.count(),
    client.catalogModel.count(),
    client.catalogGeneration.count(),
    client.catalogVersion.count(),
    client.catalogYear.count(),
    client.catalogEngine.count(),
  ]);
}

/**
 * Reads this migration's SQL, to run it a second time.
 * @param provider The database.
 * @returns The statements.
 */
function readMigration(provider: DatabaseProvider): string {
  return readFileSync(path.join(migrationsFolder(provider), MIGRATION, "migration.sql"), "utf8");
}

// Migrates a new SQLite file up to the migration before, adds the user's version and period, and migrates on, checking
// the catalog; then runs the migration's statements again and checks nothing changed.
test("API: on SQLite, the researched vehicles join the Catalog, keeping the user's rows", async () => {
  const file = path.join(FOLDER, "old.db");
  const url = `file:${file}`;
  await migrateBefore(url, "sqlite");
  const db = new Database(file);
  await writeOld(async (sql, values) => db.prepare(sql).run(...values), () => "?");
  db.close();

  assert.equal((await migrate(url))[0], MIGRATION);
  const client = createPrisma(url);
  opened.push(client);
  await checkMigrated(client);
  const counts = await countCatalog(client);
  const again = new Database(file);
  again.exec(readMigration("sqlite"));
  again.close();
  assert.deepEqual(await countCatalog(client), counts);
  await checkMigrated(client);
});

// The same on a new PostgreSQL database; skipped without TEST_POSTGRES_URL.
test("API: on PostgreSQL, the researched vehicles join the Catalog, keeping the user's rows", { skip: !process.env.TEST_POSTGRES_URL }, async () => {
  const name = `apc_catalog_vehicles_${randomBytes(4).toString("hex")}`;
  const server = new pg.Client({ connectionString: process.env.TEST_POSTGRES_URL });
  await server.connect();
  await server.query(`CREATE DATABASE ${name}`);
  const url = new URL(process.env.TEST_POSTGRES_URL!);
  url.pathname = `/${name}`;
  try {
    await migrateBefore(url.toString(), "postgresql");
    const db = new pg.Client({ connectionString: url.toString() });
    await db.connect();
    await writeOld((sql, values) => db.query(sql, values), (place) => `$${place}`);

    assert.equal((await migrate(url.toString()))[0], MIGRATION);
    const client = createPrisma(url.toString());
    await checkMigrated(client);
    const counts = await countCatalog(client);
    await db.query(readMigration("postgresql"));
    await db.end();
    assert.deepEqual(await countCatalog(client), counts);
    await checkMigrated(client);
    await client.$disconnect();
  } finally {
    await server.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await server.end();
  }
});
