const { randomUUID } = require("node:crypto");
const path = require("node:path");
const express = require("express");
const { ACTIONS, GameRuleError, applyAction } = require("../game/farmLogic");
const catalog = require("../content/animals");
const { createMemoryFarmStore } = require("./stateStore");

const SESSION_COOKIE = "poodle_session";
const SESSION_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseCookies(header = "") {
  return header.split(";").reduce((cookies, pair) => {
    const separator = pair.indexOf("=");
    if (separator === -1) {
      return cookies;
    }
    const name = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    if (name) {
      cookies[name] = decodeURIComponent(value);
    }
    return cookies;
  }, {});
}

function resolveSessionId(req, res, sessionIdFactory = randomUUID) {
  const candidate = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (candidate && SESSION_PATTERN.test(candidate)) {
    return candidate;
  }

  const sessionId = sessionIdFactory();
  res.cookie(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return sessionId;
}

function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function createApp(options = {}) {
  const app = express();
  const store = options.store || createMemoryFarmStore();
  const sessionIdFactory = options.sessionIdFactory || randomUUID;
  const animalIdFactory = options.animalIdFactory || randomUUID;
  const publicDirectory = path.join(__dirname, "..", "..", "public");

  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb", strict: true }));
  app.use(express.static(publicDirectory));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, game: "poodle-farm", version: "0.1.0" });
  });

  app.get("/api/farm/state", (req, res) => {
    const sessionId = resolveSessionId(req, res, sessionIdFactory);
    res.json({ state: store.get(sessionId), catalog });
  });

  app.post("/api/farm/actions", (req, res) => {
    if (!req.is("application/json")) {
      return sendError(
        res,
        415,
        "json_required",
        "Use the application/json content type.",
      );
    }
    if (
      !req.body ||
      Array.isArray(req.body) ||
      Object.keys(req.body).length !== 1 ||
      typeof req.body.action !== "string" ||
      !ACTIONS.includes(req.body.action)
    ) {
      return sendError(
        res,
        400,
        "invalid_action",
        "Provide one supported action.",
      );
    }

    const sessionId = resolveSessionId(req, res, sessionIdFactory);
    try {
      const nextState = applyAction(store.get(sessionId), req.body.action, {
        idFactory: animalIdFactory,
      });
      return res.json({ state: store.set(sessionId, nextState), catalog });
    } catch (error) {
      if (error instanceof GameRuleError) {
        return sendError(res, 409, error.code, error.message);
      }
      throw error;
    }
  });

  app.use("/api", (_req, res) => {
    sendError(res, 404, "not_found", "API route not found.");
  });

  app.get("*", (_req, res) => {
    res.sendFile(path.join(publicDirectory, "index.html"));
  });

  app.use((error, _req, res, _next) => {
    if (error instanceof SyntaxError && "body" in error) {
      return sendError(
        res,
        400,
        "malformed_json",
        "Request body must be valid JSON.",
      );
    }
    if (error.type === "entity.too.large") {
      return sendError(
        res,
        413,
        "payload_too_large",
        "Request body is too large.",
      );
    }
    console.error(error);
    return sendError(
      res,
      500,
      "internal_error",
      "An unexpected error occurred.",
    );
  });

  return app;
}

const app = createApp();

function startServer(port = process.env.PORT || 3000, targetApp = app) {
  return targetApp.listen(port, () => {
    console.log(`Poodle Farm server running on http://localhost:${port}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = {
  SESSION_COOKIE,
  app,
  createApp,
  parseCookies,
  resolveSessionId,
  startServer,
};
