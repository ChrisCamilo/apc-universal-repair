import { optionKey } from "../inventory/items.ts";
import { listName } from "../inventory/lists.ts";
import type { Refusal } from "../platform/api/refusals.ts";
import {
  brandMark,
  CATALOG_CHILDREN,
  CATALOG_ENGINES_PATH,
  CATALOG_LEVEL_PATHS,
  catalogFrom,
  periodInGeneration,
  periodsSpan,
  type CatalogData,
  type CatalogEditLevel,
  type CatalogLevel,
  type CatalogEngine,
  type CatalogValues,
} from "./catalog.ts";

// The sample catalog, as GET /catalog answers it: four brands, their models, the generations, versions and years
// written so far, and four engines with their sheets. The migration that made the catalog tables
// (apps/api/prisma/migrations/20261106000000_catalog) inserts these same rows with these same ids, and the web demo, the
// E2E stand-ins and the tests of web and mobile answer it. A server then gets the starting vehicle brands and models
// too, with empty trees (20261113000000_catalog_starting_brands), and the researched vehicles, which name these
// generations G1, G2… (20261202000000_catalog_vehicles); the demo and the stand-ins leave both out. The ids
// are numbered in UUID form in the order below.
// applyCatalogChange makes the API's changes on a catalog held in memory, for the demo, the E2E stand-ins and the tests:
// a brand added or deleted, or a node added, renamed, moved or deleted, under the API's rules; catalogChangeOf reads the change a request
// to the API makes, for the stand-ins that answer by path.

let count = 0;
/** The next id, in UUID form. */
const id = () => `ca7a1000-0000-4000-8000-${String(++count).padStart(12, "0")}`;

/**
 * A model with its generations.
 * @param name The vehicle model's name.
 * @param generations Its generations.
 * @returns The model.
 */
function model(name: string, generations: CatalogData["brands"][number]["models"][number]["generations"] = []) {
  return { id: id(), name, generations };
}

/**
 * An engine with its sheet.
 * @param sheet Its displacement in decilitres, cylinders, drive and summary.
 * @returns The engine.
 */
function engine(sheet: Omit<CatalogEngine, "id">): CatalogEngine {
  return { id: id(), ...sheet };
}

export const TEST_CATALOG_DATA: CatalogData = {
  brands: [
    {
      id: id(),
      name: "Chevrolet",
      mark: "CH",
      models: [
        model("Chevette", [{ id: id(), name: "Segunda geração", firstYear: 1983, lastYear: 1993, versions: [] }]),
        model("Opala", [
          { id: id(), name: "Primeira geração", firstYear: 1968, lastYear: 1974, versions: [] },
          { id: id(), name: "Segunda geração", firstYear: 1975, lastYear: 1979, versions: [] },
          {
            id: id(),
            name: "Terceira geração",
            firstYear: 1980,
            lastYear: 1992,
            versions: [
              { id: id(), name: "Comodoro", years: [] },
              {
                id: id(),
                name: "Diplomata",
                years: [
                  { id: id(), year: 1985, lastYear: 1985, engines: [] },
                  {
                    id: id(),
                    year: 1986,
                    lastYear: 1986,
                    engines: [
                      engine({
                        displacementDl: 25,
                        cylinders: 4,
                        drive: "REAR",
                        summary:
                          "Opção de entrada do Diplomata, o quatro-cilindros 2.5 usa bloco de ferro fundido e comando no bloco, priorizando " +
                          "torque em baixa sobre giro alto. Pesa menos sobre o eixo dianteiro e deixa a direção mais leve.",
                      }),
                      engine({
                        displacementDl: 41,
                        cylinders: 6,
                        drive: "REAR",
                        summary:
                          "O seis-cilindros em linha de 4,1 L é a configuração mais lembrada do Opala e ajudou o Diplomata a virar sinônimo de " +
                          "conforto nos anos 80. Entrega torque farto desde a marcha lenta, com resposta longa e suave.",
                      }),
                    ],
                  },
                ],
              },
              { id: id(), name: "SS", years: [] },
            ],
          },
        ]),
        model("Monza"),
      ],
    },
    {
      id: id(),
      name: "Volkswagen",
      mark: "VW",
      models: [
        model("Fusca"),
        model("Gol", [
          {
            id: id(),
            name: "Primeira geração",
            firstYear: 1980,
            lastYear: 1994,
            versions: [
              {
                id: id(),
                name: "GTS",
                years: [
                  {
                    id: id(),
                    year: 1989,
                    lastYear: 1989,
                    engines: [
                      engine({
                        displacementDl: 18,
                        cylinders: 4,
                        drive: "FRONT",
                        summary:
                          "Versão esportiva do primeiro Gol, com o motor AP 1.8 a álcool ou gasolina, câmbio de cinco marchas e acerto de " +
                          "suspensão mais firme que o das versões de entrada.",
                      }),
                    ],
                  },
                ],
              },
            ],
          },
        ]),
        model("Santana"),
      ],
    },
    {
      id: id(),
      name: "Fiat",
      mark: "FI",
      models: [
        model("147"),
        model("Uno", [
          {
            id: id(),
            name: "Primeira geração",
            firstYear: 1984,
            lastYear: 2013,
            versions: [
              {
                id: id(),
                name: "Mille",
                years: [
                  {
                    id: id(),
                    year: 1991,
                    lastYear: 1991,
                    engines: [
                      engine({
                        displacementDl: 10,
                        cylinders: 4,
                        drive: "FRONT",
                        summary:
                          "O Uno de mil cilindradas que abriu a era dos carros populares no Brasil: motor pequeno e econômico, manutenção " +
                          "simples e peças fáceis de achar.",
                      }),
                    ],
                  },
                ],
              },
            ],
          },
        ]),
        model("Tempra"),
      ],
    },
    { id: id(), name: "Ford", mark: "FO", models: [model("Corcel"), model("Del Rey"), model("Escort")] },
  ],
};

