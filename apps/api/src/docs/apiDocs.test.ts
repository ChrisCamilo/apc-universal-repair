import assert from "node:assert/strict";
import { test } from "node:test";
import { API_ROUTES } from "@apc/domain/api-routes";
import { PHOTO_PARTS } from "@apc/domain/photos";
import { buildApp } from "../app.js";
import { AUTHORIZED, TEST_SESSIONS } from "../auth/testSessions.js";
import { DOCS_PATH, registerApiDocs } from "./apiDocs.js";

// The API's OpenAPI document against @apc/domain/api-routes, so a route the API gains or loses shows up in its docs
// too, and Swagger UI only where the docs are added, as `pnpm dev` does and the desktop app never does.

/** The methods an OpenAPI path item may hold, as its keys. */
const METHODS = new Set(["get", "put", "post", "delete", "options", "head", "patch", "trace"]);

/**
 * Builds the API with its docs and reads the OpenAPI document they make.
 * @returns The document.
 */
async function openApiDocument() {
  const app = buildApp({ sessions: TEST_SESSIONS, docs: registerApiDocs });
  await app.ready();
  const document = app.swagger();
  await app.close();
  assert.ok("openapi" in document, "an OpenAPI 3 document, not Swagger 2");
  return document;
}

// Generates the document and checks its operations are the shared list's routes, written as OpenAPI writes a path
// ("/items/{id}"), naming any route only one side has: Swagger UI's own routes stay out of it.
test("API: the OpenAPI document describes every route of the shared list", async () => {
  const { paths = {} } = await openApiDocument();
  const described = Object.entries(paths).flatMap(([path, operations]) =>
    Object.keys(operations ?? {})
      .filter((key) => METHODS.has(key))
      .map((method) => `${method.toUpperCase()} ${path}`),
  );
  const listed = API_ROUTES.map((route) => `${route.method} ${route.path.replace(/:(\w+)/g, "{$1}")}`);
  assert.deepEqual(
    { missingFromDocs: listed.filter((route) => !described.includes(route)), notInList: described.filter((route) => !listed.includes(route)) },
    { missingFromDocs: [], notInList: [] },
  );
});

// Checks the photo upload, whose parts the route reads itself, is described as a multipart form with each part, and
// that a public route asks for no token while the others ask for a session's.
test("API: the OpenAPI document describes the photo parts and which routes need a session", async () => {
  const { paths = {} } = await openApiDocument();
  const upload = paths["/items/{id}/brands/{brandId}/photos"]?.put;
  const form = upload?.requestBody && "content" in upload.requestBody ? upload.requestBody.content["multipart/form-data"] : undefined;
  const properties = form?.schema && "properties" in form.schema ? Object.keys(form.schema.properties ?? {}) : [];
  assert.deepEqual(properties, [PHOTO_PARTS.keep, PHOTO_PARTS.copy, PHOTO_PARTS.file]);
  assert.deepEqual(paths["/health"]?.get?.security, []);
  assert.equal(paths["/items"]?.get?.security, undefined, "GET /items: the document's session");
});

// Opens Swagger UI and its document without a session where the docs are added, and checks an app without them,
// as the desktop app runs, has no /docs even for a session.
test("API: Swagger UI answers at /docs without a session only where the docs are added", async () => {
  const withDocs = buildApp({ sessions: TEST_SESSIONS, docs: registerApiDocs });
  const ui = await withDocs.inject({ method: "GET", url: `${DOCS_PATH}/` });
  const json = await withDocs.inject({ method: "GET", url: `${DOCS_PATH}/json` });
  await withDocs.close();
  assert.equal(ui.statusCode, 200);
  assert.match(ui.headers["content-type"] ?? "", /text\/html/);
  assert.equal(json.statusCode, 200);
  assert.equal(json.json().info.title, "APC Universal Repair API");

  const withoutDocs = buildApp({ sessions: TEST_SESSIONS });
  const missing = await withoutDocs.inject({ method: "GET", url: `${DOCS_PATH}/json`, headers: AUTHORIZED });
  await withoutDocs.close();
  assert.equal(missing.statusCode, 404);
});
