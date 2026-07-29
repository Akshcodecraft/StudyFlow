/* ==========================================================================
   calendar.js — Calendar module
   Renders a monthly grid, highlights today, supports month navigation,
   and stores simple per-date events in localStorage.
   ========================================================================== */

const CalendarManager = (() => {
  const STORAGE_KEY = "calendarEvents"; // { "YYYY-MM-DD": [ "Event title", ... ] }
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  let viewDate = new Date(); // first-of-month reference for the visible month
  let selectedDate = formatDate(new Date());
  let events = {};

  let gridEl, monthLabel, prevBtn, nextBtn, eventForm, eventTitleInput, eventListEl, eventFormLabel;

  function load() {
    events = Storage.get(STORAGE_KEY, {});
  }

  function persist() {
    Storage.set(STORAGE_KEY, events);
  }

  function formatDate(d) {
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, "0");
    const day = d.getDate().toString().padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function renderGrid() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    monthLabel.textContent = `${MONTH_NAMES[month]} ${year}`;

    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayStr = formatDate(new Date());

    gridEl.innerHTML = "";

    WEEKDAYS.forEach((w) => {
      const el = document.createElement("div");
      el.className = "cal-weekday";
      el.textContent = w;
      gridEl.appendChild(el);
    });

    for (let i = 0; i < startOffset; i++) {
      const empty = document.createElement("div");
      empty.className = "cal-day empty";
      gridEl.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${(month + 1).toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
      const cell = document.createElement("div");
      cell.className = "cal-day";
      if (dateStr === todayStr) cell.classList.add("today");
      if (dateStr === selectedDate) cell.classList.add("selected");

      cell.innerHTML = `<span>${day}</span>`;
      if (events[dateStr] && events[dateStr].length > 0) {
        cell.innerHTML += `<span class="dot"></span>`;
      }

      cell.addEventListener("click", () => {
        selectedDate = dateStr;
        renderGrid();
        renderEventList();
      });

      gridEl.appendChild(cell);
    }
  }

  function renderEventList() {
    const dayEvents = events[selectedDate] || [];
    const niceDate = new Date(selectedDate + "T00:00:00").toLocaleDateString(undefined, {
      weekday: "long", month: "short", day: "numeric",
    });
    eventFormLabel.textContent = `Add event — ${niceDate}`;

    eventListEl.innerHTML = "";
    if (dayEvents.length === 0) {
      eventListEl.innerHTML = `<li class="empty-state">No events on this date.</li>`;
      return;
    }

    dayEvents.forEach((title, idx) => {
      const li = document.createElement("li");
      li.className = "event-item";
      li.innerHTML = `
        <span class="event-date"></span>
        <span class="event-title" style="flex:1"></span>
        <button class="btn-icon-sm danger" aria-label="Delete event">${Icons.trash}</button>
      `;
      li.querySelector(".event-date").textContent = selectedDate;
      li.querySelector(".event-title").textContent = title;
      li.querySelector("button").addEventListener("click", () => {
        events[selectedDate].splice(idx, 1);
        if (events[selectedDate].length === 0) delete events[selectedDate];
        persist();
        renderGrid();
        renderEventList();
      });
      eventListEl.appendChild(li);
    });
  }

  function handleAddEvent(e) {
    e.preventDefault();
    const title = eventTitleInput.value.trim();
    if (!title) {
      App.showToast("Please enter an event title.", "error");
      return;
    }
    if (!events[selectedDate]) events[selectedDate] = [];
    events[selectedDate].push(title.slice(0, 80));
    persist();
    eventForm.reset();
    renderGrid();
    renderEventList();
    App.showToast("Event saved.", "success");
  }

  function changeMonth(delta) {
    viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + delta, 1);
    renderGrid();
  }

  function init() {
    load();
    gridEl = document.getElementById("calendar-grid");
    monthLabel = document.getElementById("cal-month-label");
    prevBtn = document.getElementById("cal-prev");
    nextBtn = document.getElementById("cal-next");
    eventForm = document.getElementById("event-form");
    eventTitleInput = document.getElementById("event-title");
    eventListEl = document.getElementById("event-list");
    eventFormLabel = document.getElementById("event-form-label");

    prevBtn.addEventListener("click", () => changeMonth(-1));
    nextBtn.addEventListener("click", () => changeMonth(1));
    eventForm.addEventListener("submit", handleAddEvent);

    renderGrid();
    renderEventList();
  }

  return { init };
})();
