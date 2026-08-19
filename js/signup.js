/* ==========================================================================
   WebGrowth AI — Sign Up Page Scripts
   Real registration API (js/config.js -> backend). Mirrors the Sign In page
   UX: inline validation, loading/success/failure button states.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var API_BASE = (window.WGA_CONFIG && window.WGA_CONFIG.apiBase) || "";

  /* ------------------------------------------------------------------------
     1. Helpers & state
      ------------------------------------------------------------------------ */
  var form = document.getElementById("signupForm");
  var nameInput = document.getElementById("name");
  var emailInput = document.getElementById("email");
  var passwordInput = document.getElementById("password");
  var confirmInput = document.getElementById("confirm");
  var togglePass = document.getElementById("togglePass");
  var signUpBtn = document.getElementById("signUpBtn");
  var formBanner = document.getElementById("formBanner");
  var nameError = document.getElementById("nameError");
  var emailError = document.getElementById("emailError");
  var passwordError = document.getElementById("passwordError");
  var confirmError = document.getElementById("confirmError");
  var successOverlay = document.getElementById("successOverlay");
  var submitting = false;

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var MIN_PASSWORD = 8;
  var PASSWORD_RE = /^(?=.*[a-zA-Z])(?=.*[0-9]).{8,}$/;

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

  function showBanner(message) {
    formBanner.textContent = message;
    formBanner.className = "form-banner";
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
  function validateName() {
    var value = nameInput.value.trim();
    if (!value) return setError(nameInput, nameError, "Please enter your name.");
    if (value.length > 100) return setError(nameInput, nameError, "Name must be 100 characters or fewer.");
    setValid(nameInput);
    setError(nameInput, nameError, "");
    return true;
  }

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
    if (!value) return setError(passwordInput, passwordError, "Please create a password.");
    if (!PASSWORD_RE.test(value)) {
      return setError(passwordInput, passwordError, "Password must be at least " + MIN_PASSWORD + " characters with a letter and a number.");
    }
    setValid(passwordInput);
    setError(passwordInput, passwordError, "");
    return true;
  }

  function validateConfirm() {
    if (!confirmInput.value) return setError(confirmInput, confirmError, "Please confirm your password.");
    if (confirmInput.value !== passwordInput.value) return setError(confirmInput, confirmError, "Passwords do not match.");
    setValid(confirmInput);
    setError(confirmInput, confirmError, "");
    return true;
  }

  nameInput.addEventListener("blur", validateName);
  emailInput.addEventListener("blur", validateEmail);
  passwordInput.addEventListener("blur", validatePassword);
  confirmInput.addEventListener("blur", validateConfirm);

  [nameInput, emailInput, passwordInput, confirmInput].forEach(function (input) {
    input.addEventListener("input", function () {
      if (input.getAttribute("aria-invalid") === "true") {
        if (input === nameInput) validateName();
        else if (input === emailInput) validateEmail();
        else if (input === passwordInput) validatePassword();
        else validateConfirm();
      }
    });
  });

  /* ------------------------------------------------------------------------
     4. Submit flow — real registration API
     ------------------------------------------------------------------------ */
  function handleRegister(credentials) {
    return fetch(API_BASE + "/api/auth/register", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: credentials.name,
        email: credentials.email,
        password: credentials.password
      })
    }).then(function (response) {
      return response.json().catch(function () { return null; }).then(function (body) {
        if (!response.ok || !body || body.success !== true) {
          var err = new Error("registration_failed");
          err.status = response.status;
          err.code = body && body.error ? body.error.code : null;
          err.serverMessage = body && body.error ? body.error.message : "";
          throw err;
        }
        return { user: body.data.user };
      });
    });
  }

  function handleSubmitError(err) {
    if (err.code) {
      if (err.code === "EMAIL_EXISTS") showBanner(err.serverMessage || "An account with this email already exists.");
      else if (err.code === "VALIDATION_ERROR") showBanner(err.serverMessage || "Please review the highlighted fields and try again.");
      else if (err.code === "RATE_LIMITED") showBanner("Too many registration attempts. Please try again later.");
      else showBanner(err.serverMessage || "Unable to create your account. Please try again.");
    } else if (!err.status) {
      showBanner("Unable to reach the server. Please check your connection and try again.");
    } else {
      showBanner("Something went wrong on our side. Please try again shortly.");
    }
  }

  function setButtonState(state) {
    signUpBtn.classList.toggle("is-loading", state === "loading");
    signUpBtn.classList.toggle("is-success", state === "success");
    var label = signUpBtn.querySelector(".btn-label");
    if (state === "loading") label.textContent = "Creating Account...";
    else if (state === "success") label.textContent = "Account Created ✓";
    else label.textContent = "Create Account →";
    signUpBtn.disabled = !!state;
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
    var ok = [validateName(), validateEmail(), validatePassword(), validateConfirm()].indexOf(false) === -1;
    if (!ok) return;

    submitting = true;
    setButtonState("loading");

    handleRegister({
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      password: passwordInput.value
    })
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
        handleSubmitError(err);
      });
  });

  /* ------------------------------------------------------------------------
     5. Secondary links
      ------------------------------------------------------------------------ */
  document.getElementById("signInLink").addEventListener("click", function () {
    window.location.href = "signin.html";
  });

  document.getElementById("googleBtn").addEventListener("click", function () {
    hideBanner();
    showBanner("Google sign-in is coming soon. Use email and password for now.");
  });

  document.getElementById("privacyLink").addEventListener("click", function (e) {
    e.preventDefault();
    showBanner("Privacy policy coming soon.");
  });

  document.getElementById("termsLink").addEventListener("click", function (e) {
    e.preventDefault();
    showBanner("Terms of service coming soon.");
  });
})();