/** The same catalog as the screens use it. */
export const TEST_CATALOG = catalogFrom(TEST_CATALOG_DATA, "pt-BR");

/**
 * Finds the id of a brand or a node of the test catalog by its names.
 * @param brand The brand's name.
 * @param labels The names from the model down to the node, as the tree shows them; none for the brand itself.
 * @returns Its id.
 */
export function testCatalogId(brand: string, ...labels: string[]): string {
  const held = TEST_CATALOG.brands.find((each) => each.name === brand);
  let nodes = held?.models;
  let found = held?.id;
  for (const label of labels) {
    const node = nodes?.find((each) => each.label === label);
    found = node?.id;
    nodes = node?.children;
  }
  if (!found) {
    throw new Error(`No ${[brand, ...labels].join(" › ")} in the test catalog.`);
  }
  return found;
}

/** The engines of the test catalog, by a short name. */
export const TEST_ENGINES = {
  opala25: testCatalogId("Chevrolet", "Opala", "Terceira geração", "Diplomata", "1986", "2.5 L 4 cilindros"),
  opala41: testCatalogId("Chevrolet", "Opala", "Terceira geração", "Diplomata", "1986", "4.1 L 6 cilindros"),
  golGts: testCatalogId("Volkswagen", "Gol", "Primeira geração", "GTS", "1989", "1.8 L 4 cilindros"),
  unoMille: testCatalogId("Fiat", "Uno", "Primeira geração", "Mille", "1991", "1.0 L 4 cilindros"),
};

/** A change of the catalog, as the API makes it: what is added, renamed, moved or deleted, and where. */
export type CatalogChange =
  | { kind: "addBrand"; id: string; name: string }
  | { kind: "deleteBrand"; id: string }
  | { kind: "add"; level: CatalogLevel; parentId: string; id: string; values: CatalogValues }
  | { kind: "edit"; level: CatalogLevel; id: string; values: CatalogValues }
  | { kind: "move"; level: CatalogEditLevel; id: string; direction: "up" | "down" }
  | { kind: "delete"; level: CatalogEditLevel; id: string };
/** Each level by its path's segment, e.g. "generations", the engines' included. */
const LEVEL_SEGMENTS: Record<string, CatalogLevel> = Object.fromEntries(
  Object.entries({ ...CATALOG_LEVEL_PATHS, engine: CATALOG_ENGINES_PATH }).map(([level, path]) => [path.split("/").at(-1)!, level as CatalogLevel]),
);
/** A node of any level as the API sends it, by its id and what tells it from its siblings. */
type RawNode = { id: string; name?: string; firstYear?: number; year?: number; lastYear?: number | null };
/** A generation as the API sends it, with its versions and their periods. */
type RawGeneration = CatalogData["brands"][number]["models"][number]["generations"][number];

/**
 * Makes one of the API's changes on a catalog held in memory, under the API's rules: a brand, a model of a brand, or a
 * period of a version, only once each; a node added at the end of its siblings; a move past the ends leaving them as they
 * are; a period inside its generation's years, and a generation's years keeping its periods'; and a delete taking what
 * is under the node, or a brand's delete its models with their trees.
 * @param data The catalog as the API sends it.
 * @param change The change.
 * @returns The catalog after it, "taken" when the name or year is another's, "invalid" for years outside the
 * generation's or its periods', or "missing" when its node isn't there.
 */
