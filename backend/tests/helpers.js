/* ==========================================================================
   Test helpers: boot an isolated app instance (in-memory DB, ephemeral
   port) and provide a tiny cookie-jar fetch client.
   ========================================================================== */
"use strict";

process.env.DATABASE_PATH = ":memory:";

const { createApp } = require("../src/app");

const SESSION_COOKIE = "wga_session";

async function bootServer(testName, options) {
  process.env.DATABASE_PATH = ":memory:";
  const app = createApp(Object.assign({ databasePath: ":memory:" }, options || {}));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = "http://127.0.0.1:" + server.address().port;

  /* Cookie-jar client: keeps Set-Cookie per host and sends it back. */
  const jar = new Map();
  function storeCookies(setCookie) {
    if (!setCookie) return;
    for (const raw of setCookie) {
      const [pair] = raw.split(";");
      const idx = pair.indexOf("=");
      if (idx === -1) continue;
      const name = pair.slice(0, idx);
      const value = pair.slice(idx + 1);
      if (value === "") jar.delete(name);
      else jar.set(name, value);
    }
  }
  function cookieHeader() {
    return Array.from(jar.entries()).map(([n, v]) => n + "=" + v).join("; ");
  }
  function request(path, options) {
    const opts = options || {};
    const headers = Object.assign({}, opts.headers || {});
    if (jar.size && !Object.prototype.hasOwnProperty.call(headers, "cookie")) {
      headers.cookie = cookieHeader();
    }
    return fetch(base + path, Object.assign({}, opts, { headers })).then((res) => {
      storeCookies(res.headers.getSetCookie ? res.headers.getSetCookie() : null);
      return res;
    });
  }
  function clearJar() { jar.clear(); }
  function jarSize() { return jar.size; }

  return {
    base,
    request,
    clearJar,
    jarSize,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

module.exports = { bootServer, SESSION_COOKIE };