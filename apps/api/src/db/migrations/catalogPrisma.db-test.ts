import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import Database from "better-sqlite3";
import pg from "pg";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { createPrisma } from "../client.js";
import { migrate, migrationNames, migrationsFolder } from "../tasks/migrate.js";
import type { DatabaseProvider } from "../provider.js";

// The migration that puts the researched Chevrolet Prisma in the Catalog (20261214000000_catalog_prisma, written by
// scripts/catalog-migration.mjs from docs/catalog-research/catalog-vehicles.json), on new SQLite files and, when
// TEST_POSTGRES_URL names a PostgreSQL server whose user can create databases, on a new PostgreSQL database
// (`pnpm --filter @apc/api test:db`). Each database is migrated up to the migration before, with or without a Prisma
// of the user's own in the Chevrolet list, as a CSV import adds it, then migrated on: the list holds one Prisma, the
// user's when there was one, the Catalog has it with the researched tree, and running the migration again changes
// nothing.

/** A folder for this run's SQLite files and the migrations before MIGRATION. */
const FOLDER = mkdtempSync(path.join(tmpdir(), "apc-catalog-prisma-"));
/** The migration under test. */
const MIGRATION = "20261214000000_catalog_prisma";
/** The clients this run opens, closed at the end. */
const opened: PrismaClient[] = [];
/** The Prisma of the user's own, as a CSV import adds it to the Chevrolet list. */
const OWN_PRISMA = { id: "00000000-0000-4000-8000-000000000011", name: "Prisma" };
/** The research the migration was written from. */
const RESEARCH = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "..", "..", "..", "..", "..", "docs", "catalog-research", "catalog-vehicles.json"), "utf8"),
) as Research;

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
 * Reads this migration's SQL, to run it a second time.
 * @param provider The database.
 * @returns The statements.
 */
function readMigration(provider: DatabaseProvider): string {
  return readFileSync(path.join(migrationsFolder(provider), MIGRATION, "migration.sql"), "utf8");
}

/**
 * Reads the migrated Prisma: its entries in the Chevrolet list, and its catalog tree as generations, versions,
 * periods and engines in order.
 * @param client The migrated database.
 * @returns The ids of the list's Prisma entries, and the tree in the research's shape, without its notes.
 */
async function readPrisma(client: PrismaClient) {
  const models = await client.vehicleModel.findMany({ where: { nameKey: "prisma", brand: { nameKey: "chevrolet" } } });
  const catalog = await client.catalogModel.findMany({
    where: { vehicleModel: { nameKey: "prisma", brand: { nameKey: "chevrolet" } } },
    include: {
      generations: {
        orderBy: { position: "asc" },
        include: {
          versions: {
            orderBy: { position: "asc" },
            include: { years: { orderBy: { position: "asc" }, include: { engines: { orderBy: { position: "asc" } } } } },
          },
        },
      },
    },
  });
  assert.equal(catalog.length, 1);
  const tree = catalog[0].generations.map((generation) => ({
    name: generation.name,
    firstYear: generation.firstYear,
    lastYear: generation.lastYear,
    versions: generation.versions.map((version) => ({
      name: version.name,
      periods: version.years.map((year) => ({
        year: year.year,
        lastYear: year.lastYear,
        engines: year.engines.map(({ displacementDl, cylinders, drive, summary }) => ({ displacementDl, cylinders, drive, summary })),
      })),
    })),
  }));
  return { ids: models.map((model) => model.id), vehicleModelId: catalog[0].vehicleModelId, tree };
}

/**
 * Gives the researched Prisma in the shape readPrisma gives the migrated one.
 * @returns Its generations, without their confidence and notes.
 */
function researchedPrisma() {
  const model = RESEARCH.brands.find((brand) => brand.name === "Chevrolet")!.models.find((each) => each.name === "Prisma")!;
  return model.generations.map(({ name, firstYear, lastYear, versions }) => ({ name, firstYear, lastYear, versions }));
}

/**
 * Adds the user's own Prisma to the Chevrolet list, as a CSV import does.
 * @param run Runs one statement with its values, numbered $1, $2… on PostgreSQL and ?, ?… on SQLite.
 * @param mark The placeholder of the value at a 1-based place.
 */
async function writeOwnPrisma(run: (sql: string, values: unknown[]) => Promise<unknown>, mark: (place: number) => string) {
  await run(
    `INSERT INTO "VehicleModel" ("id", "name", "nameKey", "brandId") SELECT ${mark(1)}, ${mark(2)}, 'prisma', "id" FROM "Brand" WHERE "nameKey" = 'chevrolet'`,
    [OWN_PRISMA.id, OWN_PRISMA.name],
  );
}

for (const own of [false, true]) {
  const start = own ? "with the user's Prisma in the list" : "without a Prisma in the list";

  // Migrates a new SQLite file up to the migration before, with or without the user's Prisma, and migrates on,
  // checking the list and the tree; then runs the migration's statements again and checks nothing changed.
  test(`API: on SQLite, the researched Prisma joins the Catalog ${start}`, async () => {
    const file = path.join(FOLDER, `prisma-${own}.db`);
    const url = `file:${file}`;
    await migrateBefore(url, "sqlite");
    if (own) {
      const db = new Database(file);
      await writeOwnPrisma(async (sql, values) => db.prepare(sql).run(...values), () => "?");
      db.close();
    }

    assert.equal((await migrate(url))[0], MIGRATION);
    const client = createPrisma(url);
    opened.push(client);
    const migrated = await readPrisma(client);
    assert.equal(migrated.ids.length, 1);
    assert.equal(migrated.vehicleModelId, migrated.ids[0]);
    if (own) {
      assert.equal(migrated.vehicleModelId, OWN_PRISMA.id);
    }
    assert.deepEqual(migrated.tree, researchedPrisma());
    const again = new Database(file);
    again.exec(readMigration("sqlite"));
    again.close();
    assert.deepEqual(await readPrisma(client), migrated);
  });
}

// The same on a new PostgreSQL database, with the user's Prisma in the list; skipped without TEST_POSTGRES_URL.
test("API: on PostgreSQL, the researched Prisma joins the Catalog with the user's Prisma in the list", { skip: !process.env.TEST_POSTGRES_URL }, async () => {
  const name = `apc_catalog_prisma_${randomBytes(4).toString("hex")}`;
  const server = new pg.Client({ connectionString: process.env.TEST_POSTGRES_URL });
  await server.connect();
  await server.query(`CREATE DATABASE ${name}`);
  const url = new URL(process.env.TEST_POSTGRES_URL!);
  url.pathname = `/${name}`;
  try {
    await migrateBefore(url.toString(), "postgresql");
    const db = new pg.Client({ connectionString: url.toString() });
    await db.connect();
    await writeOwnPrisma((sql, values) => db.query(sql, values), (place) => `$${place}`);

    assert.equal((await migrate(url.toString()))[0], MIGRATION);
    const client = createPrisma(url.toString());
    const migrated = await readPrisma(client);
    assert.deepEqual(migrated.ids, [OWN_PRISMA.id]);
    assert.equal(migrated.vehicleModelId, OWN_PRISMA.id);
    assert.deepEqual(migrated.tree, researchedPrisma());
    await db.query(readMigration("postgresql"));
    await db.end();
    assert.deepEqual(await readPrisma(client), migrated);
    await client.$disconnect();
  } finally {
    await server.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await server.end();
  }
});
