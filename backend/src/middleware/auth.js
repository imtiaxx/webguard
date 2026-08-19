/* ==========================================================================
   WebGrowth AI — Authentication middleware
   Attaches `req.auth = { user, session }` for authenticated requests, or
   rejects with 401 for protected routes. The cookie contains only the
   opaque session token; every request validates it server-side.
   ========================================================================== */
"use strict";

const authService = require("../services/authService");
const users = require("../models/users");
const { AppError } = require("./errors");
const { config } = require("../config");

function sessionTokenFrom(req) {
  const raw = req.cookies && req.cookies[config.cookieName];
  if (raw && /^[a-f0-9]{64}$/.test(raw)) return raw;
  return null;
}

/* Load session (if any) without failing the request — for optional auth. */
function attachSession(req, res, next) {
  const token = sessionTokenFrom(req);
  const resolved = token ? authService.resolveSession(token) : null;
  req.auth = resolved ? { user: users.toSafeUser(resolved.user), session: resolved.session } : null;
  next();
}

/* Protected route guard: 401 unless a valid session exists. */
function requireAuth(req, res, next) {
  if (!req.auth || !req.auth.user) {
    return next(new AppError(401, "UNAUTHENTICATED", "You must be signed in to access this resource."));
  }
  next();
}

module.exports = { attachSession, requireAuth, sessionTokenFrom };