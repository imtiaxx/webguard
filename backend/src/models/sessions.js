/* ==========================================================================
   WebGrowth AI — Sessions model
   Server-managed sessions stored in SQLite. The cookie only carries the
   opaque session id (token); all validation happens server-side.
   ========================================================================== */
"use strict";

const crypto = require("crypto");
const { getDatabase } = require("./../database/connection");

function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

function createSession(userId, expiresAt) {
  const db = getDatabase();
  const session = {
    id: generateToken(),
    user_id: userId,
    expires_at: expiresAt.toISOString(),
    created_at: new Date().toISOString()
  };
  db.prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .run(session.id, session.user_id, session.expires_at, session.created_at);
  return session;
}

function findById(id) {
  const db = getDatabase();
  if (!id) return null;
  return db.prepare("SELECT * FROM sessions WHERE id = ?").get(id) || null;
}

function deleteById(id) {
  const db = getDatabase();
  return db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
}

function deleteExpired(now) {
  const db = getDatabase();
  return db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now.toISOString());
}

function cleanupPeriodically(intervalMs) {
  const timer = setInterval(() => {
    try { deleteExpired(new Date()); } catch (err) { /* non-fatal */ }
  }, intervalMs || 60 * 60 * 1000);
  if (timer.unref) timer.unref();
  return timer;
}

module.exports = {
  generateToken,
  createSession,
  findById,
  deleteById,
  deleteExpired,
  cleanupPeriodically
};