/* ==========================================================================
   WebGrowth AI — Users model (parameterized SQL only)
   ========================================================================== */
"use strict";

const { getDatabase } = require("./../database/connection");

function toUuid() {
  const { randomUUID } = require("crypto");
  return randomUUID();
}

function nowIso() {
  return new Date().toISOString();
}

/* Normalize emails to lowercase for case-insensitive uniqueness. */
function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function createUser({ name, email, passwordHash, role, isVerified }) {
  const db = getDatabase();
  const user = {
    id: toUuid(),
    name: String(name).trim(),
    email: normalizeEmail(email),
    password_hash: passwordHash,
    role: role || "user",
    is_verified: isVerified === undefined ? 1 : (isVerified ? 1 : 0),
    created_at: nowIso(),
    updated_at: nowIso(),
    last_login: null
  };
  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, is_verified, created_at, updated_at, last_login)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    user.id, user.name, user.email, user.password_hash, user.role,
    user.is_verified, user.created_at, user.updated_at, user.last_login
  );
  return rowToUser(user);
}

function findByEmail(email) {
  const db = getDatabase();
  const row = db
    .prepare("SELECT * FROM users WHERE email = ? COLLATE NOCASE")
    .get(normalizeEmail(email));
  return row || null;
}

function findById(id) {
  const db = getDatabase();
  return db.prepare("SELECT * FROM users WHERE id = ?").get(id) || null;
}

function updateLastLogin(id) {
  const db = getDatabase();
  db.prepare("UPDATE users SET last_login = ?, updated_at = ? WHERE id = ?")
    .run(nowIso(), nowIso(), id);
}

function touchUpdated(id) {
  const db = getDatabase();
  db.prepare("UPDATE users SET updated_at = ? WHERE id = ?").run(nowIso(), id);
}

/* Remove every sensitive/irrelevant field before sending to a client. */
function toSafeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    is_verified: !!row.is_verified,
    created_at: row.created_at
  };
}

function rowToUser(row) { return row; }

module.exports = {
  createUser,
  findByEmail,
  findById,
  updateLastLogin,
  touchUpdated,
  toSafeUser,
  normalizeEmail
};