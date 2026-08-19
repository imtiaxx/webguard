/* ==========================================================================
   WebGrowth AI — Rate limiting, CORS and security-header tests
   Uses a fresh server instance WITHOUT disabled rate limits, so the real
   limiters are exercised end-to-end.
   ========================================================================== */
"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { bootServer } = require("./helpers");

let api;

before(async () => {
  api = await bootServer("security-suite", { disableRateLimit: false });
});

after(async () => {
  if (api) await api.close();
});

const PASSWORD = "SecretPass123";

test("security headers present on API responses", async () => {
  const res = await api.request("/api/health");
  assert.strictEqual(res.status, 200);
  assert.match(res.headers.get("x-content-type-options") || "", /nosniff/);
  assert.ok(res.headers.get("referrer-policy"));
  assert.match(res.headers.get("x-frame-options") || "", /DENY/);
  assert.ok(res.headers.get("content-security-policy"));
  assert.match(res.headers.get("content-type") || "", /application\/json/);
});

test("CORS: allowed origin gets ACAO + credentials", async () => {
  const res = await api.request("/api/health", {
    headers: { origin: "http://127.0.0.1:8000" }
  });
  assert.strictEqual(res.headers.get("access-control-allow-origin"), "http://127.0.0.1:8000");
  assert.strictEqual(res.headers.get("access-control-allow-credentials"), "true");
});

test("CORS: wildcard is never used with credentials", async () => {
  const res = await api.request("/api/health", { headers: { origin: "http://127.0.0.1:8000" } });
  const acao = res.headers.get("access-control-allow-origin");
  assert.ok(acao !== "*", "ACAO must not be a wildcard");
});

test("CORS: disallowed origin gets NO ACAO header", async () => {
  const res = await api.request("/api/health", { headers: { origin: "https://evil.example.com" } });
  assert.strictEqual(res.headers.get("access-control-allow-origin"), null);
  assert.strictEqual(res.headers.get("access-control-allow-credentials"), null);
});

test("CORS: preflight OPTIONS responds 204 with correct headers", async () => {
  const res = await api.request("/api/auth/login", {
    method: "OPTIONS",
    headers: {
      origin: "http://localhost:8000",
      "access-control-request-method": "POST",
      "access-control-request-headers": "content-type"
    }
  });
  assert.strictEqual(res.status, 204);
  assert.strictEqual(res.headers.get("access-control-allow-origin"), "http://localhost:8000");
  assert.ok((res.headers.get("access-control-allow-methods") || "").includes("POST"));
});

test("rate limit: login locks out after repeated failures (429)", async () => {
  /* Fresh server instance so the (already-consumed) limiters don't interfere. */
  const fresh = await bootServer("rate-limit-suite", { disableRateLimit: false });
  try {
    const base = { email: "rate@example.com", password: "nopeNOPE1" };
    let status = 0;
    let got429 = false;
    for (let i = 0; i < 12; i++) {
      const res = await fresh.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(base)
      });
      status = res.status;
      if (status === 429) { got429 = true; break; }
      assert.strictEqual(status, 401, "failed attempts should be 401 before lockout");
    }
    assert.strictEqual(got429, true, "expected a 429 after repeated failures");
    const body = await fresh.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(base)
    }).then((r) => r.json());
    assert.strictEqual(body.error.code, "RATE_LIMITED");
  } finally {
    await fresh.close();
  }
});

test("rate limit: successful logins are NOT counted toward failure lockout", async () => {
  const fresh = await bootServer("rate-ok-suite", { disableRateLimit: false });
  try {
    const reg = await fresh.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Ok User", email: "ok@example.com", password: PASSWORD })
    });
    assert.strictEqual(reg.status, 201);
    for (let i = 0; i < 12; i++) {
      const res = await fresh.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "ok@example.com", password: PASSWORD })
      });
      assert.strictEqual(res.status, 200);
    }
  } finally {
    await fresh.close();
  }
});

test("rate limit: registration endpoint responds 429 when flooded", async () => {
  const fresh = await bootServer("rate-reg-suite", { disableRateLimit: false });
  try {
    let got429 = false;
    for (let i = 0; i < 25; i++) {
      const res = await fresh.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Flood " + i, email: "flood" + i + "@example.com", password: PASSWORD })
      });
      if (res.status === 429) { got429 = true; break; }
      assert.ok(res.status === 201 || res.status === 409, "unexpected status " + res.status);
    }
    assert.strictEqual(got429, true, "registration should be rate limited");
  } finally {
    await fresh.close();
  }
});

test("session cookie is set with Secure flag only in production", async () => {
  /* This suite runs in development mode: Secure must be absent. */
  const res = await api.request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Cookie Check", email: "cookie-check@example.com", password: PASSWORD })
  });
  const cookie = (res.headers.getSetCookie ? res.headers.getSetCookie()[0] : refHeadersCookie(res)) + "";
  assert.ok(!/Secure/i.test(cookie), "Secure flag must not be set in development: " + cookie);
  assert.match(cookie, /HttpOnly/i);
  api.clearJar();
});

function refHeadersCookie(res) {
  return res.headers.get("set-cookie") || "";
}