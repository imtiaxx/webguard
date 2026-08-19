/* ==========================================================================
   WebGrowth AI — CORS middleware
   Cookie-based auth means `Access-Control-Allow-Origin` must be the exact
   frontend origin (never `*`) and credentials must be reflected. Origins
   come from ALLOWED_ORIGIN (.env). Same-origin requests are always allowed.
   ========================================================================== */
"use strict";

const { config } = require("../config");

function originAllowed(origin) {
  if (!origin) return false; // non-browser clients have no Origin; no CORS needed
  return config.allowedOrigins.indexOf(origin) !== -1;
}

function corsMiddleware(req, res, next) {
  const origin = req.headers.origin;

  if (origin) {
    if (originAllowed(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Max-Age", "600");
    } else {
      /* Disallowed origin: no CORS headers — the browser blocks the response.
         The request may still reach the handler (rate limiting still applies). */
      console.warn(`[cors] blocked origin ${origin}`);
    }
  }

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  next();
}

module.exports = { corsMiddleware, originAllowed };