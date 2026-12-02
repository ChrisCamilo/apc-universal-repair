import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Writes a data migration that puts researched vehicles in the Catalog, for PostgreSQL and SQLite, from a file shaped as
// docs/catalog-research/catalog-vehicles.json (brand > model > generation > version > period > engine; the research's
// "confidence" and "notes" stay out of the database). Every level is matched by name under its parent (brands and models
// by nameKey, generations and versions by name, periods by their two years), so what the Catalog has already is kept: a
// brand, model, generation or version it has gets only what's missing under it, and a period it has keeps its engines.
// A generation it has is widened to the researched years, so the periods added stay inside it. New rows go at the end of
// their parent's order, and the change feed's triggers stamp them as any write.
//
//   node scripts/catalog-migration.mjs --name 20261202000000_catalog_vehicles --ids ca7a5000 [--rename-ordinals]
//     [--models "Chevrolet/Corsa,Fiat/Uno"] [--from docs/catalog-research/catalog-vehicles.json]
//
// --ids is the first block of the new rows' ids, one a migration, so no two migrations make the same id.
// --rename-ordinals renames the generations named "Primeira geração" to "Oitava geração" to G1 to G8, where the model
// has no generation of that name yet. --models takes only those models of the file.

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORDINALS = ["Primeira", "Segunda", "Terceira", "Quarta", "Quinta", "Sexta", "Sétima", "Oitava"];
const DRIVES = ["FRONT", "REAR", "ALL"];

/**
 * Turns a name into its key, as optionKey in @apc/domain/items: trimmed, single spaces, lowercase, no accents.
 * @param {string} text The name.
 * @returns {string} Its key.
 */
