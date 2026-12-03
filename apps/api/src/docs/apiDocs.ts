import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { jsonSchemaTransform, jsonSchemaTransformObject } from "@fastify/type-provider-zod";
import type { FastifyInstance, FastifySchema } from "fastify";
import { ITEM_PHOTO_LIMIT, PHOTO_MAX_BYTES, PHOTO_PARTS } from "@apc/domain/photos";
import { API_VERSION } from "../health/routes/health.js";

// The API's OpenAPI document, made from the Zod schemas each route declares, and Swagger UI at /docs, to read the
// routes and call them while testing or debugging. Only `pnpm dev` loads this file (see server.ts): the desktop app and
// `pnpm start` never do, and @fastify/swagger-ui is a development package the desktop's server leaves out. The UI
// opens without a session; "Authorize" takes a session's token, which the routes behind one need, as Bearer.

/** Where Swagger UI answers; its OpenAPI document is at /docs/json. */
export const DOCS_PATH = "/docs";
/** The photo route, whose multipart parts no schema declares, as the route reads them itself. */
const PHOTOS_PATH = "/items/:id/brands/:brandId/photos";

/** The photo route's body, by hand: its parts in the order sent, each repeated as needed. */
const PHOTOS_BODY = {
  type: "object",
  description: `The brand's photos, at most ${ITEM_PHOTO_LIMIT}, in the order of the parts: "${PHOTO_PARTS.keep}" keeps a saved photo of this brand, "${PHOTO_PARTS.copy}" copies a saved photo of any brand, "${PHOTO_PARTS.file}" adds a new JPG, PNG or WebP file up to ${PHOTO_MAX_BYTES / 1024 / 1024} MB. Photos left out are deleted.`,
  properties: {
    [PHOTO_PARTS.keep]: { type: "array", items: { type: "string", format: "uuid" }, description: "The id of a saved photo of this brand to keep." },
    [PHOTO_PARTS.copy]: { type: "array", items: { type: "string", format: "uuid" }, description: "The id of a saved photo to copy." },
    [PHOTO_PARTS.file]: { type: "array", items: { type: "string", format: "binary" }, description: "A new photo file." },
  },
};

/**
 * Turns a route's Zod schemas into the document's JSON Schema, groups it under its first path segment, marks a public
 * route as needing no token, and describes the photo route's parts.
 * @param input The route, its schema and its URL, as @fastify/swagger hands them.
 * @returns The route's schema and URL for the document.
 */
function describeRoute(input: Parameters<typeof jsonSchemaTransform>[0]) {
  const { schema, url } = jsonSchemaTransform(input);
  const described: FastifySchema & Record<string, unknown> = { ...schema, tags: [input.route.url.split("/")[1]] };
  if (input.route.config?.public) {
    described.security = [];
  }
  if (input.route.url === PHOTOS_PATH) {
    described.consumes = ["multipart/form-data"];
    described.body = PHOTOS_BODY;
  }
  return { schema: described, url };
}

/**
 * Adds the OpenAPI document and Swagger UI to the app, open without a session.
 * @param app The Fastify app, before its routes are registered, so the document has them all.
 */
export function registerApiDocs(app: FastifyInstance) {
  app.addHook("onRoute", (route) => {
    if (route.url.startsWith(DOCS_PATH)) {
      route.config = { ...route.config, public: true };
    }
  });
  app.register(swagger, {
    openapi: {
      info: { title: "APC Universal Repair API", version: API_VERSION },
      components: { securitySchemes: { session: { type: "http", scheme: "bearer" } } },
      security: [{ session: [] }],
    },
    transform: describeRoute,
    transformObject: jsonSchemaTransformObject,
  });
  app.register(swaggerUi, { routePrefix: DOCS_PATH });
}
