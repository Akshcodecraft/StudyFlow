/* ==========================================================================
   cgpa.js — CGPA Calculator module
   Add semester GPAs (optionally credit-weighted), edit/remove, and compute
   a running cumulative CGPA.
   ========================================================================== */

const CgpaManager = (() => {
  const STORAGE_KEY = "semesters";
  let semesters = [];

  let form, nameInput, gpaInput, creditsInput, errorEl, listEl;
  let cgpaValueEl, semCountEl;

  function load() {
    semesters = Storage.get(STORAGE_KEY, []);
  }

  function persist() {
    Storage.set(STORAGE_KEY, semesters);
  }

  /** Credit-weighted average if any credits were supplied, else simple mean. */
  function computeCgpa() {
    if (semesters.length === 0) return 0;

    const hasCredits = semesters.some((s) => s.credits && s.credits > 0);
    if (hasCredits) {
      let totalPoints = 0;
      let totalCredits = 0;
      semesters.forEach((s) => {
        const credits = s.credits && s.credits > 0 ? s.credits : 1;
        totalPoints += s.gpa * credits;
        totalCredits += credits;
      });
      return totalCredits === 0 ? 0 : totalPoints / totalCredits;
    }

    const sum = semesters.reduce((acc, s) => acc + s.gpa, 0);
    return sum / semesters.length;
  }

  function render() {
    const cgpa = computeCgpa();
    cgpaValueEl.textContent = cgpa.toFixed(2);
    semCountEl.textContent = semesters.length;

    const dashboardStat = document.getElementById("stat-cgpa");
    if (dashboardStat) dashboardStat.textContent = semesters.length ? cgpa.toFixed(2) : "—";

    listEl.innerHTML = "";
    if (semesters.length === 0) {
      listEl.innerHTML = `<li class="empty-state">No semesters added yet.</li>`;
      return;
    }

    semesters.forEach((sem) => {
      const li = document.createElement("li");
      li.className = "sem-item";
      li.innerHTML = `
        <span class="sem-name"></span>
        <span class="sem-gpa"></span>
        <span class="sem-credits"></span>
        <button class="btn-icon-sm danger remove-sem-btn" aria-label="Remove semester">${Icons.trash}</button>
      `;
      li.querySelector(".sem-name").textContent = sem.name;
      li.querySelector(".sem-gpa").textContent = sem.gpa.toFixed(2);
      li.querySelector(".sem-credits").textContent = sem.credits ? `${sem.credits} credits` : "";
      li.querySelector(".remove-sem-btn").addEventListener("click", () => {
        App.confirmAction("Remove semester?", `"${sem.name}" will be removed from your CGPA calculation.`, () => {
          semesters = semesters.filter((s) => s.id !== sem.id);
          persist();
          render();
        });
      });
      listEl.appendChild(li);
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const name = nameInput.value.trim();
    const gpa = parseFloat(gpaInput.value);
    const credits = creditsInput.value ? parseFloat(creditsInput.value) : null;

    errorEl.hidden = true;

    if (!name) {
      errorEl.textContent = "Please give this semester a label.";
      errorEl.hidden = false;
      return;
    }
    if (Number.isNaN(gpa) || gpa < 0 || gpa > 10) {
      errorEl.textContent = "GPA must be a number between 0 and 10.";
      errorEl.hidden = false;
      return;
    }
    if (credits !== null && (Number.isNaN(credits) || credits < 0)) {
      errorEl.textContent = "Credits must be a non-negative number.";
      errorEl.hidden = false;
      return;
    }

    semesters.push({
      id: Storage.generateId(),
      name: name.slice(0, 30),
      gpa,
      credits,
    });

    persist();
    form.reset();
    render();
    App.showToast("Semester added.", "success");
  }

  function init() {
    load();
    form = document.getElementById("cgpa-form");
    nameInput = document.getElementById("sem-name");
    gpaInput = document.getElementById("sem-gpa");
    creditsInput = document.getElementById("sem-credits");
    errorEl = document.getElementById("cgpa-error");
    listEl = document.getElementById("semester-list");
    cgpaValueEl = document.getElementById("cgpa-value");
    semCountEl = document.getElementById("cgpa-sem-count");

    form.addEventListener("submit", handleSubmit);
    render();
  }

  return { init };
})();
