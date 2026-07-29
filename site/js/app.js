/* ==========================================================================
   app.js — Application shell controller
   Bootstraps all feature modules and owns cross-cutting concerns: page
   routing, theme, live clock, greeting/quotes, toasts, confirm dialog,
   sidebar drawer, study resources, and the settings page.
   ========================================================================== */

/* --------------------------------------------------------------------------
   Icons — small shared SVG snippets used by task.js / notes.js / cgpa.js /
   calendar.js for edit, delete and check-mark controls. Declared globally
   (not inside the App closure) so any module can reference `Icons.x` inside
   the innerHTML it builds at render time.
   -------------------------------------------------------------------------- */
const Icons = {
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4.5l5 5L8 21H3v-5.5Z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7M6.5 7 7.3 19.5A1.5 1.5 0 0 0 8.8 21h6.4a1.5 1.5 0 0 0 1.5-1.5L17.5 7"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
};

const App = (() => {
  const THEME_KEY = "theme";
  const SESSION_KEY = "studyflow-session";

  /** Read the session written by the login page (js/login.js). */
  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.error("Reading session failed:", err);
      return null;
    }
  }

  /** Get 1-2 initials from a display name, e.g. "Akshaya Kumar" -> "AK". */
  function initialsFrom(name) {
    if (!name) return "S";
    const parts = name.trim().split(/\s+/);
    const first = parts[0]?.[0] || "";
    const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
    return (first + last).toUpperCase() || "S";
  }
  const PAGE_TITLES = {
    dashboard: ["Dashboard", "Welcome back — let's make today count."],
    tasks: ["Tasks", "Plan your work and track what's done."],
    notes: ["Notes", "Capture ideas — they save automatically."],
    attendance: ["Attendance", "Know exactly where you stand."],
    cgpa: ["CGPA", "Track your academic performance over time."],
    timer: ["Pomodoro", "Focused sprints, honest breaks."],
    calendar: ["Calendar", "See your month, add what matters."],
    resources: ["Resources", "Jump straight to your favorite learning tools."],
    settings: ["Settings", "Personalize StudyFlow and manage your data."],
  };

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

  const RESOURCES = [
    { icon: "📘", name: "Khan Academy", desc: "Free courses across every subject.", url: "https://www.khanacademy.org" },
    { icon: "🎓", name: "Coursera", desc: "University-grade courses online.", url: "https://www.coursera.org" },
    { icon: "💻", name: "freeCodeCamp", desc: "Learn to code, for free.", url: "https://www.freecodecamp.org" },
    { icon: "📐", name: "Wolfram Alpha", desc: "Computational answer engine.", url: "https://www.wolframalpha.com" },
    { icon: "📚", name: "GeeksforGeeks", desc: "CS concepts and interview prep.", url: "https://www.geeksforgeeks.org" },
    { icon: "🧠", name: "Quizlet", desc: "Flashcards and study sets.", url: "https://quizlet.com" },
    { icon: "🎥", name: "YouTube EDU", desc: "Lecture playlists on everything.", url: "https://www.youtube.com/edu" },
    { icon: "📝", name: "Notion", desc: "Notes, docs and planning in one place.", url: "https://www.notion.so" },
  ];

  let confirmResolveCallback = null;

  /* ---------------------------------------------------------------------
     Toasts
     --------------------------------------------------------------------- */
  function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("leaving");
      setTimeout(() => toast.remove(), 200);
    }, 2800);
  }

  /* ---------------------------------------------------------------------
     Confirm modal (replaces window.confirm for destructive actions)
     --------------------------------------------------------------------- */
  function confirmAction(title, message, onConfirm) {
    const overlay = document.getElementById("confirm-overlay");
    const titleEl = document.getElementById("confirm-title");
    const messageEl = document.getElementById("confirm-message");
    const okBtn = document.getElementById("confirm-ok");
    const cancelBtn = document.getElementById("confirm-cancel");

    titleEl.textContent = title;
    messageEl.textContent = message;
    overlay.hidden = false;

    const cleanup = () => {
      overlay.hidden = true;
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
    };
    const onOk = () => { cleanup(); onConfirm(); };
    const onCancel = () => cleanup();

    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
  }

  /* ---------------------------------------------------------------------
     Theme (dark / light) with persisted preference
     --------------------------------------------------------------------- */
  const SUN_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6"/></svg>';
  const MOON_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/></svg>';

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    document.getElementById("theme-icon").innerHTML = theme === "dark" ? SUN_ICON : MOON_ICON;
    const switchEl = document.getElementById("dark-mode-switch");
    if (switchEl) switchEl.checked = theme === "dark";
  }

  function initTheme() {
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const saved = Storage.get(THEME_KEY, prefersDark ? "dark" : "light");
    applyTheme(saved);

    document.getElementById("theme-toggle").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      Storage.set(THEME_KEY, next);
    });

    document.getElementById("dark-mode-switch").addEventListener("change", (e) => {
      const next = e.target.checked ? "dark" : "light";
      applyTheme(next);
      Storage.set(THEME_KEY, next);
    });
  }

  /* ---------------------------------------------------------------------
     Live clock + date + greeting + quote
     --------------------------------------------------------------------- */
  function tickClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString(undefined, { hour12: true });
    const dateStr = now.toLocaleDateString(undefined, {
      weekday: "long", year: "numeric", month: "long", day: "numeric",
    });

    document.getElementById("live-clock").textContent = timeStr;
    document.getElementById("hero-clock").textContent = timeStr;
    document.getElementById("hero-date").textContent = dateStr;
  }

  function setGreeting() {
    const hour = new Date().getHours();
    let greeting;
    if (hour < 5) greeting = "Burning the midnight oil";
    else if (hour < 12) greeting = "Good morning";
    else if (hour < 17) greeting = "Good afternoon";
    else if (hour < 21) greeting = "Good evening";
    else greeting = "Good night";

    const session = getSession();
    const name = session?.name;

    document.getElementById("greeting-text").textContent = name ? `${greeting}, ${name}` : greeting;
    document.getElementById("greeting-name").textContent = "Ready to focus?";

    const avatar = document.getElementById("topbar-avatar");
    if (name && avatar) {
      avatar.textContent = initialsFrom(name);
      avatar.setAttribute("title", session.email ? `${name} · ${session.email}` : name);
      avatar.removeAttribute("aria-hidden");
    }
  }

  /* ---------------------------------------------------------------------
     Sign out — clears the session and returns to the login page. The
     dashboard's own data (tasks, notes, etc.) is left untouched so it's
     there again next time the same person signs back in.
     --------------------------------------------------------------------- */
  function initSignOut() {
    document.getElementById("signout-btn").addEventListener("click", () => {
      confirmAction(
        "Sign out?",
        "You'll be returned to the sign-in page.",
        () => {
          try {
            localStorage.removeItem(SESSION_KEY);
          } catch (err) {
            console.error("Clearing session failed:", err);
          }
          window.location.href = "login.html";
        }
      );
    });
  }

  function setDailyQuote() {
    // Deterministic "quote of the day" based on date so it stays stable per day,
    // but still feels random across days.
    const dayIndex = Math.floor(Date.now() / 86400000);
    const quote = QUOTES[dayIndex % QUOTES.length];
    document.getElementById("motivational-quote").textContent = quote;
    document.getElementById("sidebar-quote").textContent = quote;
  }

  /* ---------------------------------------------------------------------
     Study resources grid
     --------------------------------------------------------------------- */
  function renderResources() {
    const grid = document.getElementById("resources-grid");
    grid.innerHTML = "";
    RESOURCES.forEach((r) => {
      const card = document.createElement("a");
      card.href = r.url;
      card.target = "_blank";
      card.rel = "noopener noreferrer";
      card.className = "glass-card resource-card";
      card.innerHTML = `
        <span class="resource-icon">${r.icon}</span>
        <h4></h4>
        <p></p>
        <span class="link-btn">Visit site →</span>
      `;
      card.querySelector("h4").textContent = r.name;
      card.querySelector("p").textContent = r.desc;
      grid.appendChild(card);
    });
  }

  /* ---------------------------------------------------------------------
     Page navigation / routing
     --------------------------------------------------------------------- */
  function goToPage(pageName) {
    if (!PAGE_TITLES[pageName]) return;

    document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
    document.getElementById(`page-${pageName}`)?.classList.add("active");

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === pageName);
    });

    const [title, subtitle] = PAGE_TITLES[pageName];
    document.getElementById("page-title").textContent = title;
    document.getElementById("page-subtitle").textContent = subtitle;

    closeSidebar();
    document.getElementById("content").scrollTo({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function initNavigation() {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => goToPage(btn.dataset.page));
    });
    document.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => goToPage(btn.dataset.goto));
    });
  }

  /* ---------------------------------------------------------------------
     Sidebar drawer (mobile)
     --------------------------------------------------------------------- */
  function openSidebar() {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebar-overlay").classList.add("open");
  }
  function closeSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebar-overlay").classList.remove("open");
  }
  function initSidebarToggle() {
    document.getElementById("menu-toggle").addEventListener("click", openSidebar);
    document.getElementById("sidebar-close").addEventListener("click", closeSidebar);
    document.getElementById("sidebar-overlay").addEventListener("click", closeSidebar);
  }

  /* ---------------------------------------------------------------------
     Settings — reset all data
     --------------------------------------------------------------------- */
  function initSettings() {
    document.getElementById("reset-data-btn").addEventListener("click", () => {
      confirmAction(
        "Reset all data?",
        "This permanently deletes every task, note, attendance record, CGPA entry, calendar event and timer stat stored on this device. This cannot be undone.",
        () => {
          Storage.clearAll();
          showToast("All data has been reset.", "success");
          setTimeout(() => window.location.reload(), 600);
        }
      );
    });
  }

  /* ---------------------------------------------------------------------
     Loading screen
     --------------------------------------------------------------------- */
  function hideLoadingScreen() {
    const screen = document.getElementById("loading-screen");
    screen.classList.add("hide");
    setTimeout(() => screen.remove(), 600);
  }

  /* ---------------------------------------------------------------------
     Bootstrap
     --------------------------------------------------------------------- */
  function init() {
    initTheme();
    initNavigation();
    initSidebarToggle();
    initSettings();
    initSignOut();
    renderResources();

    setGreeting();
    setDailyQuote();
    tickClock();
    setInterval(tickClock, 1000);

    // Initialize feature modules (each queries its own DOM + localStorage)
    TaskManager.init();
    NotesManager.init();
    AttendanceManager.init();
    CgpaManager.init();
    TimerManager.init();
    CalendarManager.init();

    // Give the UI a brief, deliberate moment before revealing (feels premium,
    // masks the sequential module initialization above).
    setTimeout(hideLoadingScreen, 550);
  }

  return { init, showToast, confirmAction, goToPage };
})();

document.addEventListener("DOMContentLoaded", App.init);
