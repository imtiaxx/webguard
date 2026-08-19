/* ==========================================================================
   WebGrowth AI — Rate limiting
   Simple, production-appropriate protection for credential endpoints.
   In-memory store (per-process); a Redis store can replace it in a
   multi-instance deployment without changing the route code.
   ========================================================================== */
"use strict";

const { rateLimit } = require("express-rate-limit");
const { config } = require("../config");

function authLimiter(attempts, windowMinutes) {
  return rateLimit({
    windowMs: (windowMinutes || 15) * 60 * 1000,
    limit: attempts,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skipSuccessfulRequests: true, // only count failed attempts on login-style endpoints
    message: {
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many attempts. Please try again later."
      }
    }
  });
}

/* Returns the limiter, or a no-op when rate limiting is disabled (tests). */
function optionalLimiter(limiter, disabled) {
  if (disabled) {
    return (req, res, next) => next();
  }
  return limiter;
}

/* Global API guard: generous ceiling to stop trivial abuse. */
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: "RATE_LIMITED", message: "Too many requests. Please slow down." }
  }
});

/* Fresh limiter instances per app (each has its own in-memory store), so
   tests and multiple app instances never share counters. */
function createLimiters() {
  return {
    loginLimiter: authLimiter(10, 15),
    registerLimiter: rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many registration attempts. Please try again later."
        }
      }
    })
  };
}

/* Express 5 trusts the socket by default; only trust proxies when deployed
   behind a reverse proxy (production), otherwise rate limits key off the
   direct connection — which is correct for local dev. */
function applyTrustProxy(app) {
  if (config.isProduction) {
    app.set("trust proxy", 1);
  }
}

module.exports = { createLimiters, globalLimiter, applyTrustProxy, optionalLimiter };