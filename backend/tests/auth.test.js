/* ==========================================================================
   WebGrowth AI — Authentication API tests (node:test + real HTTP)
   Covers happy paths AND failure paths: validation, duplicates, credentials,
   sessions, expiration, logout, protected routes, leaks.
   ========================================================================== */
"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { bootServer } = require("./helpers");

const PASSWORD = "SecretPass123";

let api; // shared instance; rate limiting disabled, validated separately

before(async () => {
  api = await bootServer("auth-suite", { disableRateLimit: true });
});

after(async () => {
  if (api) await api.close();
});

function json(headers) {
  return Object.assign({ "Content-Type": "application/json" }, headers || {});
}

async function register(srv, body) {
  return srv.request("/api/auth/register", { method: "POST", headers: json(), body: JSON.stringify(body) });
}

async function login(srv, body) {
  return srv.request("/api/auth/login", { method: "POST", headers: json(), body: JSON.stringify(body) });
}

/* ---------------- Registration ---------------- */

test("register: success returns 201, safe user and a session cookie", async () => {
  const res = await register(api, { name: "Alice Example", email: "alice@example.com", password: PASSWORD });
  assert.strictEqual(res.status, 201);
  const body = await res.json();
  assert.strictEqual(body.success, true);
  assert.strictEqual(body.data.user.name, "Alice Example");
  assert.strictEqual(body.data.user.email, "alice@example.com");
  assert.strictEqual(body.data.user.role, "user");
  assert.strictEqual(body.data.user.is_verified, true);
  assert.ok(body.data.user.id);
  assert.ok(api.jarSize() >= 1, "session cookie should be set after registration");
});

test("register: response never contains password fields", async () => {
  const res = await register(api, { name: "No Leak", email: "noleak@example.com", password: PASSWORD });
  const text = await res.text();
  assert.ok(
    !/password|hash|secret/i.test(text),
    "response leaked a sensitive keyword"
  );
});

test("register: name is required", async () => {
  const res = await register(api, { email: "x@example.com", password: PASSWORD });
  assert.strictEqual(res.status, 422);
  const body = await res.json();
  assert.strictEqual(body.success, false);
  assert.strictEqual(body.error.code, "VALIDATION_ERROR");
  assert.ok(body.error.message.includes("Name is required"));
});

test("register: invalid email rejected", async () => {
  const res = await register(api, { name: "Bad Email", email: "not-an-email", password: PASSWORD });
  assert.strictEqual(res.status, 422);
  assert.ok((await res.json()).error.message.includes("valid email"));
});

test("register: weak password rejected (too short / no letter / no number)", async () => {
  const short = await register(api, { name: "Weak", email: "weak1@example.com", password: "abc123" });
  assert.strictEqual(short.status, 422);
  const noLetter = await register(api, { name: "Weak", email: "weak2@example.com", password: "12345678" });
  assert.strictEqual(noLetter.status, 422);
  assert.ok((await noLetter.json()).error.message.includes("letter"));
  const noNumber = await register(api, { name: "Weak", email: "weak3@example.com", password: "abcdefgh" });
  assert.strictEqual(noNumber.status, 422);
  assert.ok((await noNumber.json()).error.message.includes("number"));
});

test("register: oversized name / password rejected", async () => {
  const longName = await register(api, { name: "A".repeat(101), email: "long1@example.com", password: PASSWORD });
  assert.strictEqual(longName.status, 422);
  const longPass = await register(api, { name: "LongPass", email: "long2@example.com", password: "a".repeat(129) });
  assert.strictEqual(longPass.status, 422);
});

test("register: duplicate email returns 409 (case-insensitive)", async () => {
  const res = await register(api, { name: "Dup One", email: "duplicate@example.com", password: PASSWORD });
  assert.strictEqual(res.status, 201);
  const dup = await register(api, { name: "Dup Two", email: "DUPLICATE@example.com", password: PASSWORD });
  assert.strictEqual(dup.status, 409);
  const body = await dup.json();
  assert.strictEqual(body.success, false);
  assert.strictEqual(body.error.code, "EMAIL_EXISTS");
});

