/* ==========================================================================
   WebGrowth AI — Sign In Page Scripts
   Modules:
   1. Helpers & state
   2. Password visibility toggle
   3. Validation
   4. Submit flow (real auth API via handleLogin)
   5. Secondary links
   6. Init
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var API_BASE = (window.WGA_CONFIG && window.WGA_CONFIG.apiBase) || "";

  /* ------------------------------------------------------------------------
     1. Helpers & state
      ------------------------------------------------------------------------ */
  var form = document.getElementById("signinForm");
  var emailInput = document.getElementById("email");
  var passwordInput = document.getElementById("password");
  var togglePass = document.getElementById("togglePass");
  var signInBtn = document.getElementById("signInBtn");
  var formBanner = document.getElementById("formBanner");
  var emailError = document.getElementById("emailError");
  var passwordError = document.getElementById("passwordError");
  var successOverlay = document.getElementById("successOverlay");
  var submitting = false;

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var MIN_PASSWORD = 8;

  var ERROR_MESSAGES = {
    INVALID_CREDENTIALS: "Invalid email or password.",
    UNAUTHENTICATED: "Your session is no longer valid. Please sign in again.",
    RATE_LIMITED: "Too many sign-in attempts. Please try again in a few minutes.",
    VALIDATION_ERROR: "Please check your email and password and try again.",
    SERVER: "Something went wrong on our side. Please try again shortly."
  };

  function setError(input, errorEl, message) {
    if (message) {
      errorEl.textContent = message;
      errorEl.classList.add("visible");
      input.classList.add("is-invalid");
      input.classList.remove("is-valid");
      input.setAttribute("aria-invalid", "true");
    } else {
      errorEl.textContent = "";
      errorEl.classList.remove("visible");
      input.classList.remove("is-invalid");
      input.removeAttribute("aria-invalid");
    }
  }

  function setValid(input) {
    input.classList.add("is-valid");
    input.classList.remove("is-invalid");
    input.removeAttribute("aria-invalid");
  }

  function showBanner(message, tone) {
    formBanner.textContent = message;
    formBanner.className = "form-banner" + (tone === "info" ? " info" : "");
    formBanner.hidden = false;
  }

  function hideBanner() {
    formBanner.hidden = true;
    formBanner.textContent = "";
  }

  /* ------------------------------------------------------------------------
     2. Password visibility toggle
      ------------------------------------------------------------------------ */
  togglePass.addEventListener("click", function () {
    var visible = togglePass.getAttribute("aria-pressed") === "true";
    togglePass.setAttribute("aria-pressed", visible ? "false" : "true");
    togglePass.setAttribute("aria-label", visible ? "Show password" : "Hide password");
    passwordInput.type = visible ? "password" : "text";
    passwordInput.focus();
  });

  /* ------------------------------------------------------------------------
     3. Validation
      ------------------------------------------------------------------------ */
  function validateEmail() {
    var value = emailInput.value.trim();
    if (!value) return setError(emailInput, emailError, "Please enter your email address.");
    if (!EMAIL_RE.test(value)) return setError(emailInput, emailError, "Please enter a valid email address.");
    setValid(emailInput);
    setError(emailInput, emailError, "");
    return true;
  }

  function validatePassword() {
    var value = passwordInput.value;
    if (!value) return setError(passwordInput, passwordError, "Please enter your password.");
    if (value.length < MIN_PASSWORD) return setError(passwordInput, passwordError, "Password must be at least " + MIN_PASSWORD + " characters.");
    setValid(passwordInput);
    setError(passwordInput, passwordError, "");
    return true;
  }

  emailInput.addEventListener("blur", validateEmail);
  emailInput.addEventListener("input", function () {
    if (emailInput.getAttribute("aria-invalid") === "true") validateEmail();
  });

  passwordInput.addEventListener("blur", validatePassword);
  passwordInput.addEventListener("input", function () {
    if (passwordInput.getAttribute("aria-invalid") === "true") validatePassword();
  });

  /* ------------------------------------------------------------------------
     4. Submit flow — real authentication API
     ------------------------------------------------------------------------ */
  function handleLogin(credentials) {
    return fetch(API_BASE + "/api/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: credentials.email,
        password: credentials.password,
        remember: !!credentials.remember
      })
    }).then(function (response) {
      return response.json().catch(function () { return null; }).then(function (body) {
        if (!response.ok || !body || body.success !== true) {
          var err = new Error("authentication_failed");
          err.status = response.status;
          err.code = body && body.error ? body.error.code : null;
          err.serverMessage = body && body.error ? body.error.message : "";
          throw err;
        }
        return { user: body.data.user };
      });
    });
  }

  function handleAuthError(err) {
    var message = ERROR_MESSAGES.SERVER;
    if (err.code && ERROR_MESSAGES[err.code]) message = ERROR_MESSAGES[err.code];
    else if (!err.status) message = "Unable to reach the server. Please check your connection and try again.";
    showBanner(message);
    passwordInput.value = "";
    passwordInput.focus();
  }

  function setButtonState(state) {
    signInBtn.classList.toggle("is-loading", state === "loading");
    signInBtn.classList.toggle("is-success", state === "success");
    var label = signInBtn.querySelector(".btn-label");
    if (state === "loading") label.textContent = "Signing In...";
    else if (state === "success") label.textContent = "Signed In ✓";
    else label.textContent = "Sign In →";
    signInBtn.disabled = !!state;
  }

  function showSuccess() {
    successOverlay.hidden = false;
    if (reduceMotion) {
      window.location.href = "dashboard/index.html";
      return;
    }
    setTimeout(function () {
      window.location.href = "dashboard/index.html";
    }, 1200);
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (submitting) return;

    hideBanner();
    var emailOk = validateEmail();
    var passOk = validatePassword();
    if (!emailOk || !passOk) {
      (emailOk ? passwordInput : emailInput).focus();
      return;
    }

    submitting = true;
    setButtonState("loading");

    var email = emailInput.value.trim();
    var remember = document.getElementById("remember").checked;
    if (remember) localStorage.setItem("wga_remembered_email", email);
    else localStorage.removeItem("wga_remembered_email");

    handleLogin({ email: email, password: passwordInput.value, remember: remember })
      .then(function () {
        setButtonState("success");
        setTimeout(function () {
          submitting = false;
          showSuccess();
        }, reduceMotion ? 300 : 900);
      })
      .catch(function (err) {
        submitting = false;
        setButtonState("");
        handleAuthError(err);
      });
  });

  /* ------------------------------------------------------------------------
     5. Secondary links
      ------------------------------------------------------------------------ */
  document.getElementById("forgotLink").addEventListener("click", function () {
    hideBanner();
    showBanner("Password reset is not available yet. Contact support for help.", "info");
  });

  document.getElementById("googleBtn").addEventListener("click", function () {
    hideBanner();
    showBanner("Google sign-in is coming soon. Use email and password for now.", "info");
  });

  document.getElementById("createLink").addEventListener("click", function () {
    window.location.href = "signup.html";
  });

  document.getElementById("privacyLink").addEventListener("click", function (e) {
    e.preventDefault();
    showBanner("Privacy policy coming soon.", "info");
  });

  document.getElementById("termsLink").addEventListener("click", function (e) {
    e.preventDefault();
    showBanner("Terms of service coming soon.", "info");
  });

  /* ------------------------------------------------------------------------
     6. Init
      ------------------------------------------------------------------------ */
  if (localStorage.getItem("wga_remembered_email")) {
    emailInput.value = localStorage.getItem("wga_remembered_email");
  }
})();