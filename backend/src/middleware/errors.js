/* ==========================================================================
   WebGrowth AI — Centralized error handling
   - AppError: domain errors with status + code + safe message.
   - errorHandler: last-resort middleware; NEVER leaks stack traces, SQL
     errors, paths or secrets to clients (development logs may be detailed).
   ========================================================================== */
"use strict";

const { config } = require("../config");

class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: "Resource not found." }
  });
}

/* Must stay a 4-arg function so Express treats it as the error middleware. */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    console.log(`[http] ${req.method} ${req.originalUrl} -> ${err.status} ${err.code}`);
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message }
    });
  }

  if (err.type === "entity.parse.failed" || err.type === "entity.too.large") {
    return res.status(400).json({
      success: false,
      error: { code: "BAD_REQUEST", message: "Request body is not valid JSON or is too large." }
    });
  }

  if (err.type === "entity.verify.failed") {
    return res.status(415).json({
      success: false,
      error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Expected a JSON request body." }
    });
  }

  /* Unexpected error: safe generic response + detailed server-side log. */
  console.error(`[error] ${req.method} ${req.originalUrl}: ${err.stack || err.message}`);
  res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again later." }
  });
}

module.exports = { AppError, errorHandler, notFoundHandler, config };