test("register: name is trimmed and email normalized to lowercase", async () => {
  const res = await register(api, { name: "  Trim Me  ", email: "Trim.Case@Example.com", password: PASSWORD });
  assert.strictEqual(res.status, 201);
  const body = await res.json();
  assert.strictEqual(body.data.user.name, "Trim Me");
  assert.strictEqual(body.data.user.email, "trim.case@example.com");
  api.clearJar();
});

/* ---------------- Login ---------------- */

test("login: success returns 200, user data and a session cookie", async () => {
  api.clearJar();
  const res = await login(api, { email: "alice@example.com", password: PASSWORD });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.success, true);
  assert.strictEqual(body.data.user.email, "alice@example.com");
  assert.ok(api.jarSize() >= 1);
});

test("login: email matching is case-insensitive", async () => {
  api.clearJar();
  const res = await login(api, { email: "ALICE@EXAMPLE.COM", password: PASSWORD });
  assert.strictEqual(res.status, 200);
});

test("login: wrong password returns generic 401", async () => {
  api.clearJar();
  const res = await login(api, { email: "alice@example.com", password: "WrongPass999" });
  assert.strictEqual(res.status, 401);
  const body = await res.json();
  assert.strictEqual(body.error.code, "INVALID_CREDENTIALS");
  assert.strictEqual(body.error.message, "Invalid email or password.");
});

test("login: unknown email returns the SAME generic 401 (no enumeration)", async () => {
  api.clearJar();
  const res = await login(api, { email: "nobody@example.com", password: "WrongPass999" });
  assert.strictEqual(res.status, 401);
  const body = await res.json();
  assert.strictEqual(body.error.message, "Invalid email or password.");
});

test("login: missing/empty fields rejected with 422", async () => {
  const noEmail = await login(api, { password: PASSWORD });
  assert.strictEqual(noEmail.status, 422);
  const noPass = await login(api, { email: "alice@example.com" });
  assert.strictEqual(noPass.status, 422);
  const empty = await login(api, { email: "", password: "" });
  assert.strictEqual(empty.status, 422);
});

test("login: remember=false gives short-lived cookie, remember=true long-lived", async () => {
  api.clearJar();
  let res = await login(api, { email: "alice@example.com", password: PASSWORD, remember: false });
  const shortCookie = (res.headers.getSetCookie ? res.headers.getSetCookie()[0] : res.headers.get("set-cookie") || "").toString();
  assert.ok(shortCookie.includes("Max-Age=86400") || shortCookie.includes("max-age=86400"), "24h cookie expected: " + shortCookie);
  api.clearJar();
  res = await login(api, { email: "alice@example.com", password: PASSWORD, remember: true });
  const longCookie = (res.headers.getSetCookie ? res.headers.getSetCookie()[0] : res.headers.get("set-cookie") || "").toString();
  assert.ok(new RegExp("Max-Age=2592000|max-age=2592000").test(longCookie), "30d cookie expected: " + longCookie);
  api.clearJar();
});

test("login: session cookie is HttpOnly + SameSite=Lax", async () => {
  api.clearJar();
  const res = await login(api, { email: "alice@example.com", password: PASSWORD });
  const cookie = (res.headers.getSetCookie ? res.headers.getSetCookie()[0] : res.headers.get("set-cookie") || "").toString();
  assert.ok(/HttpOnly/i.test(cookie), "cookie must be HttpOnly: " + cookie);
  assert.ok(/SameSite=Lax/i.test(cookie), "cookie must be SameSite=Lax: " + cookie);
});

/* ---------------- Session & /me ---------------- */

test("me: authenticated session returns current user", async () => {
  api.clearJar();
  await login(api, { email: "alice@example.com", password: PASSWORD });
  const res = await api.request("/api/auth/me");
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.success, true);
  assert.strictEqual(body.data.user.email, "alice@example.com");
  assert.strictEqual(body.data.user.role, "user");
  assert.strictEqual(body.data.user.is_verified, true);
  assert.ok(!body.data.user.password_hash);
});

test("me: no session returns 401", async () => {
  api.clearJar();
  const res = await api.request("/api/auth/me");
  assert.strictEqual(res.status, 401);
  const body = await res.json();
  assert.strictEqual(body.error.code, "UNAUTHENTICATED");
});

