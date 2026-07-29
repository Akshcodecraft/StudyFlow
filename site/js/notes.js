/* ==========================================================================
   notes.js — Notes module
   Create / edit / delete notes with debounced auto-save to localStorage.
   ========================================================================== */

const NotesManager = (() => {
  const STORAGE_KEY = "notes";
  let notes = [];
  let gridEl, newBtn;
  const saveTimers = {}; // per-note debounce timers

  function load() {
    notes = Storage.get(STORAGE_KEY, []);
  }

  function persist() {
    Storage.set(STORAGE_KEY, notes);
  }

  function formatTimestamp(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
      " · " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }

  function render() {
    if (!gridEl) return;
    gridEl.innerHTML = "";

    if (notes.length === 0) {
      gridEl.innerHTML = `<p class="empty-state">No notes yet. Click "+ New note" to capture an idea.</p>`;
      updateDashboardPreview();
      return;
    }

    // Most recently updated first
    const sorted = notes.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    sorted.forEach((note) => gridEl.appendChild(buildNoteCard(note)));

    updateDashboardPreview();
  }

  function buildNoteCard(note) {
    const card = document.createElement("div");
    card.className = "glass-card note-card";
    card.dataset.id = note.id;

    card.innerHTML = `
      <input type="text" class="note-title-input" maxlength="80" placeholder="Untitled note" />
      <textarea class="note-body-input" placeholder="Start typing…"></textarea>
      <div class="note-footer">
        <span class="note-timestamp"></span>
        <button class="btn-icon-sm danger delete-note-btn" aria-label="Delete note">${Icons.trash}</button>
      </div>
    `;

    const titleInput = card.querySelector(".note-title-input");
    const bodyInput = card.querySelector(".note-body-input");
    const timestamp = card.querySelector(".note-timestamp");

    titleInput.value = note.title;
    bodyInput.value = note.body;
    timestamp.textContent = `Edited ${formatTimestamp(note.updatedAt)}`;

    const scheduleSave = () => {
      clearTimeout(saveTimers[note.id]);
      saveTimers[note.id] = setTimeout(() => {
        note.title = titleInput.value.slice(0, 80);
        note.body = bodyInput.value;
        note.updatedAt = Date.now();
        persist();
        timestamp.textContent = `Edited ${formatTimestamp(note.updatedAt)}`;
        updateDashboardPreview();
      }, 500); // debounce auto-save
    };

    titleInput.addEventListener("input", scheduleSave);
    bodyInput.addEventListener("input", scheduleSave);

    card.querySelector(".delete-note-btn").addEventListener("click", () => {
      App.confirmAction("Delete note?", "This note will be permanently removed.", () => {
        notes = notes.filter((n) => n.id !== note.id);
        persist();
        render();
        App.showToast("Note deleted.", "success");
      });
    });

    return card;
  }

  function updateDashboardPreview() {
    const preview = document.getElementById("dashboard-notes-preview");
    if (!preview) return;
    const recent = notes.slice().sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);

    if (recent.length === 0) {
      preview.innerHTML = `<li class="empty-state">No notes yet.</li>`;
      return;
    }
    preview.innerHTML = "";
    recent.forEach((n) => {
      const li = document.createElement("li");
      li.textContent = n.title || "Untitled note";
      preview.appendChild(li);
    });
  }

  function createNote() {
    const note = {
      id: Storage.generateId(),
      title: "",
      body: "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    notes.push(note);
    persist();
    render();

    // Focus the new note's title field for immediate typing
    requestAnimationFrame(() => {
      const card = gridEl.querySelector(`[data-id="${note.id}"]`);
      card?.querySelector(".note-title-input")?.focus();
    });
  }

  function init() {
    load();
    gridEl = document.getElementById("notes-grid");
    newBtn = document.getElementById("new-note-btn");
    newBtn.addEventListener("click", createNote);
    render();
  }

  return { init, render };
})();