export function applyCatalogChange(data: CatalogData, change: CatalogChange): CatalogData | "taken" | "invalid" | "missing" {
  const next: CatalogData = JSON.parse(JSON.stringify(data));
  if (change.kind === "addBrand") {
    const name = listName(change.name);
    if (next.brands.some((brand) => optionKey(brand.name) === optionKey(name))) {
      return "taken";
    }
    next.brands.push({ id: change.id, name, mark: brandMark(name), models: [] });
    return next;
  }
  if (change.kind === "deleteBrand") {
    const left = next.brands.filter((brand) => brand.id !== change.id);
    return left.length === next.brands.length ? "missing" : { brands: left };
  }
  const groups = siblingGroups(next, change.level);
  const group = groups.find((each) => (change.kind === "add" ? each.parentId === change.parentId : each.list.some((node) => node.id === change.id)));
  if (!group) {
    return "missing";
  }
  const index = group.list.findIndex((node) => node.id === (change.kind === "add" ? "" : change.id));
  if (change.kind === "add" || change.kind === "edit") {
    const node = nodeOf(change.level, change.kind === "add" ? change.id : group.list[index].id, change.values);
    const twin = group.list.find((each, at) => at !== index && sameNode(change.level, each, node));
    if (twin) {
      return "taken";
    }
    if (!keepsYears(next, change.level, group.parentId, change.kind === "add" ? null : group.list[index], node)) {
      return "invalid";
    }
    if (change.kind === "add") {
      group.list.push(node);
    } else {
      group.list[index] = { ...group.list[index], ...node, id: group.list[index].id, ...keptChildren(change.level, group.list[index]) };
    }
    return next;
  }
  if (change.kind === "move") {
    const target = change.direction === "up" ? index - 1 : index + 1;
    if (target >= 0 && target < group.list.length) {
      [group.list[index], group.list[target]] = [group.list[target], group.list[index]];
    }
    return next;
  }
  group.list.splice(index, 1);
  return next;
}

/**
 * Reads the change a request to the catalog's routes makes, with the status the API answers it with.
 * @param method The request's method.
 * @param path Its path after /catalog, e.g. "/models/<id>/generations".
 * @param body Its JSON body.
 * @param newId The id a node added takes.
 * @returns The change and its status, or null for a request that changes nothing, such as GET.
 */
export function catalogChangeOf(
  method: string,
  path: string,
  body: Record<string, unknown>,
  newId: string,
): { status: number; change: CatalogChange } | null {
  const [, first, id, last] = path.split("/");
  if (method === "POST" && first === "brands" && id === undefined) {
    return { status: 201, change: { kind: "addBrand", id: newId, name: String(body.name) } };
  }
  if (method === "DELETE" && first === "brands" && last === undefined) {
    return { status: 200, change: { kind: "deleteBrand", id } };
  }
  const child = Object.values(CATALOG_CHILDREN).find((each) => each.segment === last);
  if (method === "POST" && child) {
    return { status: 201, change: { kind: "add", level: child.level, parentId: id, id: newId, values: body } };
  }
  const level = LEVEL_SEGMENTS[first];
  if (!level) {
    return null;
  }
  if (method === "PATCH") {
    return { status: 200, change: { kind: "edit", level, id, values: body } };
  }
  if (level === "engine") {
    return null;
  }
  if (method === "POST" && last === "move") {
    return { status: 200, change: { kind: "move", level, id, direction: body.direction as "up" | "down" } };
  }
  return method === "DELETE" ? { status: 200, change: { kind: "delete", level, id } } : null;
}

/**
 * Writes the refusal the API answers a catalog change it can't make with, by why applyCatalogChange couldn't: a brand
 * already in the catalog, a period its version has or a model its brand has; years outside a generation's, or a
 * generation's years leaving its periods out; or a node that isn't there.
 * @param change The change.
 * @param why What applyCatalogChange answered.
 * @returns The refusal, as its body.
 */
export function catalogRefusal(change: CatalogChange, why: "taken" | "invalid" | "missing"): Refusal {
  if (why === "missing") {
    return { statusCode: 404, error: "Not Found", message: "Catalog node not found.", reason: "nodeNotFound" };
  }
  const level = "level" in change ? change.level : undefined;
  if (why === "invalid") {
    const reason = level === "generation" ? "periodsOutsideYears" : "periodOutside";
    return { statusCode: 400, error: "Bad Request", message: "A period must stay inside its generation's years.", reason };
  }
  const reason = change.kind === "addBrand" ? "brandInCatalog" : level === "year" ? "periodTaken" : "modelTaken";
  return { statusCode: 409, error: "Conflict", message: "The catalog has it already.", reason };
}

