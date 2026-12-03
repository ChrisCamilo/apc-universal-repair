import multipart from "@fastify/multipart";
import Fastify, { type FastifyInstance, type RouteOptions } from "fastify";
import { serializerCompiler, validatorCompiler } from "@fastify/type-provider-zod";
import { ITEM_PHOTO_LIMIT, PHOTO_MAX_BYTES } from "@apc/domain/photos";
import { registerAllowedHosts } from "./http/allowed-hosts.js";
import { registerAuthentication } from "./http/authenticate.js";
import { registerCatalogRoutes } from "./catalog/routes/catalog.js";
import { registerErrorHandler } from "./http/error-handler.js";
import { registerDeviceRoutes } from "./devices/routes/devices.js";
import { registerHealthRoute } from "./health/routes/health.js";
import { registerItemRoutes } from "./inventory/routes/items.js";
import { registerListRoutes } from "./inventory/routes/lists.js";
import { registerPhotoRoutes } from "./inventory/routes/photos.js";
import { registerChangeRoutes } from "./sync/routes/changes.js";
import { registerOperationRoutes } from "./sync/routes/operations.js";
import { registerUserRoutes } from "./auth/routes/users.js";
import { SESSIONS, type SessionLookup } from "./auth/sessions.js";

/** The certificate and its private key the API answers HTTPS with, both PEM. */
export type HttpsOptions = { cert: string; key: string };

/**
 * Builds the API, answering only requests addressed to this computer (see registerAllowedHosts), with every route but
 * the public ones behind a session (see registerAuthentication).
 * @param options Where sessions are looked up: the database, or a stand-in, so a test can check routes without one;
 * what to tell of each route as it is registered, for a test that checks the API's routes; the certificate to
 * answer HTTPS with, as the desktop app hands it while the phone's access is on, or none for plain HTTP; and what adds
 * the API's docs (registerApiDocs in docs/apiDocs.ts), in development only, before the routes, so they have them all.
 * @returns The Fastify app.
 */
export function buildApp({
  sessions = SESSIONS,
  onRoute,
  https,
  docs,
}: {
  sessions?: SessionLookup;
  onRoute?: (route: RouteOptions) => void;
  https?: HttpsOptions;
  docs?: (app: FastifyInstance) => void;
} = {}) {
  const app = Fastify({ logger: true, https: https ?? null });
  if (onRoute) {
    app.addHook("onRoute", onRoute);
  }

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  docs?.(app);

  // Photo uploads: a file over 3 MB comes in cut short and marked truncated, so the photo route can say which one
  // it was; past twice the photo limit, the request is refused outright.
  app.register(multipart, {
    throwFileSizeLimit: false,
    limits: { fileSize: PHOTO_MAX_BYTES, parts: ITEM_PHOTO_LIMIT * 2 },
  });
  registerErrorHandler(app);
  registerAllowedHosts(app);
  registerAuthentication(app, sessions);
  // The routes once the plugins above have loaded: Fastify tells a route's onRoute hooks as it is declared, and the
  // docs' hook, which collects the routes, is only in place by then.
  app.after(() => {
    registerCatalogRoutes(app);
    registerDeviceRoutes(app);
    registerHealthRoute(app);
    registerItemRoutes(app);
    registerListRoutes(app);
    registerPhotoRoutes(app, sessions);
    registerChangeRoutes(app);
    registerOperationRoutes(app);
    registerUserRoutes(app);
  });

  return app;
}
