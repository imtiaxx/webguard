/* ==========================================================================
   WebGrowth AI — Logger
   Structured server-side logs with timestamps. Never logs passwords,
   password hashes, session tokens or full personal data.
   ========================================================================== */
"use strict";

function ts() {
  return new Date().toISOString();
}

const logger = {
  info(event, meta) {
    console.log(`[${ts()}] [auth] ${event}${meta && Object.keys(meta).length ? " " + JSON.stringify(meta) : ""}`);
  },
  warn(message) {
    console.warn(`[${ts()}] [warn] ${message}`);
  },
  error(message) {
    console.error(`[${ts()}] [error] ${message}`);
  }
};

module.exports = logger;