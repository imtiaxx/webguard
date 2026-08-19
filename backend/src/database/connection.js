/* ==========================================================================
   WebGrowth AI — SQLite connection (Node.js built-in `node:sqlite`)
   Uses parameterized statements everywhere; WAL mode; foreign keys on.
   Swapping this file for a PostgreSQL client is the only change needed to
   move to Postgres (see backend/README.md).
   ========================================================================== */
"use strict";

const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

let db = null;

function resolveDatabasePath(databasePath) {
  if (databasePath === ":memory:") return databasePath;
  const full = path.isAbsolute(databasePath) ? databasePath : path.join(__dirname, "..", "..", databasePath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  return full;
}

function openDatabase(databasePath) {
  if (db) return db;
  const resolved = resolveDatabasePath(databasePath);
  db = new DatabaseSync(resolved);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  return db;
}

/* Optional test fixture: point DATABASE_PATH at an in-memory db for tests. */
function openInMemory() {
  if (db) return db;
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  return db;
}

function getDatabase() {
  if (!db) throw new Error("Database not opened yet. Call openDatabase() first.");
  return db;
}

module.exports = { openDatabase, openInMemory, getDatabase };