/* ==========================================================================
   timer.js — Pomodoro Timer module
   25/5/15-minute modes, start/pause/reset, circular progress, audio ping,
   and a persisted daily session counter.
   ========================================================================== */

const TimerManager = (() => {
  const STORAGE_KEY = "timerStats";
  const CIRCUMFERENCE = 2 * Math.PI * 98; // matches SVG circle r=98

  const MODES = {
    focus: { label: "Focus", seconds: 25 * 60 },
    short: { label: "Short break", seconds: 5 * 60 },
    long: { label: "Long break", seconds: 15 * 60 },
  };

  let currentMode = "focus";
  let remaining = MODES.focus.seconds;
  let intervalId = null;
  let running = false;

  let modeButtons, displayEl, progressCircle, startBtn, pauseBtn, resetBtn, sessionCountEl, audioEl;

  function todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function loadSessions() {
    const data = Storage.get(STORAGE_KEY, {});
    return data[todayKey()] || 0;
  }

  function bumpSessionCount() {
    const data = Storage.get(STORAGE_KEY, {});
    const key = todayKey();
    data[key] = (data[key] || 0) + 1;
    Storage.set(STORAGE_KEY, data);
    updateSessionDisplay();
  }

  function updateSessionDisplay() {
    const count = loadSessions();
    if (sessionCountEl) sessionCountEl.textContent = count;
    const dashboardStat = document.getElementById("stat-pomodoros");
    if (dashboardStat) dashboardStat.textContent = count;
  }

  function formatTime(totalSeconds) {
    const m = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const s = Math.floor(totalSeconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  function updateDisplay() {
    displayEl.textContent = formatTime(remaining);
    const total = MODES[currentMode].seconds;
    const fraction = remaining / total;
    progressCircle.style.strokeDashoffset = (CIRCUMFERENCE * (1 - fraction)).toString();
    document.title = running ? `${formatTime(remaining)} — StudyFlow` : "StudyFlow — Student Productivity Dashboard";
  }

  function switchMode(mode) {
    if (running) {
      const proceed = confirm("Switching modes will reset the current timer. Continue?");
      if (!proceed) return;
      stop();
    }
    currentMode = mode;
    remaining = MODES[mode].seconds;
    modeButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.mode === mode));
    updateDisplay();
  }

  function tick() {
    remaining -= 1;
    if (remaining <= 0) {
      remaining = 0;
      updateDisplay();
      completeSession();
      return;
    }
    updateDisplay();
  }

  function completeSession() {
    stop();
    playChime();
    if (currentMode === "focus") {
      bumpSessionCount();
      App.showToast("Focus session complete — take a break! ☕", "success");
    } else {
      App.showToast("Break's over — ready to focus again?", "success");
    }
    remaining = MODES[currentMode].seconds;
    updateDisplay();
  }

  function playChime() {
    try {
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {
        /* Autoplay might be blocked until user interacts; safe to ignore. */
      });
    } catch (err) {
      console.error("Timer audio failed:", err);
    }
  }

  function start() {
    if (running) return;
    running = true;
    startBtn.disabled = true;
    pauseBtn.disabled = false;
    intervalId = setInterval(tick, 1000);
  }

  function pause() {
    if (!running) return;
    stop();
  }

  function stop() {
    running = false;
    clearInterval(intervalId);
    intervalId = null;
    startBtn.disabled = false;
    pauseBtn.disabled = true;
  }

  function reset() {
    stop();
    remaining = MODES[currentMode].seconds;
    updateDisplay();
  }

  function init() {
    modeButtons = document.querySelectorAll(".mode-btn");
    displayEl = document.getElementById("timer-display");
    progressCircle = document.getElementById("timer-progress-circle");
    startBtn = document.getElementById("timer-start");
    pauseBtn = document.getElementById("timer-pause");
    resetBtn = document.getElementById("timer-reset");
    sessionCountEl = document.getElementById("session-count");
    audioEl = document.getElementById("timer-audio");

    progressCircle.style.strokeDasharray = CIRCUMFERENCE.toString();

    modeButtons.forEach((btn) => btn.addEventListener("click", () => switchMode(btn.dataset.mode)));
    startBtn.addEventListener("click", start);
    pauseBtn.addEventListener("click", pause);
    resetBtn.addEventListener("click", reset);

    updateDisplay();
    updateSessionDisplay();
  }

  return { init };
})();
