import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import Database from "better-sqlite3";
import pg from "pg";
import { optionKey } from "@apc/domain/items";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { createPrisma } from "../client.js";
import { migrate, migrationNames, migrationsFolder } from "../tasks/migrate.js";
import type { DatabaseProvider } from "../provider.js";

// The migration that puts 17 more researched models in the Catalog (20261222000000_catalog_more_vehicles, written by
// scripts/catalog-migration.mjs from docs/catalog-research/catalog-vehicles.json), on new SQLite files and, when
// TEST_POSTGRES_URL names a PostgreSQL server whose user can create databases, on a new PostgreSQL database
// (`pnpm --filter @apc/api test:db`). Each database is migrated up to the migration before, given a generation "G1" of
// the user's own under the Astra, with a version and an item linked to both, then migrated on: the models have the
// researched trees, the Celta's G1 and the Gol's G2 that the Catalog already had get their last years and versions, the
// user's generation is kept with its version and its item's link, widened and with what it lacked, and running the
// migration again changes nothing.

/** The migration under test. */
const MIGRATION = "20261222000000_catalog_more_vehicles";
/** A folder for this run's SQLite files and the migrations before MIGRATION. */
const FOLDER = mkdtempSync(path.join(tmpdir(), "apc-catalog-more-vehicles-"));
/** The clients this run opens, closed at the end. */
const opened: PrismaClient[] = [];
/** The models that had no generation before, by their brand. */
const NEW_MODELS: Record<string, string[]> = {
  Chevrolet: ["Astra", "Cruze", "Onix"],
  Volkswagen: ["Fox", "Polo", "up!"],
  Fiat: ["Argo", "Fiorino", "Mobi", "Siena", "Strada", "Toro"],
  Ford: ["Fiesta"],
  Honda: ["Civic"],
  Toyota: ["Corolla"],
  Renault: ["Kwid"],
  Peugeot: ["207"],
};
/** The user's own generation of the Astra, its version, and the item linked to both. */
const OWN = {
  generation: "00000000-0000-4000-8000-000000000021",
  version: "00000000-0000-4000-8000-000000000022",
  versionName: "Astra do cliente",
  category: "00000000-0000-4000-8000-000000000023",
  item: "00000000-0000-4000-8000-000000000024",
  itemVehicle: "00000000-0000-4000-8000-000000000025",
};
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
 * Adds the user's generation of the Astra (1996 to 1998), its version, and an item linked to both.
 * @param run Runs one statement with its values, numbered $1, $2… on PostgreSQL and ?, ?… on SQLite.
 * @param mark The placeholder of the value at a 1-based place.
 */
async function writeOwn(run: (sql: string, values: unknown[]) => Promise<unknown>, mark: (place: number) => string) {
  await run(
    `INSERT INTO "CatalogGeneration" ("id", "modelId", "position", "name", "firstYear", "lastYear")
     SELECT ${mark(1)}, c."id", 0, 'G1', 1996, 1998 FROM "CatalogModel" c JOIN "VehicleModel" v ON v."id" = c."vehicleModelId" WHERE v."nameKey" = 'astra'`,
    [OWN.generation],
  );
  await run(`INSERT INTO "CatalogVersion" ("id", "generationId", "position", "name") VALUES (${mark(1)}, ${mark(2)}, 0, ${mark(3)})`, [
    OWN.version,
    OWN.generation,
    OWN.versionName,
  ]);
  await run(`INSERT INTO "Category" ("id", "name", "nameKey") VALUES (${mark(1)}, 'Teste', 'teste')`, [OWN.category]);
  await run(
    `INSERT INTO "Item" ("id", "name", "nameKey", "categoryId", "createdAt", "updatedAt") VALUES (${mark(1)}, 'Farol', 'farol', ${mark(2)}, ${mark(3)}, ${mark(4)})`,
    [OWN.item, OWN.category, "2026-12-22T12:00:00.000Z", "2026-12-22T12:00:00.000Z"],
  );
  await run(
    `INSERT INTO "ItemVehicle" ("id", "itemId", "position", "vehicleBrandId", "vehicleModelId", "generationId", "versionId")
     SELECT ${mark(1)}, ${mark(2)}, 0, v."brandId", v."id", ${mark(3)}, ${mark(4)} FROM "VehicleModel" v WHERE v."nameKey" = 'astra'`,
    [OWN.itemVehicle, OWN.item, OWN.generation, OWN.version],
  );
}

/**
 * Reads the Catalog's models with their generations, versions, periods and engines in order, in the research's shape.
 * @param client The database.
 * @returns The generations of each model, by the keys of its brand and its own name.
 */