export function nameKey(text) {
  return text.trim().replace(/\s+/g, " ").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * Quotes a value for SQL.
 * @param {string} text The value.
 * @returns {string} The literal.
 */
const quote = (text) => `'${text.replaceAll("'", "''")}'`;

/**
 * Checks the file against the Catalog's rules and throws at the first break: years in order, periods inside their
 * generation, no period twice in a version, no version twice in a generation, and engine sheets in range.
 * @param {{ brands: any[] }} data The research.
 */
export function check(data) {
  for (const brand of data.brands) {
    for (const model of brand.models) {
      for (const gen of model.generations) {
        const at = `${brand.name} ${model.name} ${gen.name}`;
        const last = gen.lastYear ?? 9999;
        if (last < gen.firstYear) throw new Error(`${at}: last year before the first`);
        const names = new Set();
        for (const version of gen.versions) {
          if (names.has(version.name)) throw new Error(`${at}: version ${version.name} twice`);
          names.add(version.name);
          const spans = new Set();
          for (const period of version.periods) {
            const where = `${at} ${version.name} ${period.year}-${period.lastYear}`;
            if (period.lastYear < period.year || period.year < gen.firstYear || period.lastYear > last) throw new Error(`${where}: years`);
            if (spans.has(`${period.year}-${period.lastYear}`)) throw new Error(`${where}: period twice`);
            spans.add(`${period.year}-${period.lastYear}`);
            for (const engine of period.engines) {
              const fits = engine.displacementDl >= 1 && engine.displacementDl <= 150 && engine.cylinders >= 1 && engine.cylinders <= 16;
              if (!fits || !DRIVES.includes(engine.drive) || !engine.summary.trim()) throw new Error(`${where}: engine sheet`);
            }
          }
        }
      }
    }
  }
}

/**
 * Writes the migration's SQL for one database.
 * @param {{ brands: any[] }} data The research.
 * @param {{ provider: "postgresql" | "sqlite", ids: string, renameOrdinals: boolean, models?: string[] }} options
 * @returns {string} The migration, with CRLF line ends as the other migrations.
 */
export function migrationSql(data, { provider, ids, renameOrdinals, models }) {
  let count = 0;
  const id = () => `${ids}-0000-4000-8000-${String(++count).padStart(12, "0")}`;
  const least = provider === "postgresql" ? "LEAST" : "MIN";
  const greatest = provider === "postgresql" ? "GREATEST" : "MAX";
  const drive = (value) => (provider === "postgresql" ? `${quote(value)}::"EngineDrive"` : quote(value));
  const lines = [
    "-- Researched vehicles join the Catalog (scripts/catalog-migration.mjs, from docs/catalog-research). Each level is",
    "-- matched by name under its parent, so what the Catalog has is kept and only what's missing is added; a generation",
    "-- it has is widened to the researched years. Running this on a catalog that has them all changes nothing.",
  ];
  if (renameOrdinals) {
    lines.push("", "-- Generations named in words take the G names the Catalog gives (G1, G2…), unless the model has that name.");
    ORDINALS.forEach((word, index) => {
      const to = quote(`G${index + 1}`);
      lines.push(
        `UPDATE "CatalogGeneration" SET "name" = ${to} WHERE "name" = ${quote(`${word} geração`)} AND NOT EXISTS (SELECT 1 FROM "CatalogGeneration" o WHERE o."modelId" = "CatalogGeneration"."modelId" AND o."name" = ${to});`,
      );
    });
  }
  for (const brand of data.brands) {
    const picked = brand.models.filter((model) => !models || models.includes(`${brand.name}/${model.name}`));
    if (!picked.length) continue;
    const bKey = quote(nameKey(brand.name));
    lines.push("", `-- ${brand.name}`);
    lines.push(`INSERT INTO "Brand" ("id", "name", "nameKey") SELECT ${quote(id())}, ${quote(brand.name)}, ${bKey} WHERE NOT EXISTS (SELECT 1 FROM "Brand" WHERE "nameKey" = ${bKey});`);
    lines.push(
      `INSERT INTO "CatalogBrand" ("id", "brandId", "mark", "position") SELECT ${quote(id())}, b."id", ${quote(brand.mark)}, (SELECT COALESCE(MAX("position"), -1) + 1 FROM "CatalogBrand") FROM "Brand" b WHERE b."nameKey" = ${bKey} AND NOT EXISTS (SELECT 1 FROM "CatalogBrand" c WHERE c."brandId" = b."id");`,
    );
    for (const model of picked) {
      const mKey = quote(nameKey(model.name));
      const modelId = `(SELECT cm."id" FROM "CatalogModel" cm JOIN "VehicleModel" vm ON vm."id" = cm."vehicleModelId" JOIN "Brand" b ON b."id" = vm."brandId" WHERE b."nameKey" = ${bKey} AND vm."nameKey" = ${mKey})`;
      lines.push("", `-- ${brand.name} ${model.name}`);
      lines.push(
        `INSERT INTO "VehicleModel" ("id", "name", "nameKey", "brandId") SELECT ${quote(id())}, ${quote(model.name)}, ${mKey}, b."id" FROM "Brand" b WHERE b."nameKey" = ${bKey} AND NOT EXISTS (SELECT 1 FROM "VehicleModel" m WHERE m."brandId" = b."id" AND m."nameKey" = ${mKey});`,
      );
      lines.push(
        `INSERT INTO "CatalogModel" ("id", "vehicleModelId", "position") SELECT ${quote(id())}, m."id", (SELECT COALESCE(MAX(cm."position"), -1) + 1 FROM "CatalogModel" cm JOIN "VehicleModel" vm ON vm."id" = cm."vehicleModelId" WHERE vm."brandId" = m."brandId") FROM "VehicleModel" m JOIN "Brand" b ON b."id" = m."brandId" WHERE b."nameKey" = ${bKey} AND m."nameKey" = ${mKey} AND NOT EXISTS (SELECT 1 FROM "CatalogModel" c WHERE c."vehicleModelId" = m."id");`,
      );
      for (const gen of model.generations) {
        const gName = quote(gen.name);
        const last = gen.lastYear === null ? "CAST(NULL AS INTEGER)" : String(gen.lastYear);
        const genId = `(SELECT g."id" FROM "CatalogGeneration" g WHERE g."modelId" = ${modelId} AND g."name" = ${gName} ORDER BY g."position" LIMIT 1)`;
        lines.push(
          `INSERT INTO "CatalogGeneration" ("id", "modelId", "position", "name", "firstYear", "lastYear") SELECT ${quote(id())}, t."mid", (SELECT COALESCE(MAX("position"), -1) + 1 FROM "CatalogGeneration" WHERE "modelId" = t."mid"), ${gName}, ${gen.firstYear}, ${last} FROM (SELECT ${modelId} AS "mid") t WHERE t."mid" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "CatalogGeneration" g WHERE g."modelId" = t."mid" AND g."name" = ${gName});`,
        );
        const widened = gen.lastYear === null ? "CAST(NULL AS INTEGER)" : `CASE WHEN "lastYear" IS NULL THEN NULL ELSE ${greatest}("lastYear", ${gen.lastYear}) END`;
        lines.push(
          `UPDATE "CatalogGeneration" SET "firstYear" = ${least}("firstYear", ${gen.firstYear}), "lastYear" = ${widened} WHERE "modelId" = ${modelId} AND "name" = ${gName};`,
        );
        for (const version of gen.versions) {
          const vName = quote(version.name);
          const versionId = `(SELECT v."id" FROM "CatalogVersion" v WHERE v."generationId" = ${genId} AND v."name" = ${vName} ORDER BY v."position" LIMIT 1)`;
          lines.push(
            `INSERT INTO "CatalogVersion" ("id", "generationId", "position", "name") SELECT ${quote(id())}, t."gid", (SELECT COALESCE(MAX("position"), -1) + 1 FROM "CatalogVersion" WHERE "generationId" = t."gid"), ${vName} FROM (SELECT ${genId} AS "gid") t WHERE t."gid" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "CatalogVersion" v WHERE v."generationId" = t."gid" AND v."name" = ${vName});`,
          );
          for (const period of version.periods) {
            const periodId = id();
            lines.push(
              `INSERT INTO "CatalogYear" ("id", "versionId", "position", "year", "lastYear") SELECT ${quote(periodId)}, t."vid", (SELECT COALESCE(MAX("position"), -1) + 1 FROM "CatalogYear" WHERE "versionId" = t."vid"), ${period.year}, ${period.lastYear} FROM (SELECT ${versionId} AS "vid") t WHERE t."vid" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "CatalogYear" y WHERE y."versionId" = t."vid" AND y."year" = ${period.year} AND y."lastYear" = ${period.lastYear});`,
            );
            period.engines.forEach((engine, position) => {
              const engineId = quote(id());
              lines.push(
                `INSERT INTO "CatalogEngine" ("id", "yearId", "position", "displacementDl", "cylinders", "drive", "summary") SELECT ${engineId}, y."id", ${position}, ${engine.displacementDl}, ${engine.cylinders}, ${drive(engine.drive)}, ${quote(engine.summary)} FROM "CatalogYear" y WHERE y."id" = ${quote(periodId)} AND NOT EXISTS (SELECT 1 FROM "CatalogEngine" e WHERE e."id" = ${engineId});`,
              );
            });
          }
        }
      }
    }
  }
  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Reads the value after a flag on the command line.
 * @param {string[]} args The arguments.
 * @param {string} flag The flag.
 * @returns {string | undefined} Its value.
 */
const valueOf = (args, flag) => {
  const at = args.indexOf(flag);
  return at === -1 ? undefined : args[at + 1];
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const name = valueOf(args, "--name");
  const ids = valueOf(args, "--ids");
  if (!name || !/^\d{14}_[a-z0-9_]+$/.test(name) || !ids || !/^[0-9a-f]{8}$/.test(ids)) {
    throw new Error("Use --name <14-digit timestamp>_<snake_case> and --ids <8 hex digits>.");
  }
  const from = path.resolve(ROOT, valueOf(args, "--from") ?? "docs/catalog-research/catalog-vehicles.json");
  const models = valueOf(args, "--models")?.split(",").map((each) => each.trim());
  const data = JSON.parse(readFileSync(from, "utf8"));
  check(data);
  const renameOrdinals = args.includes("--rename-ordinals");
  for (const [provider, folder] of [["postgresql", "apps/api/prisma/migrations"], ["sqlite", "apps/api/prisma/sqlite/migrations"]]) {
    const target = path.join(ROOT, folder, name);
    mkdirSync(target, { recursive: true });
    writeFileSync(path.join(target, "migration.sql"), migrationSql(data, { provider, ids, renameOrdinals, models }));
  }
  console.log(`Wrote ${name} for PostgreSQL and SQLite.`);
}
