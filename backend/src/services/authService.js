/* ==========================================================================
   WebGrowth AI — Authentication service
   Pure business logic for register / login / logout / me. Routes and
   middleware handle transport concerns (cookie, HTTP statuses).
   ========================================================================== */
"use strict";

const users = require("../models/users");
const sessions = require("../models/sessions");
const { hashPassword, verifyPassword } = require("./password");
const { AppError } = require("../middleware/errors");

const GENERIC_LOGIN_ERROR = "Invalid email or password.";

function sessionExpiry(ttlMs) {
  return new Date(Date.now() + ttlMs);
}

async function register({ name, email, password }, { bcryptCost, sessionTtlMs }) {
  const existing = users.findByEmail(email);
  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "An account with this email address already exists.");
  }

  const passwordHash = await hashPassword(password, bcryptCost);
  const user = users.createUser({ name, email, passwordHash, role: "user", isVerified: 1 });

  /* Auto-login after registration (matches the existing frontend flow). */
  const session = sessions.createSession(user.id, sessionExpiry(sessionTtlMs));

  return { user: users.toSafeUser(user), sessionId: session.id };
}

async function login({ email, password, remember }, { sessionTtlMs, sessionRememberTtlMs }) {
  const user = users.findByEmail(email);

  /* Generic message whether the account is missing or the password is wrong:
     prevents account enumeration via the login endpoint. */
  const ok = user ? await verifyPassword(password, user.password_hash) : false;
  if (!user || !ok) {
    throw new AppError(401, "INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR);
  }

  users.updateLastLogin(user.id);
  const ttl = (remember ? sessionRememberTtlMs : sessionTtlMs);
  const session = sessions.createSession(user.id, sessionExpiry(ttl));

  return { user: users.toSafeUser(user), sessionId: session.id, maxAgeMs: ttl };
}

/* Resolve a session token to the authenticated user, or null. */
function resolveSession(token) {
  if (!token) return null;
  const session = sessions.findById(token);
  if (!session) return null;

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    sessions.deleteById(session.id);
    return null;
  }

  const user = users.findById(session.user_id);
  if (!user) return null;
  return { user, session };
}

function logout(token) {
  if (token) sessions.deleteById(token);
  return true;
}

module.exports = {
  register,
  login,
  resolveSession,
  logout,
  GENERIC_LOGIN_ERROR
};