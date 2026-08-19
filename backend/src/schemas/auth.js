/* ==========================================================================
   WebGrowth AI — Authentication request validation
   Server-side validation is authoritative; the frontend validation is only
   for UX. Returns { ok, errors } where errors is a flat message string.
   ========================================================================== */
"use strict";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL = 254;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;
const MAX_NAME = 100;
const MIN_NAME = 1;

function stringValue(value) {
  if (typeof value !== "string") return "";
  return value;
}

function validationsFor(payload, includeName) {
  const errors = [];

  const name = includeName ? stringValue(payload.name).trim() : "";
  if (includeName) {
    if (name.length < MIN_NAME) errors.push("Name is required.");
    else if (name.length > MAX_NAME) errors.push("Name must be " + MAX_NAME + " characters or fewer.");
  }

  const email = stringValue(payload.email).trim().toLowerCase();
  if (!email) errors.push("Email is required.");
  else if (email.length > MAX_EMAIL) errors.push("Email is too long.");
  else if (!EMAIL_RE.test(email)) errors.push("Email must be a valid email address.");

  const password = stringValue(payload.password);
  if (!password) errors.push("Password is required.");
  else if (password.length < MIN_PASSWORD) errors.push("Password must be at least " + MIN_PASSWORD + " characters.");
  else if (password.length > MAX_PASSWORD) errors.push("Password must be " + MAX_PASSWORD + " characters or fewer.");

  return { name, email, password, errors };
}

function validateRegister(body) {
  const v = validationsFor(body || {}, true);
  const pw = v.password;
  if (pw && pw.length >= MIN_PASSWORD && pw.length <= MAX_PASSWORD) {
    if (!/[a-zA-Z]/.test(pw)) v.errors.push("Password must contain at least one letter.");
    if (!/[0-9]/.test(pw)) v.errors.push("Password must contain at least one number.");
  }
  if (v.errors.length) return { ok: false, errors: v.errors };
  return { ok: true, value: { name: v.name, email: v.email, password: pw } };
}

function validateLogin(body) {
  const v = validationsFor(body || {}, false);
  if (v.errors.length) return { ok: false, errors: v.errors };
  return { ok: true, value: { email: v.email, password: v.password } };
}

module.exports = {
  validateRegister,
  validateLogin,
  MIN_PASSWORD,
  MAX_PASSWORD,
  MAX_NAME,
  EMAIL_RE
};