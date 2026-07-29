/* ==========================================================================
   attendance.js — Attendance Calculator module
   Computes attendance %, status, classes that can be missed, and classes
   needed to reach 75% / 80% / 85% thresholds.
   ========================================================================== */

const AttendanceManager = (() => {
  const STORAGE_KEY = "attendance";
  const THRESHOLDS = [75, 80, 85];

  let form, totalInput, attendedInput, errorEl, resultCard;
  let ringEl, percentEl, statusText, statusSub;

  function load() {
    return Storage.get(STORAGE_KEY, null);
  }

  function persist(data) {
    Storage.set(STORAGE_KEY, data);
  }

  /**
   * Classes that can still be missed while keeping attendance >= 75%,
   * assuming the student attends every remaining class otherwise unknown.
   * Formula: max classes that can be skipped from now on such that
   * attended / (total + futureSkips) >= threshold/100, solved for skip count
   * where the skipped classes are simply not attended (total still grows).
   */
  function classesCanMiss(attended, total, thresholdPct = 75) {
    // Solve: attended / (total + x) >= threshold  =>  x <= attended/threshold - total
    const maxTotal = Math.floor(attended / (thresholdPct / 100));
    const canMiss = maxTotal - total;
    return Math.max(0, canMiss);
  }

  /**
   * Classes that must be attended consecutively (with total also growing)
   * to raise attendance to the given threshold.
   * Solve: (attended + x) / (total + x) >= threshold  =>  x >= (threshold*total - attended) / (1 - threshold)
   */
  function classesNeededToReach(attended, total, thresholdPct) {
    const threshold = thresholdPct / 100;
    if (attended / total >= threshold) return 0;
    const needed = (threshold * total - attended) / (1 - threshold);
    return Math.max(0, Math.ceil(needed - 1e-9));
  }

  function statusFor(pct) {
    if (pct >= 85) return { label: "Excellent standing", tone: "success" };
    if (pct >= 75) return { label: "Safe zone", tone: "success" };
    if (pct >= 60) return { label: "At risk — attend more classes", tone: "warning" };
    return { label: "Critical — immediate action needed", tone: "danger" };
  }

  function render(data) {
    if (!data) {
      resultCard.hidden = true;
      return;
    }

    const { total, attended } = data;
    const pct = total === 0 ? 0 : (attended / total) * 100;
    const pctRounded = Math.round(pct * 10) / 10;

    resultCard.hidden = false;
    resultCard.style.setProperty("--pct", pctRounded.toFixed(1));
    percentEl.textContent = pctRounded.toFixed(1) + "%";

    const status = statusFor(pct);
    statusText.textContent = status.label;
    statusSub.textContent = `${attended} attended out of ${total} classes held`;

    THRESHOLDS.forEach((t) => {
      const el = document.getElementById(`target-${t}`);
      if (!el) return;
      if (pct >= t) {
        const canMiss = classesCanMiss(attended, total, t);
        el.textContent = canMiss > 0 ? `Can miss ${canMiss} more` : `At the line`;
      } else {
        const need = classesNeededToReach(attended, total, t);
        el.textContent = `Attend ${need} more`;
      }
    });

    const dashboardStat = document.getElementById("stat-attendance");
    if (dashboardStat) dashboardStat.textContent = pctRounded.toFixed(1) + "%";
  }

  function handleSubmit(e) {
    e.preventDefault();
    const total = parseInt(totalInput.value, 10);
    const attended = parseInt(attendedInput.value, 10);

    errorEl.hidden = true;

    if (Number.isNaN(total) || Number.isNaN(attended) || total < 0 || attended < 0) {
      errorEl.textContent = "Please enter valid non-negative numbers.";
      errorEl.hidden = false;
      return;
    }
    if (attended > total) {
      errorEl.textContent = "Classes attended cannot exceed total classes held.";
      errorEl.hidden = false;
      return;
    }
    if (total === 0) {
      errorEl.textContent = "Total classes held must be greater than zero.";
      errorEl.hidden = false;
      return;
    }

    const data = { total, attended };
    persist(data);
    render(data);
    App.showToast("Attendance calculated.", "success");
  }

  function init() {
    form = document.getElementById("attendance-form");
    totalInput = document.getElementById("att-total");
    attendedInput = document.getElementById("att-attended");
    errorEl = document.getElementById("attendance-error");
    resultCard = document.getElementById("attendance-result");
    ringEl = document.getElementById("attendance-ring");
    percentEl = document.getElementById("attendance-percent");
    statusText = document.getElementById("attendance-status-text");
    statusSub = document.getElementById("attendance-status-sub");

    form.addEventListener("submit", handleSubmit);

    const saved = load();
    if (saved) {
      totalInput.value = saved.total;
      attendedInput.value = saved.attended;
      render(saved);
    }
  }

  return { init };
})();