async function readCatalog(client: PrismaClient) {
  const models = await client.catalogModel.findMany({
    orderBy: { id: "asc" },
    include: {
      vehicleModel: { include: { brand: true } },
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
  return Object.fromEntries(
    models.map((model) => [
      `${model.vehicleModel.brand.nameKey}/${model.vehicleModel.nameKey}`,
      model.generations.map((generation) => ({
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
      })),
    ]),
  );
}

/**
 * Gives a researched model in the shape readCatalog gives the migrated ones.
 * @param brand Its brand's name.
 * @param model Its name.
 * @returns Its generations, without their confidence and notes.
 */
function researched(brand: string, model: string) {
  const found = RESEARCH.brands.find((each) => each.name === brand)!.models.find((each) => each.name === model)!;
  return found.generations.map(({ name, firstYear, lastYear, versions }) => ({ name, firstYear, lastYear, versions }));
}

/**
 * Checks the migrated Catalog: the new models' trees, the user's generation of the Astra with its item's link, and what
 * the Celta and the Gol gained.
 * @param client The migrated database.
 * @returns The whole Catalog, to compare it after a second run.
 */
async function checkMigrated(client: PrismaClient) {
  const catalog = await readCatalog(client);
  for (const [brand, models] of Object.entries(NEW_MODELS)) {
    for (const model of models) {
      const expected = researched(brand, model);
      if (model === "Astra") {
        // The user's G1 goes to the end of its own years, and its version stays before the researched ones.
        expected[0] = { ...expected[0], lastYear: 1998, versions: [{ name: OWN.versionName, periods: [] }, ...expected[0].versions] };
      }
      assert.deepEqual(catalog[`${optionKey(brand)}/${optionKey(model)}`], expected, `${brand} ${model}`);
    }
  }
  const linked = await client.itemVehicle.findUniqueOrThrow({ where: { id: OWN.itemVehicle }, include: { generation: true } });
  assert.deepEqual([linked.generationId, linked.versionId], [OWN.generation, OWN.version]);
  assert.equal(linked.generation?.name, "G1");

  assert.deepEqual(catalog["chevrolet/celta"], researched("Chevrolet", "Celta"));
  const g2 = catalog["volkswagen/gol"].find((generation) => generation.name === "G2")!;
  assert.deepEqual(g2, researched("Volkswagen", "Gol").find((generation) => generation.name === "G2"));
  assert.deepEqual([g2.firstYear, g2.lastYear], [1995, 2005]);
  return catalog;
}

// Migrates a new SQLite file up to the migration before, adds the user's generation and item, and migrates on, checking
// the Catalog; then runs the migration's statements again and checks nothing changed.
test("API: on SQLite, the 17 more researched models join the Catalog, keeping the user's generation and its item", async () => {
  const file = path.join(FOLDER, "old.db");
  const url = `file:${file}`;
  await migrateBefore(url, "sqlite");
  const db = new Database(file);
  await writeOwn(async (sql, values) => db.prepare(sql).run(...values), () => "?");
  db.close();

  assert.equal((await migrate(url))[0], MIGRATION);
  const client = createPrisma(url);
  opened.push(client);
  const migrated = await checkMigrated(client);
  const again = new Database(file);
  again.exec(readMigration("sqlite"));
  again.close();
  assert.deepEqual(await checkMigrated(client), migrated);
});

// The same on a new PostgreSQL database; skipped without TEST_POSTGRES_URL.
test("API: on PostgreSQL, the 17 more researched models join the Catalog, keeping the user's generation and its item", { skip: !process.env.TEST_POSTGRES_URL }, async () => {
  const name = `apc_catalog_more_${randomBytes(4).toString("hex")}`;
  const server = new pg.Client({ connectionString: process.env.TEST_POSTGRES_URL });
  await server.connect();
  await server.query(`CREATE DATABASE ${name}`);
  const url = new URL(process.env.TEST_POSTGRES_URL!);
  url.pathname = `/${name}`;
  try {
    await migrateBefore(url.toString(), "postgresql");
    const db = new pg.Client({ connectionString: url.toString() });
    await db.connect();
    await writeOwn((sql, values) => db.query(sql, values), (place) => `$${place}`);

    assert.equal((await migrate(url.toString()))[0], MIGRATION);
    const client = createPrisma(url.toString());
    const migrated = await checkMigrated(client);
    await db.query(readMigration("postgresql"));
    await db.end();
    assert.deepEqual(await checkMigrated(client), migrated);
    await client.$disconnect();
  } finally {
    await server.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await server.end();
  }
});
