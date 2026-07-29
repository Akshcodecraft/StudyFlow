/* ==========================================================================
   login.js — Sign In page behavior
   Handles: live clock, random quote, dark mode (persisted), remember me
   (persisted), floating-label validation, password show/hide, caps-lock
   warning, password strength meter, button ripple, and the loading ->
   success -> redirect flow.
   ========================================================================== */

(() => {
  "use strict";

  /* ------------------------------------------------------------------------
     Small persistence helpers (localStorage can throw in some contexts —
     e.g. private browsing on some browsers — so every call is guarded).
     ------------------------------------------------------------------------ */
  const Store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) {
        console.error(`Store.get failed for "${key}":`, err);
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (err) {
        console.error(`Store.set failed for "${key}":`, err);
      }
    },
    remove(key) {
      try { localStorage.removeItem(key); } catch (err) { console.error(err); }
    },
  };

  const THEME_KEY = "studyflow-login-theme";
  const REMEMBER_KEY = "studyflow-login-remember";
  const SESSION_KEY = "studyflow-session";

  /* ------------------------------------------------------------------------
     Session helpers — shared with the dashboard (js/app.js) via the same
     localStorage key, so the two pages act as one connected app.
     ------------------------------------------------------------------------ */
  function deriveNameFromEmail(email) {
    const base = email.split("@")[0] || "Student";
    return base
      .replace(/[._]+/g, " ")
      .split(" ")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ") || "Student";
  }

  function createSession(email) {
    Store.set(SESSION_KEY, {
      email,
      name: deriveNameFromEmail(email),
      loginAt: Date.now(),
    });
  }

  /* If a session already exists, skip the login form entirely and go
     straight to the dashboard — no reason to make a signed-in user log in
     again. */
  function redirectIfAlreadySignedIn() {
    const session = Store.get(SESSION_KEY, null);
    if (session && session.email) {
      window.location.replace("dashboard.html");
      return true;
    }
    return false;
  }

  /* ------------------------------------------------------------------------
     Motivational quotes — a new random one each page refresh.
     ------------------------------------------------------------------------ */
  const QUOTES = [
    "Small steps, every day.",
    "Discipline beats motivation.",
    "Focus on progress, not perfection.",
    "The expert was once a beginner.",
    "Consistency compounds.",
    "Study smart, rest well.",
    "Done is better than perfect.",
    "Your future self is watching.",
    "One task at a time.",
    "Effort today, ease tomorrow.",
  ];

  function setRandomQuote() {
    const quoteEl = document.getElementById("quote-text");
    if (!quoteEl) return;
    const pick = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    quoteEl.textContent = pick;
  }

  /* ------------------------------------------------------------------------
     Live clock in the top-right corner.
     ------------------------------------------------------------------------ */
  function tickClock() {
    const clockEl = document.getElementById("live-clock");
    if (!clockEl) return;
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString(undefined, { hour12: true });
    clockEl.setAttribute("datetime", now.toISOString());
  }

  /* ------------------------------------------------------------------------
     Dark mode toggle with saved preference.
     ------------------------------------------------------------------------ */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const btn = document.getElementById("theme-toggle");
    const icon = btn.querySelector("i");
    icon.className = theme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon";
    btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
  }

  function initTheme() {
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const saved = Store.get(THEME_KEY, prefersDark ? "dark" : "light");
    applyTheme(saved);

    document.getElementById("theme-toggle").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      Store.set(THEME_KEY, next);
    });
  }

  /* ------------------------------------------------------------------------
     Remember me — persists (locally, front-end only) the last email used
     so it can be restored and the checkbox pre-checked next visit.
     ------------------------------------------------------------------------ */
  function initRememberMe() {
    const emailInput = document.getElementById("email");
    const rememberBox = document.getElementById("remember-me");
    const saved = Store.get(REMEMBER_KEY, null);

    if (saved && saved.email) {
      emailInput.value = saved.email;
      rememberBox.checked = true;
    }
  }

  function persistRememberMe() {
    const emailInput = document.getElementById("email");
    const rememberBox = document.getElementById("remember-me");
    if (rememberBox.checked) {
      Store.set(REMEMBER_KEY, { email: emailInput.value.trim() });
    } else {
      Store.remove(REMEMBER_KEY);
    }
  }

  /* ------------------------------------------------------------------------
     Validation helpers
     ------------------------------------------------------------------------ */
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setFieldState(groupEl, errorEl, state, message) {
    groupEl.classList.remove("valid", "invalid", "shake");
    if (state === "valid") {
      groupEl.classList.add("valid");
      errorEl.textContent = "";
    } else if (state === "invalid") {
      groupEl.classList.add("invalid");
      errorEl.textContent = message || "";
      // restart the shake animation
      void groupEl.offsetWidth;
      groupEl.classList.add("shake");
    } else {
      errorEl.textContent = "";
    }
  }

  function validateEmail(showErrors) {
    const input = document.getElementById("email");
    const group = document.getElementById("email-group");
    const error = document.getElementById("email-error");
    const value = input.value.trim();

    if (value === "") {
      if (showErrors) setFieldState(group, error, "invalid", "Email is required.");
      else group.classList.remove("valid", "invalid");
      return false;
    }
    if (!EMAIL_REGEX.test(value)) {
      if (showErrors) setFieldState(group, error, "invalid", "Please enter a valid email address.");
      return false;
    }
    setFieldState(group, error, "valid");
    return true;
  }

  function validatePassword(showErrors) {
    const input = document.getElementById("password");
    const group = document.getElementById("password-group");
    const error = document.getElementById("password-error");
    const value = input.value;

    if (value === "") {
      if (showErrors) setFieldState(group, error, "invalid", "Password is required.");
      else group.classList.remove("valid", "invalid");
      return false;
    }
    if (value.length < 8) {
      if (showErrors) setFieldState(group, error, "invalid", "Password must be at least 8 characters.");
      return false;
    }
    setFieldState(group, error, "valid");
    return true;
  }

  /* ------------------------------------------------------------------------
     Password show/hide toggle
     ------------------------------------------------------------------------ */
  function initPasswordToggle() {
    const toggleBtn = document.getElementById("toggle-password");
    const input = document.getElementById("password");
    const icon = toggleBtn.querySelector("i");

    toggleBtn.addEventListener("click", () => {
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      icon.className = isHidden ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
      toggleBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
      toggleBtn.setAttribute("aria-pressed", isHidden ? "true" : "false");
      input.focus({ preventScroll: true });
    });
  }

  /* ------------------------------------------------------------------------
     Caps Lock warning
     ------------------------------------------------------------------------ */
  function initCapsLockWarning() {
    const input = document.getElementById("password");
    const warning = document.getElementById("caps-lock-warning");

    const handler = (e) => {
      const isCapsOn = typeof e.getModifierState === "function" && e.getModifierState("CapsLock");
      warning.hidden = !isCapsOn;
    };

    input.addEventListener("keyup", handler);
    input.addEventListener("keydown", handler);
    input.addEventListener("blur", () => { warning.hidden = true; });
  }

  /* ------------------------------------------------------------------------
     Password strength meter — scores length + character variety.
     ------------------------------------------------------------------------ */
  function scorePassword(value) {
    if (!value) return 0;
    let score = 0;
    if (value.length >= 8) score += 1;
    if (value.length >= 12) score += 1;
    if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
    if (/\d/.test(value)) score += 1;
    if (/[^A-Za-z0-9]/.test(value)) score += 1;
    return score; // 0–5
  }

  function initPasswordStrength() {
    const input = document.getElementById("password");
    const wrap = document.getElementById("password-strength");
    const fill = document.getElementById("strength-fill");
    const label = document.getElementById("strength-label");

    input.addEventListener("input", () => {
      const value = input.value;
      if (!value) {
        wrap.hidden = true;
        return;
      }
      wrap.hidden = false;

      const score = scorePassword(value);
      let pct, text, color;
      if (score <= 2) {
        pct = 33; text = "Weak"; color = "var(--error)";
      } else if (score <= 3) {
        pct = 66; text = "Medium"; color = "#F59E0B";
      } else {
        pct = 100; text = "Strong"; color = "var(--success)";
      }
      fill.style.width = pct + "%";
      fill.style.background = color;
      label.textContent = text;
      label.style.color = color;
    });
  }

  /* ------------------------------------------------------------------------
     Button ripple effect (works for any element with class "rippleable")
     ------------------------------------------------------------------------ */
  function attachRipple(button) {
    button.addEventListener("click", (e) => {
      const rect = button.getBoundingClientRect();
      const ripple = document.createElement("span");
      const size = Math.max(rect.width, rect.height);
      ripple.className = "ripple";
      ripple.style.width = ripple.style.height = size + "px";
      ripple.style.left = (e.clientX - rect.left - size / 2) + "px";
      ripple.style.top = (e.clientY - rect.top - size / 2) + "px";
      button.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove());
    });
  }

  /* ------------------------------------------------------------------------
     Google button (UI only — no real auth)
     ------------------------------------------------------------------------ */
  function initGoogleButton() {
    const btn = document.getElementById("google-btn");
    attachRipple(btn);
    btn.addEventListener("click", () => {
      btn.disabled = true;
      const original = btn.innerHTML;
      btn.innerHTML = `<span class="btn-spinner" style="border-top-color:var(--primary);border-color:rgba(37,99,235,0.25);border-top-color:var(--primary);"></span> Connecting…`;
      setTimeout(() => {
        btn.disabled = false;
        btn.innerHTML = original;
        alert("This is a UI-only demo — Google Sign-In isn't connected to a backend.");
      }, 900);
    });
  }

  /* ------------------------------------------------------------------------
     Form submit: validate -> loading spinner -> success message -> redirect
     ------------------------------------------------------------------------ */
  function initFormSubmit() {
    const form = document.getElementById("login-form");
    const signinBtn = document.getElementById("signin-btn");
    const spinner = document.getElementById("btn-spinner");
    const btnText = signinBtn.querySelector(".btn-text");
    const successMsg = document.getElementById("form-success");
    const overlay = document.getElementById("redirect-overlay");

    attachRipple(signinBtn);

    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const emailOk = validateEmail(true);
      const passOk = validatePassword(true);

      if (!emailOk || !passOk) {
        // Focus the first invalid field for keyboard/screen-reader users
        const firstInvalid = !emailOk ? document.getElementById("email") : document.getElementById("password");
        firstInvalid.focus();
        return;
      }

      persistRememberMe();
      createSession(document.getElementById("email").value.trim());

      // Enter loading state
      signinBtn.disabled = true;
      spinner.hidden = false;
      btnText.textContent = "Signing in…";
      successMsg.hidden = true;

      // Simulate an authentication request (front-end only — no backend)
      setTimeout(() => {
        spinner.hidden = true;
        btnText.textContent = "Sign In";
        successMsg.hidden = false;

        // Smooth page transition, then redirect
        setTimeout(() => {
          overlay.classList.add("active");
          setTimeout(() => {
            window.location.href = "dashboard.html";
          }, 500);
        }, 700);
      }, 1200);
    });

    // Live (on-blur) validation as the person fills the form, without being
    // aggressive while they're still typing their first keystrokes.
    document.getElementById("email").addEventListener("blur", () => validateEmail(true));
    document.getElementById("password").addEventListener("blur", () => validatePassword(true));

    document.getElementById("email").addEventListener("input", () => {
      if (document.getElementById("email-group").classList.contains("invalid")) validateEmail(true);
    });
    document.getElementById("password").addEventListener("input", () => {
      if (document.getElementById("password-group").classList.contains("invalid")) validatePassword(true);
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  function init() {
    if (redirectIfAlreadySignedIn()) return;

    initTheme();
    initRememberMe();
    setRandomQuote();
    tickClock();
    setInterval(tickClock, 1000);

    initPasswordToggle();
    initCapsLockWarning();
    initPasswordStrength();
    initGoogleButton();
    initFormSubmit();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
