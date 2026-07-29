/* ==========================================================================
   task.js — Task Manager module
   Handles task CRUD, search/filter/sort, progress bar, and rendering.
   ========================================================================== */

const TaskManager = (() => {
  const STORAGE_KEY = "tasks";
  let tasks = [];

  // DOM references (queried lazily in init to guarantee DOM is ready)
  let listEl, formEl, titleInput, priorityInput, dueInput, errorEl;
  let searchInput, filterSelect, sortSelect;
  let progressFill, progressText;

  const PRIORITY_WEIGHT = { high: 0, medium: 1, low: 2 };

  function load() {
    tasks = Storage.get(STORAGE_KEY, []);
  }

  function persist() {
    Storage.set(STORAGE_KEY, tasks);
  }

  /** Returns tasks filtered/searched/sorted according to current controls. */
  function getVisibleTasks() {
    const query = (searchInput?.value || "").trim().toLowerCase();
    const filter = filterSelect?.value || "all";
    const sort = sortSelect?.value || "created";

    let result = tasks.filter((t) => {
      if (query && !t.title.toLowerCase().includes(query)) return false;
      if (filter === "active" && t.completed) return false;
      if (filter === "completed" && !t.completed) return false;
      if (["high", "medium", "low"].includes(filter) && t.priority !== filter) return false;
      return true;
    });

    result = result.slice().sort((a, b) => {
      switch (sort) {
        case "due":
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return a.dueDate.localeCompare(b.dueDate);
        case "priority":
          return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        case "alpha":
          return a.title.localeCompare(b.title);
        case "created":
        default:
          return b.createdAt - a.createdAt;
      }
    });

    return result;
  }

  function formatDueLabel(dueDate) {
    if (!dueDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDate + "T00:00:00");
    const diffDays = Math.round((due - today) / 86400000);

    let label;
    if (diffDays === 0) label = "Due today";
    else if (diffDays === 1) label = "Due tomorrow";
    else if (diffDays < 0) label = `Overdue ${Math.abs(diffDays)}d`;
    else label = `Due in ${diffDays}d`;

    return { label, overdue: diffDays < 0 };
  }

  function render() {
    if (!listEl) return;
    const visible = getVisibleTasks();

    listEl.innerHTML = "";

    if (visible.length === 0) {
      listEl.innerHTML = `<li class="empty-state">${
        tasks.length === 0 ? "No tasks yet — add your first task above." : "No tasks match your search/filter."
      }</li>`;
    } else {
      visible.forEach((task) => listEl.appendChild(buildTaskEl(task)));
    }

    updateProgress();
    updateDashboardPreview();
    updateSidebarBadge();
  }

  function buildTaskEl(task) {
    const li = document.createElement("li");
    li.className = "task-item" + (task.completed ? " completed" : "");
    li.dataset.id = task.id;

    const due = formatDueLabel(task.dueDate);

    li.innerHTML = `
      <button class="task-check ${task.completed ? "checked" : ""}" aria-label="Toggle complete">
        ${task.completed ? Icons.check : ""}
      </button>
      <div class="task-body">
        <p class="task-title"></p>
        <div class="task-meta">
          <span class="tag tag-${task.priority}">${task.priority}</span>
          ${due ? `<span class="tag ${due.overdue ? "tag-overdue" : "tag-due"}">${due.label}</span>` : ""}
        </div>
      </div>
      <div class="task-actions">
        <button class="btn-icon-sm edit-btn" aria-label="Edit task">${Icons.edit}</button>
        <button class="btn-icon-sm danger delete-btn" aria-label="Delete task">${Icons.trash}</button>
      </div>
    `;
    // Set title via textContent to avoid HTML injection from user input
    li.querySelector(".task-title").textContent = task.title;

    li.querySelector(".task-check").addEventListener("click", () => toggleComplete(task.id));
    li.querySelector(".delete-btn").addEventListener("click", () => confirmDelete(task.id));
    li.querySelector(".edit-btn").addEventListener("click", () => startEdit(task, li));

    return li;
  }

  function startEdit(task, li) {
    const newTitle = prompt("Edit task title:", task.title);
    if (newTitle === null) return; // cancelled
    const trimmed = newTitle.trim();
    if (!trimmed) {
      App.showToast("Task title cannot be empty.", "error");
      return;
    }
    task.title = trimmed.slice(0, 120);
    persist();
    render();
  }

  function toggleComplete(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    persist();
    render();
  }

  function confirmDelete(id) {
    App.confirmAction(
      "Delete task?",
      "This task will be permanently removed.",
      () => {
        tasks = tasks.filter((t) => t.id !== id);
        persist();
        render();
        App.showToast("Task deleted.", "success");
      }
    );
  }

  function updateProgress() {
    const total = tasks.length;
    const done = tasks.filter((t) => t.completed).length;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);
    if (progressFill) progressFill.style.width = pct + "%";
    if (progressText) progressText.textContent = `${pct}% (${done}/${total})`;

    const statEl = document.getElementById("stat-tasks-done");
    if (statEl) statEl.textContent = `${done}/${total}`;
  }

  function updateSidebarBadge() {
    const badge = document.getElementById("task-count-badge");
    if (badge) badge.textContent = tasks.filter((t) => !t.completed).length;
  }

  function updateDashboardPreview() {
    const preview = document.getElementById("dashboard-task-preview");
    if (!preview) return;
    const upcoming = tasks
      .filter((t) => !t.completed)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 4);

    if (upcoming.length === 0) {
      preview.innerHTML = `<li class="empty-state">No tasks yet — add one to get started.</li>`;
      return;
    }
    preview.innerHTML = "";
    upcoming.forEach((t) => {
      const li = document.createElement("li");
      li.textContent = `${t.title}`;
      const tag = document.createElement("span");
      tag.className = `tag tag-${t.priority}`;
      tag.style.marginLeft = "auto";
      tag.textContent = t.priority;
      li.appendChild(tag);
      preview.appendChild(li);
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const title = titleInput.value.trim();

    if (!title) {
      errorEl.hidden = false;
      titleInput.classList.add("invalid");
      titleInput.focus();
      setTimeout(() => titleInput.classList.remove("invalid"), 400);
      return;
    }
    errorEl.hidden = true;

    tasks.push({
      id: Storage.generateId(),
      title: title.slice(0, 120),
      priority: priorityInput.value,
      dueDate: dueInput.value || null,
      completed: false,
      createdAt: Date.now(),
    });

    persist();
    formEl.reset();
    priorityInput.value = "medium";
    titleInput.focus();
    render();
    App.showToast("Task added.", "success");
  }

  function init() {
    load();

    listEl = document.getElementById("task-list");
    formEl = document.getElementById("task-form");
    titleInput = document.getElementById("task-title");
    priorityInput = document.getElementById("task-priority");
    dueInput = document.getElementById("task-due");
    errorEl = document.getElementById("task-error");
    searchInput = document.getElementById("task-search");
    filterSelect = document.getElementById("task-filter");
    sortSelect = document.getElementById("task-sort");
    progressFill = document.getElementById("task-progress-fill");
    progressText = document.getElementById("task-progress-text");

    formEl.addEventListener("submit", handleSubmit);

    // Make the entire due-date field open the native calendar picker, not
    // just its small icon — browsers that support showPicker() benefit here;
    // others simply fall back to their default date-input click behavior.
    dueInput.addEventListener("click", () => {
      try { dueInput.showPicker && dueInput.showPicker(); } catch (err) { /* unsupported browser — no-op */ }
    });

    searchInput.addEventListener("input", render);
    filterSelect.addEventListener("change", render);
    sortSelect.addEventListener("change", render);

    render();
  }

  return { init, render };
})();
