---
name: apc-catalog
description: Add researched cars, generations, versions and engines to APC Universal Repair's Catalog - research them, record them with their confidence in docs/catalog-research, show the user the tree to review, then generate the data migration and its test. Use when the user asks to add a car, a model, a generation or engines to the APC Catalog.
---

# Adding cars to the APC Catalog

Source of truth: `docs/catalog-research/README.md`, "Como adicionar carros" and "Convenções" (model years, generation names G1, G2…, models as in `STARTING_VEHICLE_BRANDS` of `packages/domain/src/inventory/vehicleLists.ts`, flex power as "gasolina / etanol"). Start from the task (the apc-task skill), epic EP-04 (`dashboard`, whose phase 2 is the Catalog tab).

## 1. Research

For each car, read its Wikipedia page in Portuguese and in English, noting only what they say and where they disagree, then check what is weak or contradictory in the motoring press and spec sheets. Where no source ties an engine to a version, join the versions in one name ("Life / Spirit") instead of inventing the link.

## 2. Record it

- `docs/catalog-research/catalog-vehicles.json`: the car under its brand, brand > model > generation > version > period > engine, with each generation's `confidence` and `notes`.
- `docs/catalog-research/README.md`: the totals in "Números", the car's row in "Confiança por geração", its conflicts and what was chosen, and its sources. Never leave out the confidence entry.

## 3. Show the tree and wait

Open `docs/catalog-research/tree.html`, which reads the JSON beside it, and show it to the user, as an artifact with the JSON beside it when they are not at this machine. The user reviews the tree before any migration: fix what they point out in the JSON and the report, and show it again.

## 4. Generate the migration

Only after the user's yes, for only the new cars, with a new name and a new id block (each migration has its own; look at the last one used in `apps/api/prisma/migrations/`; the script writes the PostgreSQL one there and the SQLite one in `apps/api/prisma/sqlite/migrations/`):

```powershell
node scripts/catalog-migration.mjs --name <yyyymmddhhmmss>_catalog_<car> --ids <next block> --models "<Brand>/<Model>"
```

The script checks the Catalog's rules and stops at the first error; fix the JSON, never the generated SQL. Add the migration's test beside `apps/api/src/db/migrations/catalogVehicles.db-test.ts` and run `pnpm --filter @apc/api test:db` on a scratch SQLite file and a throwaway PostgreSQL, never the installed app's data or a server this session didn't start.

## 5. Commit and open the PR

`docs:` for the research (JSON and report), `feat:` for the migration, `test:` for its test, in that order; the apc-pr skill for the PR. The release notes list the new cars under the Catalog.
