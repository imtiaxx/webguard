/* ==========================================================================
   WebGrowth AI — Migration runner
   Applies `migrations/NNN_*.sql` files in filename order, once each, and
   records them in a `_migrations` tracking table. Reproducible on any
   machine: `npm run migrate`.
   ========================================================================== */
"use strict";

const fs = require("fs");
const path = require("path");
const { openDatabase } = require("./connection");
const { config } = require("../config");

const MIGRATIONS_DIR = path.join(__dirname, "migrations");

function run() {
  const db = openDatabase(config.databasePath);

  db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );`);

  const applied = new Set(
    db.prepare("SELECT name FROM _migrations").all().map((r) => r.name)
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => /^\d+_.+\.sql$/.test(f))
    .sort();

  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    db.exec("BEGIN");
    try {
      db.exec(sql);
      db.prepare("INSERT INTO _migrations (name, applied_at) VALUES (?, ?)").run(file, new Date().toISOString());
      db.exec("COMMIT");
      console.log(`[migrate] applied ${file}`);
      count++;
    } catch (err) {
      db.exec("ROLLBACK");
      throw new Error(`Migration failed on ${file}: ${err.message}`);
    }
  }

  if (count === 0) console.log("[migrate] up to date — nothing to apply");
}

/* Run directly via `npm run migrate`. */
if (require.main === module) {
  try {
    run();
    const { getDatabase } = require("./connection");
    getDatabase().close();
    process.exit(0);
  } catch (err) {
    console.error("[migrate] " + err.message);
    process.exit(1);
  }
}

module.exports = { run, MIGRATIONS_DIR };