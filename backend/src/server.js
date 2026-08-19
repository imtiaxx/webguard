/* ==========================================================================
   WebGrowth AI — Server entry point
   ========================================================================== */
"use strict";

const { createApp } = require("./app");
const { config } = require("./config");

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`[server] WebGrowth AI backend listening on http://127.0.0.1:${config.port} (${config.env})`);
});

function shutdown(signal) {
  console.log(`[server] ${signal} received — shutting down`);
  server.close(() => {
    const { getDatabase } = require("./database/connection");
    try { getDatabase().close(); } catch (err) { /* already closed */ }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));