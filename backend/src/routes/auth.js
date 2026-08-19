/* ==========================================================================
   WebGrowth AI — Auth routes
     POST /api/auth/register
     POST /api/auth/login
     POST /api/auth/logout
     GET  /api/auth/me
     GET  /api/auth/protected   (test-only protected endpoint)
   ========================================================================== */
"use strict";

const express = require("express");
const authService = require("../services/authService");
const { validateRegister, validateLogin } = require("../schemas/auth");
const { attachSession, requireAuth, sessionTokenFrom } = require("../middleware/auth");
const { optionalLimiter } = require("../middleware/rateLimit");
const { AppError } = require("../middleware/errors");
const { config } = require("../config");
const logger = require("../utils/logger");

function createAuthRouter(limiters) {
  const router = express.Router();

  const loginLimiter = optionalLimiter(limiters.loginLimiter, config.disableRateLimit);
  const registerLimiter = optionalLimiter(limiters.registerLimiter, config.disableRateLimit);

  const SESSION_COOKIE_OPTIONS = {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/"
  };

  function setSessionCookie(res, token, maxAgeMs) {
    res.cookie(config.cookieName, token, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: maxAgeMs
    });
  }

  function clearSessionCookie(res) {
    res.clearCookie(config.cookieName, { ...SESSION_COOKIE_OPTIONS });
  }

  router.post("/register", registerLimiter, async (req, res, next) => {
    try {
      const validation = validateRegister(req.body);
      if (!validation.ok) {
        return next(new AppError(422, "VALIDATION_ERROR", validation.errors.join(" ")));
      }
      const { user, sessionId } = await authService.register(validation.value, config);
      setSessionCookie(res, sessionId, config.sessionTtlMs);
      logger.info("register success", { userId: user.id });
      return res.status(201).json({ success: true, data: { user } });
    } catch (err) {
      if (err.code === "EMAIL_EXISTS") logger.info("register duplicate email");
      next(err);
    }
  });

  router.post("/login", loginLimiter, async (req, res, next) => {
    try {
      const validation = validateLogin(req.body);
      if (!validation.ok) {
        return next(new AppError(422, "VALIDATION_ERROR", validation.errors.join(" ")));
      }
      const { user, sessionId, maxAgeMs } = await authService.login({
        ...validation.value,
        remember: !!req.body.remember
      }, config);
      setSessionCookie(res, sessionId, maxAgeMs);
      logger.info("login success", { userId: user.id });
      return res.json({ success: true, data: { user } });
    } catch (err) {
      if (err.code === "INVALID_CREDENTIALS") logger.info("login failed (bad credentials)");
      next(err);
    }
  });

  router.post("/logout", (req, res, next) => {
    try {
      const token = sessionTokenFrom(req);
      authService.logout(token);
      clearSessionCookie(res);
      logger.info("logout", { hadSession: !!token });
      return res.json({ success: true, data: {} });
    } catch (err) {
      next(err);
    }
  });

  router.get("/me", attachSession, (req, res, next) => {
    try {
      if (!req.auth || !req.auth.user) {
        return next(new AppError(401, "UNAUTHENTICATED", "You are not signed in."));
      }
      return res.json({ success: true, data: { user: req.auth.user } });
    } catch (err) {
      next(err);
    }
  });

  /* Test-only protected endpoint used by the backend test suite to prove that
     the auth middleware gates access. */
  router.get("/protected", attachSession, requireAuth, (req, res) => {
    res.json({
      success: true,
      data: { message: "You are authenticated.", userId: req.auth.user.id }
    });
  });

  return router;
}

module.exports = { createAuthRouter };