import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import Database from "better-sqlite3";
import pg from "pg";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { createPrisma } from "../client.js";
import { migrate, migrationNames, migrationsFolder } from "../tasks/migrate.js";
import type { DatabaseProvider } from "../provider.js";

// The migration that gives a brand of an item its fields to check (20261216000000_item_brand_checks), on new SQLite
// files and, when TEST_POSTGRES_URL names a PostgreSQL server whose user can create databases, on a new PostgreSQL
// database (`pnpm --filter @apc/api test:db`). Each database is migrated up to the migration before, given an item with a
// brand, its photo and its vehicle, and migrated on: the item stays whole, its brand with nothing to check, and a mark set
// on it moves it on in the change feed, as any change of a brand does.

/** The migration under test. */
const MIGRATION = "20261216000000_item_brand_checks";
/** A folder for this run's SQLite files and the migrations before MIGRATION. */
const FOLDER = mkdtempSync(path.join(tmpdir(), "apc-item-brand-checks-"));
/** The clients this run opens, closed at the end. */
const opened: PrismaClient[] = [];
/** The rows of the item, all with the same id, each kind in its own table. */
const ID = "00000000-0000-4000-8000-0000000000c1";
/** The statements that add the item, its lists, its vehicle, its brand and the brand's photo, as a server from before has them. */
const OLD_ROWS = [
  `INSERT INTO "Category" ("id", "name", "nameKey") VALUES ('${ID}', 'Freios', 'freios')`,
  `INSERT INTO "PartBrand" ("id", "name", "nameKey") VALUES ('${ID}', 'Cobreq', 'cobreq')`,
  `INSERT INTO "Brand" ("id", "name", "nameKey") VALUES ('${ID}', 'Marca de teste', 'marca de teste')`,
  `INSERT INTO "Item" ("id", "name", "nameKey", "categoryId", "quantity", "updatedAt") VALUES ('${ID}', 'Pastilha', 'pastilha', '${ID}', 4, CURRENT_TIMESTAMP)`,
  `INSERT INTO "ItemVehicle" ("id", "itemId", "position", "vehicleBrandId") VALUES ('${ID}', '${ID}', 0, '${ID}')`,
  `INSERT INTO "ItemBrand" ("id", "itemId", "partBrandId", "code", "codeKey", "quantity", "unitPriceCents", "updatedAt") VALUES ('${ID}', '${ID}', '${ID}', 'BP-1', 'BP1', 4, 8990, CURRENT_TIMESTAMP)`,
  `INSERT INTO "ItemPhoto" ("id", "brandId", "position", "file", "thumbFile") VALUES ('${ID}', '${ID}', 0, 'a.webp', 'a-thumb.webp')`,
];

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
 * Checks the migrated item is whole, with nothing to check, and that marking a field moves its brand on in the feed.
 * @param client The migrated database.
 */
async function checkMigrated(client: PrismaClient) {
  const item = await client.item.findUniqueOrThrow({ where: { id: ID }, include: { vehicles: true, brands: { include: { photos: true } } } });
  const [brand] = item.brands;
  assert.deepEqual([item.vehicles.length, item.brands.length, brand.photos.length], [1, 1, 1]);
  assert.deepEqual([brand.code, brand.quantity, brand.unitPriceCents, brand.checkFields], ["BP-1", 4, 8990, ""]);
  const marked = await client.itemBrand.update({ where: { id: ID }, data: { checkFields: "code" } });
  const { syncVersion } = await client.itemBrand.findUniqueOrThrow({ where: { id: ID } });
  assert.equal(marked.checkFields, "code");
  assert.ok(syncVersion > brand.syncVersion);
}

// Migrates a new SQLite file up to the migration before, adds an item, and migrates on.
test("API: on SQLite, the items from before have nothing to check", async () => {
  const file = path.join(FOLDER, "old.db");
  const url = `file:${file}`;
  await migrateBefore(url, "sqlite");
  const db = new Database(file);
  for (const sql of OLD_ROWS) {
    db.exec(sql);
  }
  db.close();

  assert.equal((await migrate(url))[0], MIGRATION);
  const client = createPrisma(url);
  opened.push(client);
  await checkMigrated(client);
});

// The same on a new PostgreSQL database; skipped without TEST_POSTGRES_URL.
test("API: on PostgreSQL, the items from before have nothing to check", { skip: !process.env.TEST_POSTGRES_URL }, async () => {
  const name = `apc_item_brand_checks_${randomBytes(4).toString("hex")}`;
  const server = new pg.Client({ connectionString: process.env.TEST_POSTGRES_URL });
  await server.connect();
  await server.query(`CREATE DATABASE ${name}`);
  const url = new URL(process.env.TEST_POSTGRES_URL!);
  url.pathname = `/${name}`;
  try {
    await migrateBefore(url.toString(), "postgresql");
    const db = new pg.Client({ connectionString: url.toString() });
    await db.connect();
    for (const sql of OLD_ROWS) {
      await db.query(sql);
    }
    await db.end();

    assert.equal((await migrate(url.toString()))[0], MIGRATION);
    const client = createPrisma(url.toString());
    await checkMigrated(client);
    await client.$disconnect();
  } finally {
    await server.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await server.end();
  }
});
