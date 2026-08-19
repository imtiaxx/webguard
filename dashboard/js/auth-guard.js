/* ==========================================================================
   WebGrowth AI — Dashboard Authentication Guard
   Verifies the session on load. Redirects unauthenticated visitors to the
   sign-in page; falls back to demo mode when the API is unreachable.
   Exposes window.WGA_LOGOUT for the app's logout buttons.
   ========================================================================== */
(function () {
  "use strict";

  var API_BASE = (window.WGA_CONFIG && window.WGA_CONFIG.apiBase) || "";

  function initialsFor(name) {
    var parts = String(name || "").trim().replace(/\s+/g, " ").split(" ");
    if (!parts[0]) return "U";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function applyUser(user) {
    var initials = initialsFor(user.name);
    document.querySelectorAll("[class*='user-avatar']").forEach(function (el) {
      el.textContent = initials;
    });

    var nameEl = document.getElementById("userMenuName");
    var emailEl = document.getElementById("userMenuEmail");
    if (nameEl) nameEl.textContent = user.name;
    if (emailEl) emailEl.textContent = user.email;
  }

  function requestMe() {
    return fetch(API_BASE + "/api/auth/me", {
      credentials: "include",
      headers: { "Accept": "application/json" }
    }).then(function (response) {
      return response.json().catch(function () { return null; }).then(function (body) {
        if (!response.ok || !body || body.success !== true) {
          var err = new Error("not_authenticated");
          err.status = response.status;
          throw err;
        }
        return body.data.user;
      });
    });
  }

  function goToSignin() {
    var next = encodeURIComponent("dashboard/index.html");
    window.location.replace("../signin.html?next=" + next);
  }

  function demoFallback() {
    var badge = document.querySelector(".brand-badge");
    if (badge && badge.textContent.indexOf("Demo") === -1) badge.textContent = "Demo";
  }

  /* On load: real user if authenticated, else redirect when the server
     confirms 401, else stay in demo mode (API not running in dev). */
  requestMe()
    .then(function (user) {
      document.body.setAttribute("data-auth", "user");
      applyUser(user);
    })
    .catch(function (err) {
      if (err.status === 401) {
        goToSignin();
      } else {
        document.body.setAttribute("data-auth", "demo");
        demoFallback();
      }
    });

  /* Logout hook the app's confirm dialogs call. */
  window.WGA_LOGOUT = function () {
    fetch(API_BASE + "/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "Accept": "application/json" }
    }).catch(function () { /* session cookie may already be gone */ })
      .then(function () {
        window.location.replace("../signin.html");
      });
  };
})();