test("me: invalid session token returns 401", async () => {
  api.clearJar();
  const res = await api.request("/api/auth/me", {
    headers: { cookie: "wga_session=" + "f".repeat(64) }
  });
  assert.strictEqual(res.status, 401);
});

test("me: garbage cookie value returns 401 (rejected by token format check)", async () => {
  api.clearJar();
  const res = await api.request("/api/auth/me", {
    headers: { cookie: "wga_session=<script>alert(1)</script>" }
  });
  assert.strictEqual(res.status, 401);
});

test("me: expired session returns 401 and deletes the session", async () => {
  api.clearJar();
  const res = await login(api, { email: "alice@example.com", password: PASSWORD });
  assert.strictEqual(res.status, 200);

  /* Manufacture an expired session directly in the database. */
  const { getDatabase } = require("../src/database/connection");
  const users = require("../src/models/users");
  const sessions = require("../src/models/sessions");
  const db = getDatabase();
  const user = users.findByEmail("alice@example.com");
  const expiredId = sessions.generateToken();
  db.prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .run(expiredId, user.id, new Date(Date.now() - 1000).toISOString(), new Date().toISOString());

  const me = await api.request("/api/auth/me", { headers: { cookie: "wga_session=" + expiredId } });
  assert.strictEqual(me.status, 401);
  const stillThere = db.prepare("SELECT id FROM sessions WHERE id = ?").get(expiredId);
  assert.strictEqual(stillThere, undefined, "expired session should be cleaned up");
  api.clearJar();
});

/* ---------------- Logout ---------------- */

test("logout: invalidates session — /me 401 afterwards", async () => {
  api.clearJar();
  await login(api, { email: "alice@example.com", password: PASSWORD });
  const res = await api.request("/api/auth/logout", { method: "POST" });
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).success, true);
  assert.strictEqual(api.jarSize(), 0, "session cookie should be cleared");
  const me = await api.request("/api/auth/me");
  assert.strictEqual(me.status, 401);
});

test("logout: without a session still returns success", async () => {
  api.clearJar();
  const res = await api.request("/api/auth/logout", { method: "POST" });
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).success, true);
});

/* ---------------- Protected route ---------------- */

test("protected: authenticated -> 200 with data", async () => {
  api.clearJar();
  await login(api, { email: "alice@example.com", password: PASSWORD });
  const res = await api.request("/api/auth/protected");
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.success, true);
  assert.ok(body.data.userId);
});

test("protected: unauthenticated -> 401", async () => {
  api.clearJar();
  const res = await api.request("/api/auth/protected");
  assert.strictEqual(res.status, 401);
});

/* ---------------- Request structure ---------------- */

test("malformed JSON body -> 400, safe message", async () => {
  const res = await api.request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json"
  });
  assert.strictEqual(res.status, 400);
  const body = await res.json();
  assert.strictEqual(body.success, false);
  assert.strictEqual(body.error.code, "BAD_REQUEST");
});

test("wrong content type -> 415", async () => {
  const res = await api.request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: "name=x"
  });
  assert.strictEqual(res.status, 415);
});

test("unknown route -> 404 with consistent error shape", async () => {
  const res = await api.request("/api/nope");
  assert.strictEqual(res.status, 404);
  const body = await res.json();
  assert.strictEqual(body.success, false);
  assert.strictEqual(body.error.code, "NOT_FOUND");
});

/* ---------------- Error shape consistency ---------------- */

test("every error response uses the {success:false, error:{code,message}} shape", async () => {
  const cases = [];
  api.clearJar();
  cases.push(await api.request("/api/auth/me"));                       // 401
  cases.push(await register(api, { email: "bad@", password: "x" }));   // 422
  cases.push(await api.request("/api/nope"));                          // 404
  cases.push(await api.request("/api/auth/login", {                    // 400
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{{"
  }));
  for (const res of cases) {
    const body = await res.json();
    assert.strictEqual(body.success, false);
    assert.ok(body.error && typeof body.error.code === "string");
    assert.ok(body.error && typeof body.error.message === "string");
    assert.ok(!body.error.stack, "no stack traces in error payloads");
  }
});