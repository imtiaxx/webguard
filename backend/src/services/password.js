/* ==========================================================================
   WebGrowth AI — Password hashing (bcrypt, cost factor from env)
   bcryptjs is pure-JavaScript so no native toolchain is required on any
   dev machine. Argon2id can be swapped in later with no API changes.
   ========================================================================== */
"use strict";

const bcrypt = require("bcryptjs");

function hashPassword(plaintext, cost) {
  return bcrypt.hash(plaintext, cost || 12);
}

function verifyPassword(plaintext, passwordHash) {
  if (!plaintext || !passwordHash) return Promise.resolve(false);
  return bcrypt.compare(plaintext, passwordHash);
}

module.exports = { hashPassword, verifyPassword };