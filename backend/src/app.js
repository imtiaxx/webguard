/* ==========================================================================
   WebGrowth AI — Express app assembly
   Exported as a function so tests can build isolated instances
   (in-memory DB, ephemeral rate-limit state).
   ========================================================================== */
"use strict";

const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const { config, verifyConfig } = require("./config");
const { openDatabase } = require("./database/connection");
const { run: runMigrations } = require("./database/migrate");
const { corsMiddleware } = require("./middleware/cors");
const { createLimiters, globalLimiter, applyTrustProxy, optionalLimiter } = require("./middleware/rateLimit");
const { errorHandler, notFoundHandler, AppError } = require("./middleware/errors");
const { createAuthRouter } = require("./routes/auth");
const sessions = require("./models/sessions");

function createApp(options) {
  const opts = options || {};
  verifyConfig();
  config.disableRateLimit = !!opts.disableRateLimit;

  /* Database: an explicit in-memory/test instance wins, otherwise use env. */
  openDatabase(opts.databasePath || config.databasePath);
  runMigrations();
  sessions.cleanupPeriodically(60 * 60 * 1000);

  const app = express();
  applyTrustProxy(app);

  /* Security headers (JSON API: no inline content). */
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        frameAncestors: ["'none'"]
      }
    },
    frameguard: { action: "deny" },
    crossOriginResourcePolicy: { policy: "cross-origin" },
    hsts: config.isProduction ? { maxAge: 15552000, includeSubDomains: true } : false
  }));

  app.use(corsMiddleware);

  /* Enforce JSON bodies for state-changing API routes. */
  app.use((req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].indexOf(req.method) !== -1 &&
        req.headers["content-type"] &&
        !/^application\/json(?:;|$)/i.test(req.headers["content-type"])) {
      return res.status(415).json({
        success: false,
        error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Expected a JSON request body." }
      });
    }
    next();
  });

  app.use(express.json({ limit: "32kb" }));
  app.use(cookieParser(config.sessionSecret));

  app.use("/api", optionalLimiter(globalLimiter, opts.disableRateLimit));

  app.use("/api/auth", createAuthRouter(createLimiters()));

  app.get("/api/health", (req, res) => {
    res.json({ success: true, data: { status: "ok" } });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };