/* ==========================================================================
   WebGrowth AI — Backend configuration
   Loads and validates environment variables. No secrets are hard-coded here.
   ========================================================================== */
"use strict";

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

function intValue(name, fallback, min, max) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = parseInt(raw, 10);
  if (!Number.isFinite(value)) return fallback;
  if (min !== undefined && value < min) return fallback;
  if (max !== undefined && value > max) return fallback;
  return value;
}

const NODE_ENV = process.env.NODE_ENV || "development";
const isProduction = NODE_ENV === "production";

const config = {
  env: NODE_ENV,
  isProduction,
  port: intValue("PORT", 4000, 1, 65535),
  allowedOrigins: (process.env.ALLOWED_ORIGIN || "http://127.0.0.1:8000,http://localhost:8000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  databasePath: process.env.DATABASE_PATH || "./data/webgrowth.db",
  sessionSecret: process.env.SESSION_SECRET || "change-me-to-a-long-random-string",
  sessionTtlMs: intValue("SESSION_TTL_MS", 24 * 60 * 60 * 1000, 60 * 1000),
  sessionRememberTtlMs: intValue("SESSION_REMEMBER_TTL_MS", 30 * 24 * 60 * 60 * 1000, 60 * 1000),
  bcryptCost: intValue("BCRYPT_COST", 12, 10, 14),
  cookieName: "wga_session"
};

function verifyConfig() {
  if (config.sessionSecret === "change-me-to-a-long-random-string") {
    console.warn("[config] WARNING: SESSION_SECRET is using the default value. Set a real secret in .env before production.");
  }
  if (isProduction && config.sessionSecret.length < 32) {
    console.warn("[config] WARNING: SESSION_SECRET is shorter than 32 characters. Use a long random value in production.");
  }
  if (config.databasePath.endsWith(".db") && !config.databasePath.startsWith(":memory:")) {
    console.log("[config] SQLite database: " + config.databasePath);
  }
}

module.exports = { config, verifyConfig };