/**
 * Tells whether a period added or changed stays inside its generation's years, and a generation's years changed keep
 * the ones its periods cover (see periodInGeneration).
 * @param data The catalog.
 * @param level The node's level.
 * @param parentId Its parent's id: a period's version.
 * @param held The node as it was, null when it is added.
 * @param node The node as it is saved.
 * @returns False for years outside them; true for the other levels.
 */
function keepsYears(data: CatalogData, level: CatalogLevel, parentId: string, held: RawNode | null, node: RawNode): boolean {
  const generations = data.brands.flatMap((brand) => brand.models.flatMap((model) => model.generations));
  if (level === "year") {
    const generation = generations.find((each) => each.versions.some((version) => version.id === parentId))!;
    return periodInGeneration({ year: node.year!, lastYear: node.lastYear! }, generation);
  }
  if (level !== "generation" || !held) {
    return true;
  }
  const span = periodsSpan((held as unknown as RawGeneration).versions.flatMap((version) => version.years));
  return !span || periodInGeneration(span, { firstYear: node.firstYear!, lastYear: node.lastYear ?? null });
}

/**
 * Keeps what is under a node that is renamed.
 * @param level The node's level.
 * @param node The node as it was.
 * @returns Its children, under their key.
 */
function keptChildren(level: CatalogLevel, node: RawNode): object {
  if (level === "engine") {
    return {};
  }
  const key = { model: "generations", generation: "versions", version: "years", year: "engines" }[level];
  return { [key]: (node as unknown as Record<string, unknown>)[key] };
}

/**
 * Builds a node of a level from what it is added or renamed with.
 * @param level The node's level.
 * @param id Its id.
 * @param values Its name, years or year.
 * @returns The node, with nothing under it.
 */
function nodeOf(level: CatalogLevel, id: string, values: CatalogValues): RawNode {
  const name = listName(values.name ?? "");
  switch (level) {
    case "model":
      return { id, name, generations: [] } as RawNode;
    case "generation":
      return { id, name, firstYear: values.firstYear, lastYear: values.lastYear ?? null, versions: [] } as RawNode;
    case "version":
      return { id, name, years: [] } as RawNode;
    case "year":
      return { id, year: values.year, lastYear: values.lastYear, engines: [] } as RawNode;
    case "engine":
      return { id, displacementDl: values.displacementDl, cylinders: values.cylinders, drive: values.drive, summary: values.summary?.trim() ?? "" } as RawNode;
  }
}

/**
 * Tells whether two siblings would be the same: two models of one name, or two periods of the same first and last year.
 * @param level Their level.
 * @param a One node.
 * @param b The other.
 * @returns True for models and periods that clash; generations, versions and engines never do.
 */
function sameNode(level: CatalogLevel, a: RawNode, b: RawNode): boolean {
  if (level === "model") {
    return optionKey(a.name ?? "") === optionKey(b.name ?? "");
  }
  return level === "year" && a.year === b.year && a.lastYear === b.lastYear;
}

/**
 * Lists the groups of siblings of a level: each parent's nodes of that level, in order.
 * @param data The catalog.
 * @param level The level.
 * @returns Each group, by its parent's id, with the list itself, so a change to it changes the catalog.
 */
function siblingGroups(data: CatalogData, level: CatalogLevel): { parentId: string; list: RawNode[] }[] {
  const models = data.brands.map((brand) => ({ parentId: brand.id, list: brand.models as RawNode[] }));
  if (level === "model") {
    return models;
  }
  const generations = data.brands.flatMap((brand) => brand.models).map((model) => ({ parentId: model.id, list: model.generations as RawNode[] }));
  if (level === "generation") {
    return generations;
  }
  const allGenerations = data.brands.flatMap((brand) => brand.models.flatMap((model) => model.generations));
  const versions = allGenerations.map((generation) => ({ parentId: generation.id, list: generation.versions as RawNode[] }));
  if (level === "version") {
    return versions;
  }
  const allVersions = allGenerations.flatMap((generation) => generation.versions);
  if (level === "year") {
    return allVersions.map((version) => ({ parentId: version.id, list: version.years as RawNode[] }));
  }
  return allVersions.flatMap((version) => version.years).map((year) => ({ parentId: year.id, list: year.engines as RawNode[] }));
}
