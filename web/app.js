/**
 * Telegram Habit Tracker & Health Widget Frontend App
 * Pure Vanilla ES6 JS with zero heavy dependencies
 */

(function () {
  "use strict";

  // Global Application State
  const state = {
    bootstrap: null,
    activeTab: "tasks",
    isCheckinMode: false,
    wid: "",
    timerInterval: null,
    floatingTimerInterval: null,
    searchTimeout: null,
    expandedHabitId: null,
    editingHabit: null,
    showNewHabitForm: false,
    selectedMealType: "snack",
    selectedFoodItem: null,
    timerReflectionData: null,
    filterHabits: "today", // 'today' or 'all'
    statsPeriod: 7, // 7, 15, 30, 90
    statsMetric: "focus", // 'focus', 'habits', 'calories', 'water', 'weight'
    statsCache: {},
    isLoadingStats: false,
    // Task Tracker state
    tasksFilter: "today", // 'today', 'inbox', 'all', or list_id
    tasksData: [],
    expandedTasks: new Set(),
    quickTaskDraftTitle: "",
    quickTaskDateType: "today", // 'today', 'tomorrow', 'custom', 'none'
    quickTaskCustomDate: "", // 'YYYY-MM-DD'
    quickTaskCustomTime: "", // 'HH:MM'
    isDatePickerOpen: false,
    isListPickerOpen: false,
    quickTaskEstimate: null, // 15, 25, 45, 60
    quickTaskListId: null,
    autoOpenFocusOverlay: false,
    // Optional sleep form state
    sleepFormMode: null, // null | 'wake' | 'manual'
    sleepFormBedtime: "",
    sleepFormWake: "",
    sleepFormQuality: null,
  };

  const tg = window.Telegram?.WebApp;

  // Apply Telegram theme colorScheme safely using actual bg luminance
  function applyTelegramTheme() {
    let scheme = "dark";
    const bgHexParam = tg?.themeParams?.bg_color;
    if (tg?.initData && typeof bgHexParam === "string" && /^#[0-9a-fA-F]{6}$/.test(bgHexParam)) {
      const r = parseInt(bgHexParam.slice(1, 3), 16);
      const g = parseInt(bgHexParam.slice(3, 5), 16);
      const b = parseInt(bgHexParam.slice(5, 7), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      scheme = lum > 0.55 ? "light" : "dark";
    }
    document.documentElement.setAttribute("data-theme", scheme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    const bgHex = scheme === "light" ? "#f1f4f9" : "#0f141c";
    if (metaTheme) metaTheme.setAttribute("content", bgHex);
    try {
      if (tg?.setHeaderColor) tg.setHeaderColor(bgHex);
      if (tg?.setBackgroundColor) tg.setBackgroundColor(bgHex);
    } catch (_) {}
  }

  // Monochrome inline SVG icon registry (stroke 1.9px, crisp at 12-18px)
  const ICONS = {
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    layers: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
    flame: '<path d="M12 2c.5 3.5-1.5 5.5-3.5 7.5C6.5 11.5 6 14 7.5 16.5A5.5 5.5 0 0 0 12 19a5.5 5.5 0 0 0 5.5-5.5c0-3-2-5.5-3.5-7-.5 1.5-1.5 2-2.5 2C11.5 6.5 12.5 4.5 12 2z"/>',
    snowflake: '<path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    droplet: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/>',
    scale: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 10a4 4 0 0 1 8 0"/><path d="M12 10l2-2"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    repeat: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronUp: '<path d="m18 15-6-6-6 6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  };

  function icon(name, cls = "ui-icon") {
    const body = ICONS[name] || "";
    const fillAttr = name === "play" ? 'fill="currentColor"' : 'fill="none"';
    return `<svg class="${cls}" viewBox="0 0 24 24" ${fillAttr} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  // Format YYYY-MM-DD into compact Russian date ("Сегодня", "Завтра", "Вчера", "27 ноя")
  function formatShortDate(dateStr, todayStr) {
    if (!dateStr) return "";
    if (todayStr && dateStr === todayStr) return "Сегодня";
    if (todayStr) {
      const base = new Date(`${todayStr}T00:00:00`);
      const tom = new Date(base);
      tom.setDate(tom.getDate() + 1);
      const yest = new Date(base);
      yest.setDate(yest.getDate() - 1);
      const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (dateStr === fmt(tom)) return "Завтра";
      if (dateStr === fmt(yest)) return "Вчера";
    }
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    const months = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
    const mIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return `${day} ${months[mIdx] || parts[1]}`;
  }

  function formatSleepDuration(totalMinutes) {
    const mins = Math.max(0, Math.round(totalMinutes || 0));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}м`;
    return `${h}ч ${String(m).padStart(2, "0")}м`;
  }

  function getCurrentUserLocalHm() {
    const offset = state.bootstrap?.utc_offset !== undefined ? state.bootstrap.utc_offset : 3;
    const nowSec = Math.floor(Date.now() / 1000) + offset * 3600;
    const d = new Date(nowSec * 1000);
    return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  }

  function computeSleepMinutesClient(bedtimeHm, wakeHm) {
    if (!bedtimeHm || !wakeHm || !bedtimeHm.includes(":") || !wakeHm.includes(":")) return null;
    const [bh, bm] = bedtimeHm.split(":").map((n) => parseInt(n, 10));
    const [wh, wm] = wakeHm.split(":").map((n) => parseInt(n, 10));
    if ([bh, bm, wh, wm].some((n) => isNaN(n))) return null;
    const bedTotal = bh * 60 + bm;
    const wakeTotal = wh * 60 + wm;
    if (bedTotal === wakeTotal) return 0;
    return wakeTotal > bedTotal ? wakeTotal - bedTotal : (1440 - bedTotal) + wakeTotal;
  }

  // Initialize WebApp
  function initTelegram() {
    applyTelegramTheme();
    if (tg) {
      tg.ready();
      tg.expand();
      if (tg.enableClosingConfirmation) {
        tg.enableClosingConfirmation();
      }
      tg.onEvent("themeChanged", () => {
        applyTelegramTheme();
      });
    }

    const params = new URLSearchParams(window.location.search);
    state.wid = params.get("wid") || "";
    // Automatically enable preview mode if opened in a regular browser outside Telegram
    state.isDev = params.get("dev") === "1" || params.get("preview") === "1" || !tg?.initData;
    const viewParam = params.get("view") || "tasks";

    if (viewParam === "checkin") {
      state.isCheckinMode = true;
      state.activeTab = "habits";
    } else if (["tasks", "habits", "health", "stats", "settings"].includes(viewParam)) {
      state.activeTab = viewParam;
    } else if (viewParam === "timer") {
      state.activeTab = "tasks";
      state.autoOpenFocusOverlay = true;
    } else {
      state.activeTab = "tasks";
    }
  }

  // Haptic feedback helper
  function haptic(type = "light") {
    try {
      if (tg?.HapticFeedback) {
        if (type === "success" || type === "error" || type === "warning") {
          tg.HapticFeedback.notificationOccurred(type);
        } else {
          tg.HapticFeedback.impactOccurred(type);
        }
      }
    } catch (_) {}
  }

  // Safe HTML string escaping
  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Toast notifications
  function showToast(msg, isError = false) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.className = isError ? "toast error" : "toast";
    setTimeout(() => {
      toast.className = "toast hidden";
    }, 2800);
  }

  // Visual Sync Pulse Indicator
  function triggerSyncAnimation() {
    const indicator = document.getElementById("sync-indicator");
    if (!indicator) return;
    indicator.classList.add("syncing");
    setTimeout(() => {
      indicator.classList.remove("syncing");
    }, 1200);
  }

  // Unified API Fetch wrapper with in-flight deduplication / debouncing
  const activePostRequests = new Set();

  async function apiFetch(url, options = {}) {
    let finalUrl = url;
    if (state.isDev && !finalUrl.includes("dev=1")) {
      finalUrl += (finalUrl.includes("?") ? "&" : "?") + "dev=1";
    }

    const method = (options.method || "GET").toUpperCase();
    const reqKey = `${method}:${url}:${options.body || ""}`;

    // Prevent duplicate concurrent mutation requests (anti-spam / anti-double-click)
    if (method !== "GET") {
      if (activePostRequests.has(reqKey)) {
        return Promise.reject(new Error("Подождите, запрос уже выполняется..."));
      }
      activePostRequests.add(reqKey);
    }

    const headers = Object.assign(
      {
        "Content-Type": "application/json",
        "X-Telegram-Init-Data": tg?.initData || "",
        "X-Widget-Id": state.wid || "",
        ...(state.isDev ? { "X-Dev-Preview": "1" } : {}),
      },
      options.headers || {}
    );

    const config = Object.assign({}, options, { headers });

    try {
      const response = await fetch(finalUrl, config);
      const data = await response.json();

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Ошибка запроса к серверу");
      }

      if (data.synced) {
        triggerSyncAnimation();
      }

      return data;
    } catch (err) {
      if (!err.message?.includes("запрос уже выполняется")) {
        showToast(err.message || "Ошибка соединения", true);
        haptic("error");
      }
      throw err;
    } finally {
      if (method !== "GET") {
        setTimeout(() => activePostRequests.delete(reqKey), 350);
      }
    }
  }

  // Load Initial Bootstrap Data
  async function loadBootstrap() {
    try {
      const res = await apiFetch("/api/bootstrap");
      state.bootstrap = res.data;
      state.statsCache = {};
      if (res.data?.tasks_counts) {
        state.tasksCounts = { ...(state.tasksCounts || {}), ...res.data.tasks_counts };
      }
      if (state.tasksFilter === "today") {
        state.tasksData = res.data?.tasks_today || [];
      } else if (state.activeTab === "tasks") {
        await loadTasksData();
      } else {
        state.tasksData = [];
      }
      updateHeader();
      updateFloatingFocusBar();
      renderCurrentView();
    } catch (err) {
      const appView = document.getElementById("app-view");
      if (appView) {
        appView.innerHTML = `
          <div class="card" style="text-align:center; padding: 24px;">
            <p style="color: var(--danger); font-weight:600;">Не удалось загрузить данные</p>
            <p style="font-size:0.8rem; color:var(--hint); margin-top:8px;">${escapeHtml(err.message)}</p>
            <button type="button" class="btn-timer-ctrl btn-primary" style="margin-top:16px;" id="btn-retry">Повторить</button>
          </div>
        `;
        document.getElementById("btn-retry")?.addEventListener("click", () => {
          loadBootstrap();
        });
      }
    }
  }

  // Header update
  function updateHeader() {
    const titleEl = document.getElementById("header-title");
    const dateEl = document.getElementById("header-date");
    if (!titleEl || !dateEl) return;

    const titles = {
      tasks: "Задачи",
      habits: state.isCheckinMode ? "Вечерний чек-ин" : "Мои привычки",
      health: "Здоровье и КБЖУ",
      stats: `Итоги (${state.statsPeriod || 7} дней)`,
      settings: "Настройки",
    };

    titleEl.textContent = titles[state.activeTab] || "Задачи";

    if (state.bootstrap?.local_date) {
      const shortD = formatShortDate(state.bootstrap.local_date, state.bootstrap.local_date);
      const parts = state.bootstrap.local_date.split("-");
      const months = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
      const humanD = parts.length === 3 ? `${parseInt(parts[2], 10)} ${months[parseInt(parts[1], 10) - 1] || parts[1]}` : state.bootstrap.local_date;
      dateEl.textContent = shortD === "Сегодня" ? `Сегодня, ${humanD}` : humanD;
    }
  }

  // Tab switching
  function setupTabs() {
    const tabs = document.querySelectorAll(".nav-btn");
    tabs.forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.tab === state.activeTab);
      tab.addEventListener("click", () => {
        const target = tab.dataset.tab;
        if (target === state.activeTab && !state.isCheckinMode) return;
        haptic("light");
        state.activeTab = target;
        state.isCheckinMode = false;

        tabs.forEach((t) => t.classList.toggle("active", t.dataset.tab === target));
        updateHeader();
        renderCurrentView();
        if (target === "tasks" && state.tasksFilter !== "today") {
          loadTasksData().then(() => {
            if (state.activeTab === "tasks") {
              renderTasksView(document.getElementById("app-view"));
            }
          });
        }
      });
    });
  }

  // Dispatch view rendering
  function renderCurrentView() {
    clearInterval(state.timerInterval);
    const appView = document.getElementById("app-view");
    if (!appView || !state.bootstrap) return;

    if (state.activeTab === "tasks") {
      renderTasksView(appView);
    } else if (state.activeTab === "habits") {
      renderHabitsView(appView);
    } else if (state.activeTab === "health") {
      renderHealthView(appView);
    } else if (state.activeTab === "stats") {
      renderStatsView(appView);
    } else if (state.activeTab === "settings") {
      renderSettingsView(appView);
    }
  }

  // =========================================================================
  // 0. FLOATING FOCUS BAR & FOCUS OVERLAY
  // =========================================================================
  function updateFloatingFocusBar() {
    const bar = document.getElementById("floating-focus-bar");
    if (!bar) return;

    const timer = state.bootstrap?.active_timer;
    if (!timer) {
      bar.classList.add("hidden");
      document.body.classList.remove("has-active-timer");
      clearInterval(state.floatingTimerInterval);
      state.floatingTimerInterval = null;
      document.getElementById("focus-overlay")?.classList.add("hidden");
      return;
    }

    bar.classList.remove("hidden");
    document.body.classList.add("has-active-timer");
    const titleEl = document.getElementById("focus-bar-title");
    const subEl = document.getElementById("focus-bar-sub");
    const dotEl = document.getElementById("focus-bar-dot");
    const timeEl = document.getElementById("focus-bar-time");
    const pauseBtn = document.getElementById("focus-bar-pause-btn");
    const stopBtn = document.getElementById("focus-bar-stop-btn");

    const targetName = timer.target_name || timer.habit_name || "Фокус-сессия";
    const targetType = timer.target_type === "task" ? "Задача" : "Привычка";
    const statusText = timer.is_paused ? "Пауза" : "В фокусе";

    if (titleEl) titleEl.textContent = targetName;
    if (subEl) subEl.textContent = `${targetType} · ${statusText}`;
    if (dotEl) dotEl.classList.toggle("paused", Boolean(timer.is_paused));
    if (pauseBtn) pauseBtn.innerHTML = timer.is_paused ? icon("play", "ui-icon-sm") : icon("pause", "ui-icon-sm");
    if (stopBtn) stopBtn.innerHTML = icon("stop", "ui-icon-sm");

    const ringEl = document.getElementById("focus-overlay-ring-progress");
    const ringCircumference = 2 * Math.PI * 88; // r=88 -> 552.92

    clearInterval(state.floatingTimerInterval);
    function tick() {
      const nowSec = Math.floor(Date.now() / 1000);
      const elapsed = timer.is_paused
        ? (timer.elapsed_before_pause || 0)
        : (timer.elapsed_before_pause || 0) + Math.max(0, nowSec - timer.started_at);
      const totalTarget = Math.max(1, timer.total_target_seconds || 1);
      const remaining = Math.max(0, totalTarget - elapsed);
      const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
      const ss = String(remaining % 60).padStart(2, "0");
      const timeStr = `${mm}:${ss}`;

      if (timeEl) timeEl.textContent = timeStr;
      const overlayTimer = document.getElementById("focus-overlay-timer");
      if (overlayTimer) overlayTimer.textContent = timeStr;

      if (ringEl) {
        const progressRatio = Math.min(1, Math.max(0, remaining / totalTarget));
        const offset = ringCircumference * (1 - progressRatio);
        ringEl.style.strokeDasharray = `${ringCircumference.toFixed(2)}`;
        ringEl.style.strokeDashoffset = `${offset.toFixed(2)}`;
      }

      if (remaining <= 0 && !timer.is_paused) {
        clearInterval(state.floatingTimerInterval);
        loadBootstrap();
      }
    }
    tick();
    if (!timer.is_paused) {
      state.floatingTimerInterval = setInterval(tick, 1000);
    }

    if (state.autoOpenFocusOverlay) {
      state.autoOpenFocusOverlay = false;
      openFocusOverlay();
    }
  }

  function openFocusOverlay() {
    const overlay = document.getElementById("focus-overlay");
    if (!overlay) return;
    const timer = state.bootstrap?.active_timer;
    if (!timer) return;

    haptic("light");
    overlay.classList.remove("hidden");
    const titleEl = document.getElementById("focus-overlay-title");
    const badgeEl = document.getElementById("focus-overlay-badge");
    const metaEl = document.getElementById("focus-overlay-meta");
    const pauseCtrl = document.getElementById("focus-ctrl-pause");
    const stopCtrl = document.getElementById("focus-ctrl-stop");

    if (titleEl) titleEl.textContent = timer.target_name || timer.habit_name || "Фокус";
    if (badgeEl) badgeEl.textContent = timer.target_type === "task" ? "Задача" : "Привычка";
    if (metaEl) metaEl.textContent = `Цель: ${Math.round(timer.total_target_seconds / 60)} мин`;
    if (pauseCtrl) pauseCtrl.innerHTML = timer.is_paused ? `${icon("play")} Продолжить` : `${icon("pause")} Пауза`;
    if (stopCtrl) stopCtrl.innerHTML = `${icon("stop")} Завершить`;
  }

  function closeFocusOverlay() {
    document.getElementById("focus-overlay")?.classList.add("hidden");
  }

  function setupFloatingFocusBarEvents() {
    document.getElementById("focus-bar-trigger")?.addEventListener("click", () => {
      openFocusOverlay();
    });

    document.getElementById("focus-bar-pause-btn")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      haptic("medium");
      const timer = state.bootstrap?.active_timer;
      if (!timer) return;
      try {
        const endpoint = timer.is_paused ? "/api/timer/resume" : "/api/timer/pause";
        await apiFetch(endpoint, { method: "POST" });
        await loadBootstrap();
      } catch (_) {}
    });

    document.getElementById("focus-bar-stop-btn")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      haptic("warning");
      await handleStopTimer();
    });

    document.getElementById("focus-overlay-dismiss-btn")?.addEventListener("click", closeFocusOverlay);
    document.getElementById("focus-overlay-close")?.addEventListener("click", closeFocusOverlay);

    document.getElementById("focus-ctrl-pause")?.addEventListener("click", async () => {
      haptic("medium");
      const timer = state.bootstrap?.active_timer;
      if (!timer) return;
      try {
        const endpoint = timer.is_paused ? "/api/timer/resume" : "/api/timer/pause";
        await apiFetch(endpoint, { method: "POST" });
        await loadBootstrap();
      } catch (_) {}
    });

    document.getElementById("focus-ctrl-add10")?.addEventListener("click", async () => {
      haptic("light");
      try {
        await apiFetch("/api/timer/add-10", { method: "POST" });
        showToast("+10 минут добавлено ⏱");
        await loadBootstrap();
      } catch (_) {}
    });

    document.getElementById("focus-ctrl-stop")?.addEventListener("click", async () => {
      haptic("warning");
      await handleStopTimer();
    });
  }

  async function handleStopTimer() {
    closeFocusOverlay();
    try {
      const res = await apiFetch("/api/timer/stop", { method: "POST" });
      if (res.data) {
        if (res.data.target_type === "task") {
          showToast(`Фокус завершен! +${res.data.actual_minutes} мин. ⏱`);
          if (confirm(`Сессия по задаче «${res.data.task_name}» завершена (${res.data.actual_minutes} мин).\nОтметить задачу выполненной?`)) {
            await apiFetch(`/api/tasks/${res.data.task_id}/toggle`, { method: "POST" });
          }
        } else {
          state.timerReflectionData = res.data;
          state.activeTab = "habits";
          document.querySelectorAll(".nav-btn").forEach((t) => t.classList.toggle("active", t.dataset.tab === "habits"));
          updateHeader();
          renderCurrentView();
        }
      }
      await loadBootstrap();
    } catch (_) {}
  }

  // =========================================================================
  // 1. TASKS VIEW (Todoist-Style with Subtasks & Lists)
  // =========================================================================
  async function loadTasksData() {
    try {
      let url = "/api/tasks";
      if (typeof state.tasksFilter === "number") {
        url += `?list_id=${state.tasksFilter}`;
      } else {
        url += `?view=${state.tasksFilter}`;
      }
      const res = await apiFetch(url);
      if (res.data) {
        state.tasksData = res.data.tasks || [];
        if (res.data.counts) {
          state.tasksCounts = { ...(state.tasksCounts || {}), ...res.data.counts };
        }
        if (state.tasksFilter === "today" && state.bootstrap) {
          state.bootstrap.tasks_today = state.tasksData;
        }
      }
    } catch (_) {
      state.tasksData = [];
    }
  }

  async function renderTasksView(container) {
    updateHeader();

    const lists = state.bootstrap?.task_lists || [];
    const counts = state.tasksCounts || state.bootstrap?.tasks_counts || {};
    const todayTasks = state.bootstrap?.tasks_today || [];

    const isToday = state.tasksFilter === "today";
    const isAll = state.tasksFilter === "all";
    const isInbox = state.tasksFilter === "inbox";

    const hasCustomLists = lists.some((l) => !l.is_inbox);
    const todayCount = counts.today_total !== undefined ? counts.today_total : todayTasks.length;
    const allCount = counts.all_total !== undefined ? counts.all_total : (counts.all_active || 0);
    const inboxCount = counts.inbox_total;

    let chipsHtml = `
      <div class="task-chips-bar ${hasCustomLists ? "has-custom-lists" : ""}">
        <button type="button" class="task-chip ${isToday ? "active" : ""}" data-filter="today">
          ${icon("calendar", "ui-icon-sm")} Сегодня <span class="task-chip-count">(${todayCount})</span>
        </button>
        <button type="button" class="task-chip ${isAll ? "active" : ""}" data-filter="all">
          ${icon("layers", "ui-icon-sm")} Все <span class="task-chip-count">(${allCount})</span>
        </button>
        <button type="button" class="task-chip ${isInbox ? "active" : ""}" data-filter="inbox">
          ${icon("inbox", "ui-icon-sm")} Входящие${inboxCount !== undefined ? ` <span class="task-chip-count">(${inboxCount})</span>` : ""}
        </button>
    `;

    lists.forEach((l) => {
      if (l.is_inbox) return;
      const isActive = state.tasksFilter === l.id;
      chipsHtml += `
        <button type="button" class="task-chip ${isActive ? "active" : ""}" data-filter="${l.id}">
          ${escapeHtml(l.icon || "📁")} ${escapeHtml(l.name)}
        </button>
      `;
    });

    chipsHtml += `
        <button type="button" class="task-chip task-chip-dashed" id="btn-create-list">
          ${icon("plus", "ui-icon-sm")} Список
        </button>
      </div>
    `;

    let overdueBannerHtml = "";
    const overdueCount = counts.overdue || 0;
    if (isToday && overdueCount > 0) {
      overdueBannerHtml = `
        <div class="task-overdue-banner">
          <div class="task-overdue-text">
            ${icon("alert")} <span>Просрочено: <b>${overdueCount}</b></span>
          </div>
          <button type="button" class="btn-defer-inline" id="btn-defer-overdue-tasks">На сегодня</button>
        </div>
      `;
    }

    function getDateLabel() {
      if (state.quickTaskDateType === "none") return "Без даты";
      if (state.quickTaskDateType === "today") {
        return state.quickTaskCustomTime ? `Сегодня, ${state.quickTaskCustomTime}` : "Сегодня";
      }
      if (state.quickTaskDateType === "tomorrow") {
        return state.quickTaskCustomTime ? `Завтра, ${state.quickTaskCustomTime}` : "Завтра";
      }
      if (state.quickTaskDateType === "custom" && state.quickTaskCustomDate) {
        const formatted = formatShortDate(state.quickTaskCustomDate, state.bootstrap?.local_date);
        return state.quickTaskCustomTime ? `${formatted}, ${state.quickTaskCustomTime}` : formatted;
      }
      return "Дата";
    }

    const estLabels = { 15: "15м", 25: "25м", 45: "45м", 60: "1ч", null: "Таймер" };

    const quickAddHtml = `
      <div class="task-quick-add-box">
        <div class="task-input-row">
          <input type="text" class="task-quick-input" id="task-quick-title-input" placeholder="+ Новая задача..." value="${escapeHtml(state.quickTaskDraftTitle || "")}" autocomplete="off">
          <button type="button" class="btn-add-task" id="btn-submit-quick-task" title="Добавить">${icon("plus", "ui-icon-lg")}</button>
        </div>
        <div class="task-add-chips-row">
          <button type="button" class="task-add-chip-btn ${state.quickTaskDateType !== "none" ? "selected" : ""}" id="chip-task-date">
            ${icon("calendar", "ui-icon-sm")} ${escapeHtml(getDateLabel())} ${icon("chevronDown", "ui-icon-sm")}
          </button>

          <!-- Native Date & Time Picker Popover -->
          <div class="task-date-picker-popover ${state.isDatePickerOpen ? "" : "hidden"}" id="task-date-popover">
            <div class="date-popover-quick-grid">
              <button type="button" class="btn-date-quick ${state.quickTaskDateType === "today" ? "active" : ""}" data-date-quick="today">Сегодня</button>
              <button type="button" class="btn-date-quick ${state.quickTaskDateType === "tomorrow" ? "active" : ""}" data-date-quick="tomorrow">Завтра</button>
              <button type="button" class="btn-date-quick ${state.quickTaskDateType === "none" ? "active" : ""}" data-date-quick="none">Без даты</button>
            </div>
            <div class="date-popover-native-row">
              <span class="date-popover-native-label">Выбрать дату и время:</span>
              <div class="date-popover-inputs">
                <input type="date" class="input-native-date" id="input-task-custom-date" value="${state.quickTaskCustomDate || (state.quickTaskDateType === "today" ? (state.bootstrap?.local_date || "") : "")}">
                <input type="time" class="input-native-time" id="input-task-custom-time" value="${state.quickTaskCustomTime || ""}" placeholder="Время">
              </div>
            </div>
            <div class="date-popover-actions">
              <button type="button" class="btn-date-popover-ok" id="btn-date-popover-done">Готово</button>
            </div>
          </div>

          <button type="button" class="task-add-chip-btn ${state.quickTaskEstimate ? "selected" : ""}" id="chip-task-est">
            ${icon("clock", "ui-icon-sm")} ${estLabels[state.quickTaskEstimate] || "Таймер"}
          </button>
          ${(() => {
            const activeList = lists.find((l) => !l.is_inbox && l.id === state.quickTaskListId);
            const listLabel = activeList ? `${activeList.icon || ""} ${activeList.name}`.trim() : "Входящие";
            return `
              <button type="button" class="task-add-chip-btn ${activeList ? "selected" : ""}" id="chip-task-list">
                ${icon("inbox", "ui-icon-sm")} ${escapeHtml(listLabel)} ${icon("chevronDown", "ui-icon-sm")}
              </button>
              <div class="task-list-popover ${state.isListPickerOpen ? "" : "hidden"}" id="task-list-popover">
                <button type="button" class="btn-list-option ${!state.quickTaskListId ? "active" : ""}" data-list-option="">
                  ${icon("inbox", "ui-icon-sm")} Входящие
                </button>
                ${lists
                  .filter((l) => !l.is_inbox)
                  .map(
                    (l) => `
                  <button type="button" class="btn-list-option ${state.quickTaskListId === l.id ? "active" : ""}" data-list-option="${l.id}">
                    <span>${escapeHtml(l.icon || "📁")}</span> ${escapeHtml(l.name)}
                  </button>`
                  )
                  .join("")}
              </div>
            `;
          })()}
        </div>
      </div>
    `;

    let tasksToRender = state.tasksData;
    if (isToday && (!state.tasksData || state.tasksData.length === 0)) {
      tasksToRender = todayTasks;
    }

    let tasksListHtml = "";
    if (!tasksToRender || tasksToRender.length === 0) {
      tasksListHtml = `
        <div class="empty-state-box">
          <span class="empty-state-icon">🎉</span>
          <p class="empty-state-title">Все задачи выполнены!</p>
          <p class="empty-state-sub">Добавьте новую задачу в поле выше или командой /t в чате бота</p>
        </div>
      `;
    } else {
      tasksListHtml = '<div class="task-items-list">';
      tasksToRender.forEach((t) => {
        const isComp = Boolean(t.is_completed);
        const subtasks = t.subtasks || [];
        const isExpanded = state.expandedTasks.has(t.id);
        const subCompletedCount = subtasks.filter((s) => s.is_completed).length;

        let metaHtml = "";
        if (t.due_date) {
          const isOverdue = Boolean(t.is_overdue) && !isComp;
          const isDueToday = t.due_date === state.bootstrap.local_date;
          const cls = isOverdue ? "overdue" : (isDueToday ? "today" : "");
          const dLabel = formatShortDate(t.due_date, state.bootstrap.local_date);
          metaHtml += `<span class="task-meta-pill ${cls}">${icon("calendar", "ui-icon-sm")} ${escapeHtml(dLabel)}</span>`;
        }
        if (t.due_time) {
          metaHtml += `<span class="task-meta-pill">${icon("clock", "ui-icon-sm")} ${escapeHtml(t.due_time)}</span>`;
        }
        if (t.estimated_minutes) {
          metaHtml += `<span class="task-meta-pill">${icon("clock", "ui-icon-sm")} ${t.estimated_minutes}м</span>`;
        }
        if (t.spent_minutes > 0) {
          metaHtml += `<span class="task-meta-pill spent">${icon("flame", "ui-icon-sm")} ${t.spent_minutes}м</span>`;
        }
        if (t.list_name && !t.is_inbox) {
          metaHtml += `<span class="task-meta-pill">${escapeHtml(t.list_icon || "")} ${escapeHtml(t.list_name)}</span>`;
        }
        if (t.recurrence && t.recurrence !== "none") {
          metaHtml += `<span class="task-meta-pill" title="Повторяющаяся">${icon("repeat", "ui-icon-sm")}</span>`;
        }

        let subtasksBadgeHtml = "";
        if (subtasks.length > 0) {
          subtasksBadgeHtml = `
            <button type="button" class="task-subtasks-toggle" data-task-id="${t.id}">
              ${icon(isExpanded ? "chevronUp" : "chevronDown", "ui-icon-sm")} ${subCompletedCount}/${subtasks.length} подзадач
            </button>
          `;
        } else {
          subtasksBadgeHtml = `
            <button type="button" class="task-subtasks-toggle empty" data-task-id="${t.id}">
              + подзадача
            </button>
          `;
        }

        let subtasksListHtml = "";
        if (isExpanded) {
          subtasksListHtml = `
            <div class="task-subtasks-wrap" id="subtasks-wrap-${t.id}">
              ${subtasks.map((s) => `
                <div class="subtask-item-row">
                  <span class="subtask-checkbox ${s.is_completed ? "checked" : ""}" data-subtask-id="${s.id}" data-task-id="${t.id}"></span>
                  <span class="subtask-title-text ${s.is_completed ? "completed" : ""}">${escapeHtml(s.title)}</span>
                  <button type="button" class="btn-subtask-del" data-subtask-del="${s.id}" data-task-id="${t.id}" title="Удалить">${icon("close", "ui-icon-sm")}</button>
                </div>
              `).join("")}
              <div class="subtask-add-row">
                <input type="text" class="subtask-add-input" placeholder="+ Добавить подзадачу" data-subtask-add-input="${t.id}">
              </div>
            </div>
          `;
        }

        tasksListHtml += `
          <div class="task-card ${isComp ? "completed" : ""}" id="task-card-${t.id}">
            <div class="task-main-row">
              <span class="task-checkbox-custom ${isComp ? "checked" : ""}" data-task-toggle="${t.id}"></span>
              <div class="task-details-col">
                <div class="task-title-text">${escapeHtml(t.title)}</div>
                <div class="task-meta-row">
                  ${metaHtml}
                  ${subtasksBadgeHtml}
                </div>
              </div>
              <div class="task-actions-col">
                ${(!isComp && t.estimated_minutes) ? `<button type="button" class="btn-task-focus" data-task-focus="${t.id}" title="Фокус-таймер">${icon("clock", "ui-icon-sm")} Фокус</button>` : ""}
                <button type="button" class="btn-task-icon" data-task-del="${t.id}" title="Удалить задачу">${icon("trash")}</button>
              </div>
            </div>
            ${subtasksListHtml}
          </div>
        `;
      });
      tasksListHtml += '</div>';
    }

    container.innerHTML = `
      ${chipsHtml}
      ${overdueBannerHtml}
      ${quickAddHtml}
      ${tasksListHtml}
    `;

    setupTasksEvents(container);
  }

  function setupTasksEvents(container) {
    // Filter chips
    container.querySelectorAll(".task-chip[data-filter]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        haptic("light");
        const f = btn.dataset.filter;
        state.tasksFilter = (f === "today" || f === "all" || f === "inbox") ? f : parseInt(f, 10);
        await loadTasksData();
        renderTasksView(container);
      });
    });

    // Create custom list
    document.getElementById("btn-create-list")?.addEventListener("click", async () => {
      haptic("light");
      const name = prompt("Введите название нового списка задач:");
      if (!name || !name.trim()) return;
      try {
        await apiFetch("/api/task-lists", {
          method: "POST",
          body: JSON.stringify({ name: name.trim(), icon: "📁" }),
        });
        showToast("Список создан! 📁");
        await loadBootstrap();
      } catch (_) {}
    });

    // Defer overdue tasks
    document.getElementById("btn-defer-overdue-tasks")?.addEventListener("click", async () => {
      haptic("medium");
      try {
        const res = await apiFetch("/api/tasks/defer-today", { method: "POST" });
        showToast(`Перенесено задач: ${res.deferred_count || 0} 📅`);
        await loadBootstrap();
        await loadTasksData();
        renderTasksView(container);
      } catch (_) {}
    });

    // Quick add chips & Date Popover
    const chipDateBtn = document.getElementById("chip-task-date");
    const datePopover = document.getElementById("task-date-popover");
    const titleInput = document.getElementById("task-quick-title-input");

    // Track input text dynamically so re-rendering keeps user input
    titleInput?.addEventListener("input", (e) => {
      state.quickTaskDraftTitle = e.target.value;
    });

    // Helper: validate whether chosen date + time is in the past
    function isChosenDateTimePast(dateStr, timeStr) {
      if (!dateStr || !timeStr) return false;
      const todayStr = state.bootstrap?.local_date;
      if (dateStr < todayStr) return true;
      if (dateStr === todayStr) {
        // Compare with local current time (HH:MM)
        const now = new Date();
        const curHM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        return timeStr < curHM;
      }
      return false;
    }

    chipDateBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      haptic("light");
      if (titleInput) state.quickTaskDraftTitle = titleInput.value;
      state.isListPickerOpen = false;
      document.getElementById("task-list-popover")?.classList.add("hidden");
      state.isDatePickerOpen = !state.isDatePickerOpen;
      if (datePopover) {
        datePopover.classList.toggle("hidden", !state.isDatePickerOpen);
      }
    });

    // Quick date selection buttons inside popover
    container.querySelectorAll(".btn-date-quick[data-date-quick]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        haptic("light");
        if (titleInput) state.quickTaskDraftTitle = titleInput.value;
        const type = btn.dataset.dateQuick;
        state.quickTaskDateType = type;
        if (type === "today") {
          state.quickTaskCustomDate = state.bootstrap?.local_date || "";
        } else if (type === "tomorrow") {
          const d = new Date(state.bootstrap?.local_date || new Date().toISOString().split("T")[0]);
          d.setDate(d.getDate() + 1);
          state.quickTaskCustomDate = d.toISOString().split("T")[0];
        } else if (type === "none") {
          state.quickTaskCustomDate = "";
          state.quickTaskCustomTime = "";
        }
        state.isDatePickerOpen = false;
        renderTasksView(container);
      });
    });

    // Native Date & Time input change handlers
    document.getElementById("input-task-custom-date")?.addEventListener("change", (e) => {
      const val = e.target.value;
      if (val) {
        state.quickTaskCustomDate = val;
        const todayStr = state.bootstrap?.local_date;
        if (val === todayStr) {
          state.quickTaskDateType = "today";
        } else {
          state.quickTaskDateType = "custom";
        }
      }
    });

    document.getElementById("input-task-custom-time")?.addEventListener("change", (e) => {
      const timeVal = e.target.value || "";
      const targetDate = state.quickTaskDateType === "today"
        ? state.bootstrap?.local_date
        : (state.quickTaskDateType === "tomorrow"
            ? (() => { const d = new Date(state.bootstrap?.local_date); d.setDate(d.getDate() + 1); return d.toISOString().split("T")[0]; })()
            : state.quickTaskCustomDate);

      if (timeVal && isChosenDateTimePast(targetDate, timeVal)) {
        showToast("⚠️ Выбранное время уже прошло!", true);
      }
      state.quickTaskCustomTime = timeVal;
    });

    document.getElementById("btn-date-popover-done")?.addEventListener("click", (e) => {
      e.stopPropagation();
      haptic("light");
      if (titleInput) state.quickTaskDraftTitle = titleInput.value;
      const dateVal = document.getElementById("input-task-custom-date")?.value;
      const timeVal = document.getElementById("input-task-custom-time")?.value;
      if (dateVal) {
        state.quickTaskCustomDate = dateVal;
        const todayStr = state.bootstrap?.local_date;
        if (dateVal === todayStr) {
          state.quickTaskDateType = "today";
        } else {
          state.quickTaskDateType = "custom";
        }
      }

      if (timeVal) {
        const targetDate = state.quickTaskDateType === "today"
          ? state.bootstrap?.local_date
          : (state.quickTaskDateType === "tomorrow"
              ? (() => { const d = new Date(state.bootstrap?.local_date); d.setDate(d.getDate() + 1); return d.toISOString().split("T")[0]; })()
              : state.quickTaskCustomDate);

        if (isChosenDateTimePast(targetDate, timeVal)) {
          showToast("⚠️ Время уже прошло! Укажите будущее время", true);
          return;
        }
      }

      state.quickTaskCustomTime = timeVal || "";
      state.isDatePickerOpen = false;
      renderTasksView(container);
    });

    // Close popovers when clicking outside
    const listPopover = document.getElementById("task-list-popover");
    const chipListBtn = document.getElementById("chip-task-list");

    const handleDocumentClick = (e) => {
      if (state.isDatePickerOpen && !e.target.closest("#task-date-popover") && !e.target.closest("#chip-task-date")) {
        state.isDatePickerOpen = false;
        if (datePopover) datePopover.classList.add("hidden");
      }
      if (state.isListPickerOpen && !e.target.closest("#task-list-popover") && !e.target.closest("#chip-task-list")) {
        state.isListPickerOpen = false;
        if (listPopover) listPopover.classList.add("hidden");
      }
    };
    document.removeEventListener("click", container._datePickerCloser);
    container._datePickerCloser = handleDocumentClick;
    document.addEventListener("click", handleDocumentClick);

    document.getElementById("chip-task-est")?.addEventListener("click", () => {
      haptic("light");
      if (titleInput) state.quickTaskDraftTitle = titleInput.value;
      const cycle = [null, 15, 25, 45, 60];
      const nextIdx = (cycle.indexOf(state.quickTaskEstimate) + 1) % cycle.length;
      state.quickTaskEstimate = cycle[nextIdx];
      renderTasksView(container);
    });

    chipListBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      haptic("light");
      if (titleInput) state.quickTaskDraftTitle = titleInput.value;
      state.isDatePickerOpen = false;
      if (datePopover) datePopover.classList.add("hidden");
      state.isListPickerOpen = !state.isListPickerOpen;
      if (listPopover) listPopover.classList.toggle("hidden", !state.isListPickerOpen);
    });

    container.querySelectorAll(".btn-list-option[data-list-option]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        haptic("light");
        if (titleInput) state.quickTaskDraftTitle = titleInput.value;
        const val = btn.dataset.listOption;
        state.quickTaskListId = val ? parseInt(val, 10) : null;
        state.isListPickerOpen = false;
        renderTasksView(container);
      });
    });

    // Quick task submit
    async function submitQuickTask() {
      const input = document.getElementById("task-quick-title-input");
      const rawTitle = (input?.value || state.quickTaskDraftTitle || "").trim();
      if (!rawTitle) return;

      let dueDate = null;
      if (state.quickTaskDateType === "today") {
        dueDate = state.bootstrap?.local_date;
      } else if (state.quickTaskDateType === "tomorrow") {
        const d = new Date(state.bootstrap?.local_date || new Date().toISOString().split("T")[0]);
        d.setDate(d.getDate() + 1);
        dueDate = d.toISOString().split("T")[0];
      } else if (state.quickTaskDateType === "custom" && state.quickTaskCustomDate) {
        dueDate = state.quickTaskCustomDate;
      }

      const dueTime = state.quickTaskCustomTime || null;

      if (dueDate && dueTime && isChosenDateTimePast(dueDate, dueTime)) {
        haptic("error");
        showToast("⚠️ Нельзя установить время в прошлом!", true);
        return;
      }

      haptic("medium");
      const listId = state.quickTaskListId;

      try {
        await apiFetch("/api/tasks", {
          method: "POST",
          body: JSON.stringify({
            title: rawTitle,
            list_id: listId,
            due_date: dueDate,
            due_time: dueTime,
            estimated_minutes: state.quickTaskEstimate,
          }),
        });
        showToast("Задача создана! ✅");
        state.quickTaskDraftTitle = "";
        if (input) input.value = "";
        state.isDatePickerOpen = false;
        await loadBootstrap();
        await loadTasksData();
        renderTasksView(container);
      } catch (_) {}
    }

    document.getElementById("btn-submit-quick-task")?.addEventListener("click", submitQuickTask);
    document.getElementById("task-quick-title-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        submitQuickTask();
      }
    });

    // Toggle task complete
    container.querySelectorAll("[data-task-toggle]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        haptic("success");
        const taskId = btn.dataset.taskToggle;
        try {
          const res = await apiFetch(`/api/tasks/${taskId}/toggle`, { method: "POST" });
          if (res.data?.recurrence && res.data.recurrence !== "none") {
            showToast("🔄 Задача перенесена на следующий цикл!");
          }
          await loadBootstrap();
          await loadTasksData();
          renderTasksView(container);
        } catch (_) {}
      });
    });

    // Start focus timer for task
    container.querySelectorAll("[data-task-focus]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        haptic("medium");
        const taskId = parseInt(btn.dataset.taskFocus, 10);
        try {
          await apiFetch("/api/timer/start", {
            method: "POST",
            body: JSON.stringify({ task_id: taskId }),
          });
          showToast("⏱ Фокус-сессия запущена!");
          await loadBootstrap();
        } catch (_) {}
      });
    });

    // Delete task
    container.querySelectorAll("[data-task-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const taskId = btn.dataset.taskDel;
        if (confirm("Удалить эту задачу?")) {
          haptic("warning");
          try {
            await apiFetch(`/api/tasks/${taskId}`, { method: "DELETE" });
            showToast("Задача удалена 🗑");
            await loadBootstrap();
            await loadTasksData();
            renderTasksView(container);
          } catch (_) {}
        }
      });
    });

    // Expand / collapse subtasks
    container.querySelectorAll(".task-subtasks-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("light");
        const taskId = parseInt(btn.dataset.taskId, 10);
        if (state.expandedTasks.has(taskId)) {
          state.expandedTasks.delete(taskId);
        } else {
          state.expandedTasks.add(taskId);
        }
        renderTasksView(container);
      });
    });

    // Toggle subtask checkbox
    container.querySelectorAll(".subtask-checkbox[data-subtask-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        haptic("light");
        const subId = btn.dataset.subtaskId;
        const isChecked = btn.classList.contains("checked");
        try {
          await apiFetch(`/api/subtasks/${subId}`, {
            method: "PATCH",
            body: JSON.stringify({ is_completed: !isChecked }),
          });
          await loadBootstrap();
          await loadTasksData();
          renderTasksView(container);
        } catch (_) {}
      });
    });

    // Delete subtask
    container.querySelectorAll("[data-subtask-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        haptic("light");
        const subId = btn.dataset.subtaskDel;
        try {
          await apiFetch(`/api/subtasks/${subId}`, { method: "DELETE" });
          await loadBootstrap();
          await loadTasksData();
          renderTasksView(container);
        } catch (_) {}
      });
    });

    // Add subtask on Enter
    container.querySelectorAll("[data-subtask-add-input]").forEach((inp) => {
      inp.addEventListener("keydown", async (e) => {
        if (e.key === "Enter") {
          const val = inp.value.trim();
          if (!val) return;
          const taskId = inp.dataset.subtaskAddInput;
          haptic("light");
          try {
            await apiFetch(`/api/tasks/${taskId}/subtasks`, {
              method: "POST",
              body: JSON.stringify({ title: val }),
            });
            inp.value = "";
            await loadBootstrap();
            await loadTasksData();
            renderTasksView(container);
          } catch (_) {}
        }
      });
    });
  }

  // =========================================================================
  // 2. HABITS VIEW
  // =========================================================================
  function renderHabitsView(container) {
    const b = state.bootstrap;
    const habits = state.filterHabits === "today" ? b.habits_today : b.habits_all;
    const completedCount = b.habits_today.filter((h) => h.is_completed || h.is_frozen_today).length;
    const totalToday = b.habits_today.length;
    const progressPercent = totalToday > 0 ? Math.round((completedCount / totalToday) * 100) : 100;
    const freezesLeft = b.user?.freezes_left || 0;

    let checkinBannerHtml = "";
    if (state.isCheckinMode) {
      const calPercent = b.nutrition.goals.target_calories > 0
        ? Math.round((b.nutrition.summary.total_calories / b.nutrition.goals.target_calories) * 100)
        : 0;
      const waterPercent = b.water.target_ml > 0
        ? Math.round((b.water.current_ml / b.water.target_ml) * 100)
        : 0;

      checkinBannerHtml = `
        <div class="card checkin-banner">
          <div class="card-header">
            <span class="card-title">${icon("moon")} Вечерний чек-ин</span>
            <span class="badge badge-success">${completedCount}/${totalToday} закрыто</span>
          </div>
          <p class="empty-state-sub" style="max-width:none;">
            Проверьте выполненные привычки за день. 
            Питание: <b>${b.nutrition.summary.total_calories} ккал</b> (${calPercent}%), 
            Вода: <b>${b.water.current_ml} мл</b> (${waterPercent}%).
          </p>
        </div>
      `;
    }

    let habitsListHtml = "";
    if (habits.length === 0) {
      habitsListHtml = `
        <div class="card empty-state-box">
          <span class="empty-state-icon">🌴</span>
          <p class="empty-state-title">
            ${state.filterHabits === "today" ? "На сегодня нет запланированных привычек" : "У вас пока нет созданных привычек"}
          </p>
          <p class="empty-state-sub">Нажмите «+ Привычка», чтобы добавить первую</p>
        </div>
      `;
    } else {
      habitsListHtml = habits
        .map((h) => {
          const isDone = Boolean(h.is_completed);
          const isFrozen = Boolean(h.is_frozen_today);
          const isExpanded = state.expandedHabitId === h.id;
          const isChecklist = h.habit_type === "checklist";

          let statusBadge = "";
          if (isFrozen) {
            statusBadge = `<span class="badge badge-ice">${icon("snowflake", "ui-icon-sm")} Заморожено</span>`;
          } else if (isDone) {
            statusBadge = `<span class="badge badge-success">${icon("check", "ui-icon-sm")} Выполнено</span>`;
          }

          let metaHtml = "";
          let actionControl = "";

          if (isChecklist) {
            const cur = h.spent_minutes || 0;
            const tgt = h.target_repeats || 1;
            metaHtml = `<span>Цель: ${tgt} раз(а)</span><span>•</span><span class="row-between" style="gap:3px;">${icon("flame", "ui-icon-sm")} ${h.streak_days || 0} дн.</span>`;
            actionControl = `
              <button type="button" class="habit-check-btn ${isDone ? "checked" : ""}" data-check-id="${h.id}" title="+1">
                ${isDone ? icon("check") : `${cur}/${tgt}`}
              </button>
            `;
          } else {
            const spent = h.spent_minutes || 0;
            const tgt = h.target_minutes || 30;
            const percent = Math.min(100, Math.round((spent / tgt) * 100));
            metaHtml = `<span>${spent}/${tgt} мин (${percent}%)</span><span>•</span><span class="row-between" style="gap:3px;">${icon("flame", "ui-icon-sm")} ${h.streak_days || 0} дн.</span>`;
            actionControl = `
              <button type="button" class="habit-play-btn" data-play-id="${h.id}" title="Запустить таймер">
                ${icon("play", "ui-icon-sm")}
              </button>
            `;
          }

          const actionPanelHtml = isExpanded
            ? `
            <div class="habit-actions-panel">
              <button type="button" class="action-chip-btn" data-action="check" data-id="${h.id}">${icon("check", "ui-icon-sm")} Выполнить</button>
              ${!isFrozen && !isDone ? `<button type="button" class="action-chip-btn" data-action="freeze" data-id="${h.id}">${icon("snowflake", "ui-icon-sm")} Заморозить</button>` : ""}
              <button type="button" class="action-chip-btn" data-action="edit" data-id="${h.id}">${icon("edit", "ui-icon-sm")} Изменить</button>
              <button type="button" class="action-chip-btn danger" data-action="delete" data-id="${h.id}">${icon("trash", "ui-icon-sm")} Удалить</button>
            </div>
          `
            : "";

          return `
            <div class="habit-item ${isDone ? "is-completed" : ""} ${isFrozen ? "is-frozen" : ""}" data-habit-row="${h.id}">
              <div class="habit-main-row">
                <div class="habit-info" data-toggle-expand="${h.id}">
                  <div class="habit-title-line">
                    <span>${escapeHtml(h.name)}</span>
                    ${statusBadge}
                  </div>
                  <div class="habit-meta-line">
                    ${metaHtml}
                  </div>
                </div>
                ${actionControl}
              </div>
              ${actionPanelHtml}
            </div>
          `;
        })
        .join("");
    }

    // New habit form container
    let formHtml = "";
    if (state.showNewHabitForm || state.editingHabit) {
      const isEditing = Boolean(state.editingHabit);
      const habit = state.editingHabit || {};
      const formTitle = isEditing ? `Редактирование: ${escapeHtml(habit.name || "")}` : "Новая привычка";
      const htype = habit.habit_type || "duration";
      const nameVal = habit.name || "";
      const minVal = habit.target_minutes || 30;
      const repsVal = habit.target_repeats || 1;
      const daysVal = habit.active_days || "1,2,3,4,5,6,7";

      formHtml = `
        <div class="card" id="habit-form-card" style="border-color: color-mix(in srgb, var(--accent) 55%, transparent);">
          <div class="card-header">
            <span class="card-title">${formTitle}</span>
            <button type="button" class="action-chip-btn" id="btn-close-form">${icon("close", "ui-icon-sm")}</button>
          </div>
          <div class="form-group">
            <label class="form-label">Название привычки</label>
            <input type="text" class="form-input" id="form-habit-name" value="${escapeHtml(nameVal)}" placeholder="Например: Чтение книги" maxlength="64">
          </div>
          
          <div class="form-group">
            <label class="form-label">Тип привычки</label>
            <div class="pill-group pill-group-full">
              <button type="button" class="pill-btn ${htype === "duration" ? "active" : ""}" id="btn-type-duration">${icon("clock", "ui-icon-sm")} Таймер</button>
              <button type="button" class="pill-btn ${htype === "checklist" ? "active" : ""}" id="btn-type-checklist">${icon("check", "ui-icon-sm")} Чек-лист</button>
            </div>
          </div>

          <div class="form-group" id="group-target-minutes" style="${htype === "checklist" ? "display:none;" : ""}">
            <label class="form-label">Цель (минут в день)</label>
            <input type="number" class="form-input" id="form-habit-minutes" value="${minVal}" min="1" max="720">
          </div>

          <div class="form-group" id="group-target-repeats" style="${htype === "duration" ? "display:none;" : ""}">
            <label class="form-label">Повторений в день</label>
            <input type="number" class="form-input" id="form-habit-repeats" value="${repsVal}" min="1" max="20">
          </div>

          <div class="form-group">
            <label class="form-label">Активные дни недели</label>
            <div class="pill-group pill-group-full" style="margin-bottom: 6px;">
              <button type="button" class="pill-btn" id="preset-days-all">Все</button>
              <button type="button" class="pill-btn" id="preset-days-work">Будни</button>
              <button type="button" class="pill-btn" id="preset-days-rest">Выходные</button>
            </div>
            <div style="display:flex; gap:4px; justify-content:space-between;" id="days-pills-row">
              ${[1, 2, 3, 4, 5, 6, 7]
                .map((d) => {
                  const labels = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
                  const isAct = daysVal.split(",").includes(String(d));
                  return `<button type="button" class="pill-btn ${isAct ? "active" : ""}" data-day="${d}" style="flex:1; padding:6px 4px;">${labels[d - 1]}</button>`;
                })
                .join("")}
            </div>
          </div>

          <div style="display:flex; gap:8px; margin-top:6px;">
            <button type="button" class="btn-timer-ctrl btn-primary" id="btn-save-habit">Сохранить</button>
            <button type="button" class="btn-timer-ctrl btn-secondary" id="btn-cancel-habit">Отмена</button>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      ${checkinBannerHtml}
      
      <!-- Summary Card -->
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <span>Прогресс сегодня</span>
            <span class="badge badge-success">${completedCount} / ${totalToday}</span>
          </div>
          <span class="badge badge-ice" title="Заморозок стрика доступно">${icon("snowflake", "ui-icon-sm")} ${freezesLeft}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${progressPercent === 100 ? "completed" : ""}" style="width: ${progressPercent}%;"></div>
        </div>
        <div class="habits-filter-row">
          <div class="pill-group">
            <button type="button" class="pill-btn ${state.filterHabits === "today" ? "active" : ""}" id="filter-today">Сегодня</button>
            <button type="button" class="pill-btn ${state.filterHabits === "all" ? "active" : ""}" id="filter-all">Все привычки</button>
          </div>
          <button type="button" class="btn-add-habit" id="btn-open-new-habit">
            ${icon("plus", "ui-icon-sm")} <span>Привычка</span>
          </button>
        </div>
      </div>

      ${formHtml}

      <!-- Habits List -->
      <div class="stack-col">
        ${habitsListHtml}
      </div>
    `;

    // Bind event handlers for Habits
    document.getElementById("filter-today")?.addEventListener("click", () => {
      state.filterHabits = "today";
      renderHabitsView(container);
    });

    document.getElementById("filter-all")?.addEventListener("click", () => {
      state.filterHabits = "all";
      renderHabitsView(container);
    });

    document.getElementById("btn-open-new-habit")?.addEventListener("click", () => {
      haptic("light");
      state.showNewHabitForm = !state.showNewHabitForm;
      state.editingHabit = null;
      renderHabitsView(container);
    });

    // Check habit button
    container.querySelectorAll("[data-check-id]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        haptic("medium");
        const hid = btn.dataset.checkId;
        try {
          await apiFetch(`/api/habits/${hid}/check`, { method: "POST" });
          haptic("success");
          await loadBootstrap();
        } catch (_) {}
      });
    });

    // Play button for duration habit -> launches timer
    container.querySelectorAll("[data-play-id]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        haptic("medium");
        const hid = btn.dataset.playId;
        try {
          await apiFetch("/api/timer/start", {
            method: "POST",
            body: JSON.stringify({ habit_id: parseInt(hid, 10) }),
          });
          haptic("success");
          state.activeTab = "timer";
          document.querySelectorAll(".nav-btn").forEach((t) => t.classList.toggle("active", t.dataset.tab === "timer"));
          updateHeader();
          await loadBootstrap();
        } catch (_) {}
      });
    });

    // Toggle expand action panel
    container.querySelectorAll("[data-toggle-expand]").forEach((el) => {
      el.addEventListener("click", () => {
        haptic("light");
        const hid = parseInt(el.dataset.toggleExpand, 10);
        state.expandedHabitId = state.expandedHabitId === hid ? null : hid;
        renderHabitsView(container);
      });
    });

    // Action panel buttons
    container.querySelectorAll(".action-chip-btn[data-action]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const action = btn.dataset.action;
        const hid = parseInt(btn.dataset.id, 10);

        if (action === "check") {
          haptic("medium");
          try {
            await apiFetch(`/api/habits/${hid}/check`, { method: "POST" });
            haptic("success");
            await loadBootstrap();
          } catch (_) {}
        } else if (action === "freeze") {
          haptic("medium");
          try {
            const res = await apiFetch(`/api/habits/${hid}/freeze`, { method: "POST" });
            showToast(res.message || "Заморожено! ❄️");
            haptic("success");
            await loadBootstrap();
          } catch (_) {}
        } else if (action === "edit") {
          haptic("light");
          const habit = b.habits_all.find((h) => h.id === hid);
          if (habit) {
            state.editingHabit = habit;
            state.showNewHabitForm = false;
            renderHabitsView(container);
          }
        } else if (action === "delete") {
          if (!confirm("Удалить привычку?")) return;
          haptic("warning");
          try {
            await apiFetch(`/api/habits/${hid}`, { method: "DELETE" });
            showToast("Привычка удалена");
            await loadBootstrap();
          } catch (_) {}
        }
      });
    });

    // Form handlers
    if (state.showNewHabitForm || state.editingHabit) {
      setupHabitFormHandlers(container);
    }
  }

  function setupHabitFormHandlers(container) {
    let currentType = state.editingHabit?.habit_type || "duration";
    let selectedDays = new Set(
      (state.editingHabit?.active_days || "1,2,3,4,5,6,7").split(",").map((s) => s.trim())
    );

    document.getElementById("btn-close-form")?.addEventListener("click", () => {
      state.showNewHabitForm = false;
      state.editingHabit = null;
      renderHabitsView(container);
    });

    document.getElementById("btn-cancel-habit")?.addEventListener("click", () => {
      state.showNewHabitForm = false;
      state.editingHabit = null;
      renderHabitsView(container);
    });

    document.getElementById("btn-type-duration")?.addEventListener("click", () => {
      currentType = "duration";
      document.getElementById("btn-type-duration")?.classList.add("active");
      document.getElementById("btn-type-checklist")?.classList.remove("active");
      document.getElementById("group-target-minutes").style.display = "flex";
      document.getElementById("group-target-repeats").style.display = "none";
    });

    document.getElementById("btn-type-checklist")?.addEventListener("click", () => {
      currentType = "checklist";
      document.getElementById("btn-type-checklist")?.classList.add("active");
      document.getElementById("btn-type-duration")?.classList.remove("active");
      document.getElementById("group-target-minutes").style.display = "none";
      document.getElementById("group-target-repeats").style.display = "flex";
    });

    // Day presets
    document.getElementById("preset-days-all")?.addEventListener("click", () => {
      selectedDays = new Set(["1", "2", "3", "4", "5", "6", "7"]);
      updateDaysPills();
    });

    document.getElementById("preset-days-work")?.addEventListener("click", () => {
      selectedDays = new Set(["1", "2", "3", "4", "5"]);
      updateDaysPills();
    });

    document.getElementById("preset-days-rest")?.addEventListener("click", () => {
      selectedDays = new Set(["6", "7"]);
      updateDaysPills();
    });

    function updateDaysPills() {
      container.querySelectorAll("#days-pills-row [data-day]").forEach((p) => {
        p.classList.toggle("active", selectedDays.has(p.dataset.day));
      });
    }

    container.querySelectorAll("#days-pills-row [data-day]").forEach((p) => {
      p.addEventListener("click", () => {
        const d = p.dataset.day;
        if (selectedDays.has(d)) {
          if (selectedDays.size > 1) selectedDays.delete(d);
        } else {
          selectedDays.add(d);
        }
        updateDaysPills();
      });
    });

    // Save habit
    document.getElementById("btn-save-habit")?.addEventListener("click", async () => {
      const name = document.getElementById("form-habit-name")?.value.trim();
      if (!name) {
        showToast("Укажите название привычки", true);
        return;
      }

      const activeDaysStr = Array.from(selectedDays).sort().join(",");
      const minutes = parseInt(document.getElementById("form-habit-minutes")?.value, 10) || 30;
      const repeats = parseInt(document.getElementById("form-habit-repeats")?.value, 10) || 1;

      const payload = {
        name,
        habit_type: currentType,
        target_minutes: currentType === "duration" ? minutes : 0,
        target_repeats: currentType === "checklist" ? repeats : 1,
        active_days: activeDaysStr,
      };

      try {
        if (state.editingHabit) {
          await apiFetch(`/api/habits/${state.editingHabit.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          });
          showToast("Привычка обновлена");
        } else {
          await apiFetch("/api/habits", {
            method: "POST",
            body: JSON.stringify(payload),
          });
          showToast("Привычка создана! 🎉");
        }
        state.showNewHabitForm = false;
        state.editingHabit = null;
        await loadBootstrap();
      } catch (_) {}
    });
  }

  // =========================================================================
  // 2. FOCUS TIMER VIEW
  // =========================================================================
  function renderTimerView(container) {
    const timer = state.bootstrap?.active_timer;

    if (state.timerReflectionData) {
      renderReflectionCard(container);
      return;
    }

    if (!timer) {
      // No active timer -> Show duration habits list to launch
      const durationHabits = (state.bootstrap?.habits_today || []).filter(
        (h) => h.habit_type !== "checklist"
      );

      let habitsHtml = "";
      if (durationHabits.length === 0) {
        habitsHtml = `
          <div style="text-align:center; padding: 24px; color: var(--hint);">
            <p>Нет привычек с таймером на сегодня</p>
            <p style="font-size:0.75rem; margin-top:4px;">Создайте привычку с таймером во вкладке «Привычки»</p>
          </div>
        `;
      } else {
        habitsHtml = durationHabits
          .map(
            (h) => `
          <div class="habit-item">
            <div class="habit-main-row">
              <div class="habit-info">
                <span class="habit-title-line">${escapeHtml(h.name)}</span>
                <span class="habit-meta-line">Цель: ${h.target_minutes} мин. • Сделано: ${h.spent_minutes || 0} мин.</span>
              </div>
              <button type="button" class="btn-timer-ctrl btn-primary" style="flex:0 0 auto; padding:7px 14px;" data-start-timer-id="${h.id}">
                ${icon("play", "ui-icon-sm")} Старт
              </button>
            </div>
          </div>
        `
          )
          .join("");
      }

      container.innerHTML = `
        <div class="card empty-state-box" style="padding:24px 14px;">
          <span style="color:var(--accent);">${icon("clock", "ui-icon-lg")}</span>
          <h2 class="empty-state-title" style="font-size: 1.12rem; margin-top: 4px;">Фокус-сессия не запущена</h2>
          <p class="empty-state-sub">
            Выберите привычку ниже, чтобы запустить таймер глубокой концентрации:
          </p>
        </div>
        <div class="stack-col">
          ${habitsHtml}
        </div>
      `;

      container.querySelectorAll("[data-start-timer-id]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          haptic("medium");
          const hid = btn.dataset.startTimerId;
          try {
            await apiFetch("/api/timer/start", {
              method: "POST",
              body: JSON.stringify({ habit_id: parseInt(hid, 10) }),
            });
            haptic("success");
            await loadBootstrap();
          } catch (_) {}
        });
      });
      return;
    }

    // Active or paused timer screen
    const isPaused = Boolean(timer.is_paused);
    const totalTargetSec = timer.total_target_seconds || 1800;
    const radius = 95;
    const circumference = 2 * Math.PI * radius;

    container.innerHTML = `
      <div class="card timer-container">
        <div class="timer-ring-wrapper">
          <svg class="timer-svg" viewBox="0 0 220 220">
            <circle class="timer-svg-bg" cx="110" cy="110" r="${radius}"></circle>
            <circle class="timer-svg-progress" id="timer-ring" cx="110" cy="110" r="${radius}" 
              stroke-dasharray="${circumference}" stroke-dashoffset="0"></circle>
          </svg>
          <div class="timer-display">
            <span class="timer-counter" id="timer-clock">00:00</span>
            <span class="timer-habit-name">${escapeHtml(timer.habit_name || "Фокус")}</span>
            <span class="badge ${isPaused ? "badge-warning" : "badge-success"}" style="margin-top:2px;" id="timer-status-badge">
              ${isPaused ? `${icon("pause", "ui-icon-sm")} Пауза` : `${icon("play", "ui-icon-sm")} Фокус`}
            </span>
          </div>
        </div>

        <div class="timer-controls-row">
          <button type="button" class="btn-timer-ctrl ${isPaused ? "btn-primary" : "btn-secondary"}" id="btn-toggle-pause">
            ${isPaused ? `${icon("play", "ui-icon-sm")} Продолжить` : `${icon("pause", "ui-icon-sm")} Пауза`}
          </button>
          <button type="button" class="btn-timer-ctrl btn-secondary" id="btn-add-10">
            +10 мин
          </button>
          <button type="button" class="btn-timer-ctrl btn-danger" id="btn-stop-timer">
            ${icon("stop", "ui-icon-sm")} Завершить
          </button>
        </div>
      </div>
    `;

    const clockEl = document.getElementById("timer-clock");
    const ringEl = document.getElementById("timer-ring");

    // Client-side ticking
    function tick() {
      const now = Math.floor(Date.now() / 1000);
      let elapsed = timer.elapsed_before_pause || 0;
      if (!timer.is_paused && timer.started_at) {
        elapsed += Math.max(0, now - timer.started_at);
      }

      const remainingSec = Math.max(0, totalTargetSec - elapsed);
      const m = Math.floor(remainingSec / 60);
      const s = remainingSec % 60;
      if (clockEl) {
        clockEl.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      }

      if (ringEl) {
        const ratio = Math.min(1.0, elapsed / totalTargetSec);
        const offset = circumference * (1 - ratio);
        ringEl.style.strokeDashoffset = offset;
      }
    }

    tick();
    state.timerInterval = setInterval(tick, 1000);

    // Controls
    document.getElementById("btn-toggle-pause")?.addEventListener("click", async () => {
      haptic("medium");
      const endpoint = isPaused ? "/api/timer/resume" : "/api/timer/pause";
      try {
        await apiFetch(endpoint, { method: "POST" });
        await loadBootstrap();
      } catch (_) {}
    });

    document.getElementById("btn-add-10")?.addEventListener("click", async () => {
      haptic("light");
      try {
        await apiFetch("/api/timer/add-10", { method: "POST" });
        showToast("+10 минут добавлено!");
        await loadBootstrap();
      } catch (_) {}
    });

    document.getElementById("btn-stop-timer")?.addEventListener("click", async () => {
      if (!confirm("Завершить текущую сессию?")) return;
      haptic("medium");
      try {
        const res = await apiFetch("/api/timer/stop", { method: "POST" });
        haptic("success");
        if (res.data?.actual_minutes > 0) {
          state.timerReflectionData = res.data;
        }
        await loadBootstrap();
      } catch (_) {}
    });
  }

  function renderReflectionCard(container) {
    const data = state.timerReflectionData;
    container.innerHTML = `
      <div class="card" style="text-align:center; padding: 24px 14px;">
        <span style="font-size: 2.5rem;">🎉</span>
        <h2 style="font-size: 1.2rem; margin-top: 8px;">Сессия завершена!</h2>
        <p style="font-size: 0.9rem; margin-top: 4px;">
          Засчитано: <b>+${data.actual_minutes} мин</b> для «${escapeHtml(data.habit_name)}»
        </p>
        <p style="font-size: 0.8rem; color: var(--hint); margin-top: 4px;">
          Всего сегодня: ${data.spent_today}/${data.target_minutes} мин. ${data.is_completed ? "🏆 Цель выполнена!" : ""}
        </p>

        <div class="form-group" style="margin-top: 16px; text-align:left;">
          <label class="form-label">Заметка о сессии (рефлексия)</label>
          <input type="text" class="form-input" id="reflection-note-input" placeholder="Что удалось сделать? Какие мысли?">
        </div>

        <div style="display:flex; gap:8px; margin-top:14px;">
          <button type="button" class="btn-timer-ctrl btn-primary" id="btn-save-reflection">Сохранить</button>
          <button type="button" class="btn-timer-ctrl btn-secondary" id="btn-skip-reflection">Пропустить</button>
        </div>
      </div>
    `;

    document.getElementById("btn-save-reflection")?.addEventListener("click", async () => {
      const note = document.getElementById("reflection-note-input")?.value.trim();
      haptic("light");
      if (note) {
        try {
          await apiFetch("/api/timer/reflection", {
            method: "POST",
            body: JSON.stringify({
              habit_id: data.habit_id,
              logged_date: data.logged_date,
              note,
            }),
          });
          showToast("Заметка сохранена! 📝");
        } catch (_) {}
      }
      state.timerReflectionData = null;
      renderTimerView(container);
    });

    document.getElementById("btn-skip-reflection")?.addEventListener("click", () => {
      haptic("light");
      state.timerReflectionData = null;
      renderTimerView(container);
    });
  }

  // =========================================================================
  // 3. HEALTH VIEW (Nutrition, Water, Weight)
  // =========================================================================
  function renderHealthView(container) {
    const b = state.bootstrap;
    const nutr = b.nutrition;
    const goals = nutr.goals;
    const summary = nutr.summary;
    const meals = nutr.meals;
    const frequent = nutr.frequent_meals;
    const water = b.water;
    const weight = b.weight?.stats;

    const calCurrent = summary.total_calories || 0;
    const calTarget = goals.target_calories || 2000;
    const calRemaining = Math.max(0, calTarget - calCurrent);
    const calPercent = Math.min(100, Math.round((calCurrent / calTarget) * 100));

    const showBju = Boolean(goals.track_bju);
    const showWater = Boolean(goals.track_water);

    // BJU Block with proportional/target colored micro-bars
    let bjuHtml = "";
    if (showBju) {
      const pVal = Number(summary.total_protein || 0);
      const fVal = Number(summary.total_fat || 0);
      const cVal = Number(summary.total_carbs || 0);
      const macroSum = pVal + fVal + cVal;
      const calcMacroPct = (val, target) => {
        if (target > 0) return Math.min(100, Math.round((val / target) * 100));
        return macroSum > 0 ? Math.min(100, Math.round((val / macroSum) * 100)) : 0;
      };
      const pPct = calcMacroPct(pVal, goals.target_protein);
      const fPct = calcMacroPct(fVal, goals.target_fat);
      const cPct = calcMacroPct(cVal, goals.target_carbs);

      bjuHtml = `
        <div class="nutrition-grid">
          <div class="macro-item">
            <span class="macro-label">БЕЛКИ</span>
            <span class="macro-val">${pVal}г</span>
            <div class="macro-bar-track"><div class="macro-bar-fill protein" style="width:${pPct}%;"></div></div>
            <span class="macro-sub">${goals.target_protein > 0 ? `из ${goals.target_protein}г` : (macroSum > 0 ? `${pPct}%` : "—")}</span>
          </div>
          <div class="macro-item">
            <span class="macro-label">ЖИРЫ</span>
            <span class="macro-val">${fVal}г</span>
            <div class="macro-bar-track"><div class="macro-bar-fill fat" style="width:${fPct}%;"></div></div>
            <span class="macro-sub">${goals.target_fat > 0 ? `из ${goals.target_fat}г` : (macroSum > 0 ? `${fPct}%` : "—")}</span>
          </div>
          <div class="macro-item">
            <span class="macro-label">УГЛЕВОДЫ</span>
            <span class="macro-val">${cVal}г</span>
            <div class="macro-bar-track"><div class="macro-bar-fill carbs" style="width:${cPct}%;"></div></div>
            <span class="macro-sub">${goals.target_carbs > 0 ? `из ${goals.target_carbs}г` : (macroSum > 0 ? `${cPct}%` : "—")}</span>
          </div>
        </div>
      `;
    }

    // Water Block
    let waterHtml = "";
    if (showWater) {
      const wCur = water.current_ml || 0;
      const wTgt = water.target_ml || 2000;
      const wPercent = Math.min(100, Math.round((wCur / wTgt) * 100));

      waterHtml = `
        <div class="card">
          <div class="card-header">
            <span class="card-title" style="color:var(--water);">${icon("droplet")} <span style="color:var(--text);">Водный баланс</span></span>
            <span class="badge badge-water">${wCur} / ${wTgt} мл · ${wPercent}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill water" style="width: ${wPercent}%;"></div>
          </div>
          <div class="water-controls-row">
            <button type="button" class="btn-water-chip" data-water-add="250">+250 мл</button>
            <button type="button" class="btn-water-chip" data-water-add="500">+500 мл</button>
            <button type="button" class="btn-water-chip" id="btn-water-custom">+ Своё</button>
            <button type="button" class="btn-water-chip btn-water-undo" id="btn-water-undo" title="Отменить последнее">${icon("undo", "ui-icon-sm")}</button>
          </div>
        </div>
      `;
    }

    // Weight Block
    let weightHtml = "";
    const todayWeight = weight?.today_weight;
    const diffWeek = weight?.diff_week;
    let diffBadgeHtml = "";
    if (diffWeek !== null && diffWeek !== undefined) {
      const diffClass = diffWeek < 0 ? "badge-success" : diffWeek > 0 ? "badge-warning" : "";
      const diffStr = `${diffWeek > 0 ? "+" : ""}${diffWeek.toFixed(1)} кг за 7д`;
      diffBadgeHtml = `<span class="badge ${diffClass}">${diffStr}</span>`;
    }

    weightHtml = `
      <div class="card">
        <div class="row-between">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="card-title">${icon("scale")} Вес:</span>
            <span style="font-weight:700; font-size:0.98rem; font-variant-numeric:tabular-nums;">${todayWeight ? `${todayWeight} кг` : "Не записан"}</span>
            ${diffBadgeHtml}
          </div>
          <button type="button" class="btn-add-habit" id="btn-log-weight">Записать</button>
        </div>
      </div>
    `;

    const sleepHtml = renderSleepCard(b);

    // Frequent Meals Chips
    let frequentChipsHtml = "";
    if (frequent && frequent.length > 0) {
      frequentChipsHtml = `
        <div class="frequent-meals-row">
          ${frequent
            .map(
              (f) => `
            <div class="chip-meal" data-repeat-id="${f.id}" title="Добавить в 1 клик">
              + ${escapeHtml(f.title)} · ${f.calories} ккал
            </div>
          `
            )
            .join("")}
        </div>
      `;
    }

    // Meals List
    let mealsListHtml = "";
    if (meals.length === 0) {
      mealsListHtml = `
        <div class="empty-state-box" style="padding:18px 10px;">
          <span class="empty-state-sub">Сегодня приёмов пищи ещё не записано</span>
        </div>
      `;
    } else {
      mealsListHtml = meals
        .map((m) => {
          const macroSub = showBju
            ? ` • Б:${m.protein || 0} Ж:${m.fat || 0} У:${m.carbs || 0}`
            : "";
          return `
            <div class="meal-list-item">
              <div class="meal-title-group">
                <span class="meal-title">${escapeHtml(m.title)}</span>
                <span class="meal-sub">${m.time_hm || ""} • ${m.calories} ккал${macroSub}</span>
              </div>
              <button type="button" class="btn-del-meal" data-del-meal="${m.id}" title="Удалить">${icon("trash", "ui-icon-sm")}</button>
            </div>
          `;
        })
        .join("");
    }

    const calCircumference = 282.74;
    const calOffset = (calCircumference * (1 - calPercent / 100)).toFixed(2);
    const calDone = calCurrent >= calTarget;

    container.innerHTML = `
      <!-- Daily Calories Ring & Macros Card -->
      <div class="card">
        <div class="card-header">
          <span class="card-title">${icon("flame")} Калории сегодня</span>
          <span class="badge ${calDone ? "badge-success" : ""}">${calPercent}% нормы</span>
        </div>
        <div class="health-calories-hero">
          <div class="cal-ring-wrap">
            <svg class="cal-ring-svg" viewBox="0 0 108 108" aria-hidden="true">
              <defs>
                <linearGradient id="calRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="var(--calories)" />
                  <stop offset="100%" stop-color="var(--calories-end)" />
                </linearGradient>
              </defs>
              <circle class="cal-ring-track" cx="54" cy="54" r="45"></circle>
              <circle class="cal-ring-progress ${calDone ? "completed" : ""}" cx="54" cy="54" r="45" stroke-dasharray="${calCircumference}" stroke-dashoffset="${calOffset}"></circle>
            </svg>
            <div class="cal-ring-center">
              <span class="cal-ring-val">${calCurrent}</span>
              <span class="cal-ring-unit">ккал</span>
            </div>
          </div>
          <div class="cal-stats-col">
            <div class="cal-stat-row">
              <span class="cal-stat-label">Съедено</span>
              <span class="cal-stat-value">${calCurrent} ккал</span>
            </div>
            <div class="cal-stat-row">
              <span class="cal-stat-label">Осталось</span>
              <span class="cal-stat-value" style="color:${calRemaining === 0 ? "var(--success)" : "var(--text)"};">${calRemaining} ккал</span>
            </div>
            <div class="cal-stat-row">
              <span class="cal-stat-label">Цель дня</span>
              <span class="cal-stat-value">${calTarget} ккал</span>
            </div>
          </div>
        </div>
        ${bjuHtml}
      </div>

      ${waterHtml}
      ${weightHtml}
      ${sleepHtml}

      <!-- Smart Food Input Card -->
      <div class="card">
        <div class="card-header" style="flex-wrap:wrap;">
          <span class="card-title">${icon("plus")} Добавить еду</span>
          <div class="pill-group">
            <button type="button" class="pill-btn ${state.selectedMealType === "breakfast" ? "active" : ""}" data-mtype="breakfast">Завтрак</button>
            <button type="button" class="pill-btn ${state.selectedMealType === "lunch" ? "active" : ""}" data-mtype="lunch">Обед</button>
            <button type="button" class="pill-btn ${state.selectedMealType === "dinner" ? "active" : ""}" data-mtype="dinner">Ужин</button>
            <button type="button" class="pill-btn ${state.selectedMealType === "snack" ? "active" : ""}" data-mtype="snack">Перекус</button>
          </div>
        </div>

        ${frequentChipsHtml}

        <div class="form-group" style="position:relative;">
          <input type="text" class="form-input" id="food-search-input" placeholder="Блюдо из базы или быстро: Банан 105">
          <div class="search-dropdown" id="search-dropdown" style="display:none;"></div>
        </div>

        <!-- Portion selection container when food selected -->
        <div id="portion-selection-box" style="display:none; flex-direction:column; gap:8px;"></div>
      </div>

      <!-- Meals Log Card -->
      <div class="card">
        <span class="card-title">Дневник питания (${meals.length})</span>
        <div class="stack-col-tight">
          ${mealsListHtml}
        </div>
      </div>
    `;

    // Bind meal type pills
    container.querySelectorAll("[data-mtype]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("light");
        state.selectedMealType = btn.dataset.mtype;
        container.querySelectorAll("[data-mtype]").forEach((b) => b.classList.toggle("active", b.dataset.mtype === state.selectedMealType));
      });
    });

    // Repeat frequent meal
    container.querySelectorAll("[data-repeat-id]").forEach((chip) => {
      chip.addEventListener("click", async () => {
        haptic("medium");
        const mealId = parseInt(chip.dataset.repeatId, 10);
        try {
          await apiFetch("/api/meals", {
            method: "POST",
            body: JSON.stringify({
              mode: "repeat",
              meal_id: mealId,
              meal_type: state.selectedMealType,
            }),
          });
          showToast("Блюдо добавлено! 🍏");
          await loadBootstrap();
        } catch (_) {}
      });
    });

    // Delete meal
    container.querySelectorAll("[data-del-meal]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("Удалить этот приём пищи?")) return;
        haptic("warning");
        const mealId = parseInt(btn.dataset.delMeal, 10);
        try {
          await apiFetch(`/api/meals/${mealId}`, { method: "DELETE" });
          showToast("Запись удалена");
          await loadBootstrap();
        } catch (_) {}
      });
    });

    // Water add chips
    container.querySelectorAll("[data-water-add]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        haptic("medium");
        const amount = parseInt(btn.dataset.waterAdd, 10);
        try {
          await apiFetch("/api/water", {
            method: "POST",
            body: JSON.stringify({ amount_ml: amount }),
          });
          showToast(`+${amount} мл воды 💧`);
          await loadBootstrap();
        } catch (_) {}
      });
    });

    // Custom water input
    document.getElementById("btn-water-custom")?.addEventListener("click", async () => {
      const val = prompt("Введите объем воды в мл:", "300");
      if (!val) return;
      const amount = parseInt(val, 10);
      if (isNaN(amount) || amount <= 0 || amount > 5000) {
        showToast("Введите число от 1 до 5000 мл", true);
        return;
      }
      try {
        await apiFetch("/api/water", {
          method: "POST",
          body: JSON.stringify({ amount_ml: amount }),
        });
        showToast(`+${amount} мл воды 💧`);
        await loadBootstrap();
      } catch (_) {}
    });

    // Undo water
    document.getElementById("btn-water-undo")?.addEventListener("click", async () => {
      haptic("light");
      try {
        await apiFetch("/api/water/undo", { method: "POST" });
        showToast("Последняя запись воды отменена");
        await loadBootstrap();
      } catch (_) {}
    });

    // Weight log prompt
    document.getElementById("btn-log-weight")?.addEventListener("click", async () => {
      const val = prompt("Введите ваш текущий вес (кг):", todayWeight || "70.0");
      if (!val) return;
      const weightNum = parseFloat(val.replace(",", "."));
      if (isNaN(weightNum) || weightNum < 20 || weightNum > 300) {
        showToast("Укажите вес от 20 до 300 кг", true);
        return;
      }
      try {
        await apiFetch("/api/weight", {
          method: "POST",
          body: JSON.stringify({ weight: weightNum }),
        });
        showToast("Вес записан! ⚖️");
        await loadBootstrap();
      } catch (_) {}
    });

    // Optional Sleep Card Events
    setupSleepCardEvents(container, b);

    // Food search with 220ms debounce
    setupFoodSearch(container);
  }

  function renderSleepCard(b) {
    const sleepState = b.sleep || {};
    const sleepGoals = sleepState.goals || {};
    if (!sleepGoals.track_sleep) return "";

    const active = sleepState.active_session;
    const summary = sleepState.summary || {};
    const logs = sleepState.logs || [];
    const targetMin = sleepGoals.target_minutes || 480;
    const targetHoursStr = String(Number((targetMin / 60).toFixed(1)));
    const totalMin = summary.total_minutes || 0;
    const pct = Math.min(100, Math.round((totalMin / targetMin) * 100));
    const sleepDone = totalMin >= targetMin;

    const qualityMap = { 1: "😫", 2: "😕", 3: "😐", 4: "🙂", 5: "🤩" };
    const statusBadgeText = totalMin > 0
      ? `${formatSleepDuration(totalMin)} / ${targetHoursStr}ч`
      : `Цель: ${targetHoursStr}ч`;
    const qualBadgeHtml = (sleepGoals.track_quality && summary.avg_quality !== null && summary.avg_quality !== undefined)
      ? `<span class="badge">★ ${summary.avg_quality}/5</span>`
      : "";

    let controlsHtml = "";
    if (state.sleepFormMode === "wake" || state.sleepFormMode === "manual") {
      const durMins = computeSleepMinutesClient(state.sleepFormBedtime, state.sleepFormWake);
      const durLabel = durMins === null
        ? "Укажите время"
        : durMins === 0
          ? "Время начала и подъёма совпадают"
          : `Длительность: ${formatSleepDuration(durMins)}`;

      let qualityHtml = "";
      if (sleepGoals.track_quality) {
        qualityHtml = `
          <div class="form-group" style="gap:4px;">
            <label class="form-label">Качество сна (необязательно)</label>
            <div class="sleep-quality-pills">
              ${[1, 2, 3, 4, 5].map((q) => `
                <button type="button" class="sleep-quality-btn ${state.sleepFormQuality === q ? "active" : ""}" data-sleep-quality="${q}" title="Оценка ${q} из 5">
                  ${qualityMap[q]} ${q}
                </button>
              `).join("")}
            </div>
          </div>
        `;
      }

      controlsHtml = `
        <div class="sleep-form-panel">
          <div class="row-between">
            <span style="font-size:0.8rem; font-weight:600; color:var(--text);">
              ${state.sleepFormMode === "wake" ? "Подтверждение сна (по времени)" : "Внести сон вручную"}
            </span>
          </div>
          <div class="sleep-time-grid">
            <div class="form-group" style="gap:3px;">
              <label class="form-label" for="sleep-input-bedtime">Лёг в</label>
              <input type="time" class="form-input" id="sleep-input-bedtime" value="${escapeHtml(state.sleepFormBedtime)}">
            </div>
            <div class="form-group" style="gap:3px;">
              <label class="form-label" for="sleep-input-wake">Проснулся в</label>
              <input type="time" class="form-input" id="sleep-input-wake" value="${escapeHtml(state.sleepFormWake)}">
            </div>
          </div>
          <div class="sleep-duration-preview" id="sleep-duration-preview" style="${durMins === 0 ? "color:var(--danger);" : ""}">
            <span>${durLabel}</span>
          </div>
          ${qualityHtml}
          <div class="sleep-actions-row">
            <button type="button" class="btn-timer-ctrl btn-primary" id="btn-sleep-save" style="flex:1.4; padding:9px;">Сохранить</button>
            <button type="button" class="btn-timer-ctrl btn-secondary" id="btn-sleep-form-cancel" style="flex:1; padding:9px;">Отмена</button>
          </div>
        </div>
      `;
    } else if (active) {
      controlsHtml = `
        <div class="sleep-active-box">
          <div style="display:flex; flex-direction:column; gap:2px;">
            <span style="font-size:0.86rem; font-weight:600; color:var(--text);">
              Спите с <span style="color:var(--sleep); font-variant-numeric:tabular-nums;">${escapeHtml(active.bedtime_local_hm)}</span>
            </span>
            <span style="font-size:0.73rem; color:var(--hint);">
              ${escapeHtml(formatShortDate(active.bedtime_local_date, b.local_date))} · длительность посчитается по подъёму
            </span>
          </div>
        </div>
        <div class="sleep-actions-row">
          <button type="button" class="btn-sleep-primary" id="btn-sleep-wake-open">
            ${icon("sun", "ui-icon-sm")} Проснулся
          </button>
          <button type="button" class="btn-sleep-secondary" id="btn-sleep-cancel">
            Отменить
          </button>
        </div>
      `;
    } else {
      controlsHtml = `
        <div class="sleep-actions-row">
          <button type="button" class="btn-sleep-primary" id="btn-sleep-start">
            ${icon("moon", "ui-icon-sm")} Лёг спать
          </button>
          <button type="button" class="btn-sleep-secondary" id="btn-sleep-manual-open">
            ${icon("plus", "ui-icon-sm")} Внести вручную
          </button>
        </div>
      `;
    }

    let logsHtml = "";
    if (logs.length > 0) {
      logsHtml = `
        <div class="stack-col-tight" style="margin-top:2px;">
          ${logs.map((s) => `
            <div class="meal-list-item">
              <div class="meal-title-group">
                <span class="meal-title" style="font-variant-numeric:tabular-nums;">${escapeHtml(s.bedtime_hm)} → ${escapeHtml(s.wake_hm)} · ${formatSleepDuration(s.duration_minutes)}</span>
                ${s.quality ? `<span class="meal-sub">${qualityMap[s.quality] || ""} Качество: ${s.quality}/5</span>` : ""}
              </div>
              <button type="button" class="btn-del-meal" data-del-sleep="${s.id}" title="Удалить">${icon("trash", "ui-icon-sm")}</button>
            </div>
          `).join("")}
        </div>
      `;
    }

    return `
      <div class="card">
        <div class="card-header">
          <span class="card-title" style="color:var(--sleep);">${icon("moon")} <span style="color:var(--text);">Сон</span></span>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            ${qualBadgeHtml}
            <span class="badge ${sleepDone ? "badge-success" : "badge-sleep"}">${statusBadgeText}</span>
          </div>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${sleepDone ? "completed" : "sleep"}" style="width:${pct}%;"></div>
        </div>
        ${controlsHtml}
        ${logsHtml}
      </div>
    `;
  }

  function setupSleepCardEvents(container, b) {
    const sleepState = b.sleep || {};
    if (!sleepState.goals?.track_sleep) return;

    document.getElementById("btn-sleep-start")?.addEventListener("click", async () => {
      haptic("medium");
      try {
        const res = await apiFetch("/api/sleep/start", { method: "POST" });
        const bedHm = res.data?.bedtime_local_hm || getCurrentUserLocalHm();
        showToast(`Спокойной ночи! Зафиксировано: ${bedHm} 🌙`);
        await loadBootstrap();
      } catch (_) {}
    });

    document.getElementById("btn-sleep-wake-open")?.addEventListener("click", () => {
      haptic("light");
      state.sleepFormMode = "wake";
      state.sleepFormBedtime = sleepState.active_session?.bedtime_local_hm || "23:00";
      state.sleepFormWake = getCurrentUserLocalHm();
      state.sleepFormQuality = null;
      renderHealthView(container);
    });

    document.getElementById("btn-sleep-manual-open")?.addEventListener("click", () => {
      haptic("light");
      state.sleepFormMode = "manual";
      state.sleepFormBedtime = "23:00";
      state.sleepFormWake = getCurrentUserLocalHm();
      state.sleepFormQuality = null;
      renderHealthView(container);
    });

    document.getElementById("btn-sleep-cancel")?.addEventListener("click", async () => {
      haptic("light");
      try {
        await apiFetch("/api/sleep/cancel", { method: "POST" });
        state.sleepFormMode = null;
        showToast("Отметка сна отменена");
        await loadBootstrap();
      } catch (_) {}
    });

    document.getElementById("btn-sleep-form-cancel")?.addEventListener("click", () => {
      haptic("light");
      state.sleepFormMode = null;
      state.sleepFormQuality = null;
      renderHealthView(container);
    });

    const updateSleepPreview = () => {
      const bedEl = document.getElementById("sleep-input-bedtime");
      const wakeEl = document.getElementById("sleep-input-wake");
      const prevEl = document.getElementById("sleep-duration-preview");
      if (!bedEl || !wakeEl || !prevEl) return;
      state.sleepFormBedtime = bedEl.value;
      state.sleepFormWake = wakeEl.value;
      const mins = computeSleepMinutesClient(bedEl.value, wakeEl.value);
      if (mins === null) {
        prevEl.style.color = "var(--hint)";
        prevEl.textContent = "Укажите время";
      } else if (mins === 0) {
        prevEl.style.color = "var(--danger)";
        prevEl.textContent = "Время начала и подъёма совпадают";
      } else {
        prevEl.style.color = "var(--sleep)";
        prevEl.textContent = `Длительность: ${formatSleepDuration(mins)}`;
      }
    };

    document.getElementById("sleep-input-bedtime")?.addEventListener("input", updateSleepPreview);
    document.getElementById("sleep-input-wake")?.addEventListener("input", updateSleepPreview);

    container.querySelectorAll("[data-sleep-quality]").forEach((btn) => {
      btn.addEventListener("click", () => {
        haptic("light");
        const q = parseInt(btn.dataset.sleepQuality, 10);
        state.sleepFormQuality = state.sleepFormQuality === q ? null : q;
        container.querySelectorAll("[data-sleep-quality]").forEach((el) => {
          el.classList.toggle("active", parseInt(el.dataset.sleepQuality, 10) === state.sleepFormQuality);
        });
      });
    });

    document.getElementById("btn-sleep-save")?.addEventListener("click", async () => {
      const bedVal = document.getElementById("sleep-input-bedtime")?.value || state.sleepFormBedtime;
      const wakeVal = document.getElementById("sleep-input-wake")?.value || state.sleepFormWake;
      const mins = computeSleepMinutesClient(bedVal, wakeVal);
      if (!mins || mins <= 0) {
        showToast("Укажите корректное время отхода ко сну и пробуждения", true);
        return;
      }
      haptic("medium");
      const endpoint = state.sleepFormMode === "wake" ? "/api/sleep/wake" : "/api/sleep";
      const payload = {
        bedtime_hm: bedVal,
        wake_hm: wakeVal,
        quality: state.sleepFormQuality,
      };
      try {
        const res = await apiFetch(endpoint, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        state.sleepFormMode = null;
        state.sleepFormQuality = null;
        const savedMins = res.data?.duration_minutes || mins;
        const needWeightHint = Boolean(b.user?.weight_reminder_enabled) && !b.weight?.today;
        showToast(
          needWeightHint
            ? `Сон записан (${formatSleepDuration(savedMins)})! Запишите и утренний вес ⚖️`
            : `Сон записан: ${formatSleepDuration(savedMins)} 🌙`
        );
        await loadBootstrap();
      } catch (_) {}
    });

    container.querySelectorAll("[data-del-sleep]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        haptic("light");
        const sid = parseInt(btn.dataset.delSleep, 10);
        try {
          await apiFetch(`/api/sleep/${sid}`, { method: "DELETE" });
          showToast("Запись сна удалена");
          await loadBootstrap();
        } catch (_) {}
      });
    });
  }

  function setupFoodSearch(container) {
    const searchInput = document.getElementById("food-search-input");
    const dropdown = document.getElementById("search-dropdown");
    const portionBox = document.getElementById("portion-selection-box");

    if (!searchInput || !dropdown || !portionBox) return;

    searchInput.addEventListener("input", () => {
      clearTimeout(state.searchTimeout);
      const q = searchInput.value.trim();
      if (q.length < 2) {
        dropdown.style.display = "none";
        return;
      }

      state.searchTimeout = setTimeout(async () => {
        try {
          const res = await apiFetch(`/api/food/search?q=${encodeURIComponent(q)}`);
          const items = res.data || [];
          if (items.length === 0) {
            dropdown.innerHTML = `
              <div style="padding:10px; font-size:0.8rem; color:var(--hint); text-align:center;">
                В каталоге не найдено. Нажмите Enter для быстрого ввода
              </div>
            `;
          } else {
            dropdown.innerHTML = items
              .map(
                (item) => `
              <div class="search-item" data-food-id="${item.id}">
                <div>
                  <div style="font-weight:600; font-size:0.88rem;">${escapeHtml(item.name)}</div>
                  <div style="font-size:0.72rem; color:var(--hint);">100г: ${item.calories_per_100g} ккал • Б:${item.protein_per_100g} Ж:${item.fat_per_100g} У:${item.carbs_per_100g}</div>
                </div>
                <span class="badge" style="font-size:0.75rem;">Выбрать</span>
              </div>
            `
              )
              .join("");

            dropdown.querySelectorAll("[data-food-id]").forEach((row) => {
              row.addEventListener("click", () => {
                const fid = parseInt(row.dataset.foodId, 10);
                const item = items.find((it) => it.id === fid);
                if (item) {
                  selectFoodProduct(item);
                }
              });
            });
          }
          dropdown.style.display = "flex";
        } catch (_) {}
      }, 220);
    });

    // Enter key triggers quick_text mode
    searchInput.addEventListener("keydown", async (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const text = searchInput.value.trim();
        if (!text) return;
        haptic("medium");
        try {
          await apiFetch("/api/meals", {
            method: "POST",
            body: JSON.stringify({
              mode: "quick_text",
              text,
              meal_type: state.selectedMealType,
            }),
          });
          showToast("Блюдо записано! 🍏");
          searchInput.value = "";
          dropdown.style.display = "none";
          await loadBootstrap();
        } catch (_) {}
      }
    });

    function selectFoodProduct(item) {
      dropdown.style.display = "none";
      portionBox.style.display = "flex";

      let portions = [];
      try {
        if (typeof item.portions === "string") {
          portions = JSON.parse(item.portions);
        } else if (Array.isArray(item.portions)) {
          portions = item.portions;
        }
      } catch (_) {}

      let portionChipsHtml = `
        <button type="button" class="btn-water-chip" data-grams="100">100 г</button>
      `;

      portions.forEach((p) => {
        portionChipsHtml += `
          <button type="button" class="btn-water-chip" data-grams="${p.grams}" data-pname="${escapeHtml(p.name)}">
            ${escapeHtml(p.name)} (${p.grams}г)
          </button>
        `;
      });

      portionBox.innerHTML = `
        <div class="portion-box-panel">
          <div class="row-between">
            <span style="font-weight:600;">${escapeHtml(item.name)}</span>
            <button type="button" class="btn-del-meal" id="btn-cancel-portion">${icon("close", "ui-icon-sm")}</button>
          </div>
          <div class="portion-chips-row">
            ${portionChipsHtml}
          </div>
          <div style="display:flex; gap:6px; margin-top:4px;">
            <input type="number" class="form-input" id="custom-grams-input" placeholder="Свой вес (г)" style="width:130px;" min="1" max="5000">
            <button type="button" class="btn-timer-ctrl btn-primary" id="btn-add-portion">Добавить</button>
          </div>
        </div>
      `;

      document.getElementById("btn-cancel-portion")?.addEventListener("click", () => {
        portionBox.style.display = "none";
      });

      portionBox.querySelectorAll("[data-grams]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const grams = parseFloat(btn.dataset.grams);
          const pname = btn.dataset.pname || null;
          await submitCatalogMeal(item.id, grams, pname);
        });
      });

      document.getElementById("btn-add-portion")?.addEventListener("click", async () => {
        const customGrams = parseFloat(document.getElementById("custom-grams-input")?.value);
        if (isNaN(customGrams) || customGrams <= 0) {
          showToast("Введите вес в граммах", true);
          return;
        }
        await submitCatalogMeal(item.id, customGrams, null);
      });
    }

    async function submitCatalogMeal(foodId, grams, portionName) {
      haptic("medium");
      try {
        await apiFetch("/api/meals", {
          method: "POST",
          body: JSON.stringify({
            mode: "catalog",
            food_id: foodId,
            grams,
            portion_name: portionName,
            meal_type: state.selectedMealType,
          }),
        });
        showToast("Блюдо добавлено! 🍏");
        searchInput.value = "";
        portionBox.style.display = "none";
        await loadBootstrap();
      } catch (_) {}
    }
  }

  // =========================================================================
  // 4. STATS VIEW (Periods: 7, 15, 30, 90 days; Metrics: focus, habits, calories, water, weight)
  // =========================================================================
  async function loadStatsPeriod(period) {
    if (state.isLoadingStats) return;
    state.isLoadingStats = true;
    try {
      const res = await apiFetch(`/api/stats?period=${period}`);
      if (res && res.data) {
        state.statsCache[period] = res.data;
      }
    } catch (e) {
      showToast("Не удалось загрузить аналитику", true);
    } finally {
      state.isLoadingStats = false;
      const appView = document.getElementById("app-view");
      if (state.activeTab === "stats" && appView) {
        renderStatsView(appView);
      }
    }
  }

  function renderStatsView(container) {
    updateHeader();
    const period = state.statsPeriod || 7;
    let statsData = state.statsCache[period];
    if (!statsData && period === 7 && state.bootstrap?.stats_7d) {
      statsData = state.bootstrap.stats_7d;
    }

    const sleepGoals = statsData?.sleep_goals || state.bootstrap?.sleep?.goals || {};
    const trackSleepStats = Boolean(sleepGoals.track_sleep);
    let metric = state.statsMetric || "focus";
    if (metric === "sleep" && !trackSleepStats) {
      metric = "focus";
      state.statsMetric = "focus";
    }

    if (!statsData) {
      container.innerHTML = `
        <div class="period-selector">
          <button type="button" class="period-pill ${period === 7 ? "active" : ""}" data-period="7">7 дней</button>
          <button type="button" class="period-pill ${period === 15 ? "active" : ""}" data-period="15">15 дней</button>
          <button type="button" class="period-pill ${period === 30 ? "active" : ""}" data-period="30">30 дней</button>
          <button type="button" class="period-pill ${period === 90 ? "active" : ""}" data-period="90">90 дней</button>
        </div>
        <div class="loading-state" style="margin-top:40px;">
          <div class="spinner"></div>
          <p>Загрузка аналитики за ${period} дней...</p>
        </div>
      `;
      setupStatsEvents(container);
      loadStatsPeriod(period);
      return;
    }

    const dates = statsData.dates || statsData.dates_7 || [];
    const habitsBreakdown = statsData.habits_breakdown || [];

    // 1. Compute Metric Values
    let kpiHtml = "";
    let chartSvg = "";
    let detailSectionHtml = "";

    const svgWidth = 330;
    const svgHeight = 170;
    const paddingLeft = 36;
    const paddingRight = 12;
    const paddingTop = 22;
    const paddingBottom = 26;
    const plotWidth = svgWidth - paddingLeft - paddingRight;
    const plotHeight = svgHeight - paddingTop - paddingBottom;
    const numDays = Math.max(1, dates.length);
    const colWidth = plotWidth / numDays;

    function getXLabelStep(len) {
      if (len <= 7) return 1;
      if (len <= 15) return 2;
      if (len <= 30) return 5;
      return 15;
    }
    const labelStep = getXLabelStep(numDays);

    function buildBarChartSvg({ vals, maxVal, colorTop, colorBottom, gradId, unitSuffix, valueTooltipUnit, targetValue = null, targetLabel = "" }) {
      const barWidth = Math.max(4, colWidth - (numDays > 30 ? 1.5 : numDays > 15 ? 4 : 8));
      const barRx = Math.min(5, Math.floor(barWidth / 2));
      let bars = "";

      vals.forEach((val, idx) => {
        const barH = maxVal > 0 ? Math.round((val / maxVal) * plotHeight) : 0;
        const x = paddingLeft + idx * colWidth + (colWidth - barWidth) / 2;
        const y = paddingTop + (plotHeight - barH);
        const showLabel = (idx % labelStep === 0) || (idx === numDays - 1);
        const dParts = dates[idx].split("-");
        const shortDate = dParts.length === 3 ? `${dParts[2]}.${dParts[1]}` : dates[idx];

        bars += `
          ${barH > 0 ? `<rect class="chart-bar" fill="url(#${gradId})" rx="${barRx}" x="${x.toFixed(1)}" y="${y}" width="${barWidth.toFixed(1)}" height="${barH}"><title>${dates[idx]}: ${val}${valueTooltipUnit}</title></rect>` : ""}
          ${val > 0 && numDays <= 15 ? `<text class="chart-text" x="${(x + barWidth / 2).toFixed(1)}" y="${Math.max(11, y - 5)}" font-size="9">${val}</text>` : ""}
          ${showLabel ? `<text class="chart-text" x="${(x + barWidth / 2).toFixed(1)}" y="${svgHeight - 6}" font-size="9.5">${shortDate}</text>` : ""}
        `;
      });

      let targetSvg = "";
      if (targetValue !== null && maxVal > 0) {
        const targetY = paddingTop + (plotHeight - Math.round((targetValue / maxVal) * plotHeight));
        targetSvg = `
          <line x1="${paddingLeft}" y1="${targetY}" x2="${svgWidth - paddingRight}" y2="${targetY}" class="chart-target-line"></line>
          <text x="${paddingLeft + 4}" y="${targetY - 4}" font-size="8.5" font-weight="600" fill="var(--warning)">${targetLabel}</text>
        `;
      }

      return `
        <svg class="svg-chart" viewBox="0 0 ${svgWidth} ${svgHeight}">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${colorTop}" stop-opacity="0.95" />
              <stop offset="100%" stop-color="${colorBottom}" stop-opacity="0.45" />
            </linearGradient>
          </defs>
          <line x1="${paddingLeft}" y1="${paddingTop}" x2="${svgWidth - paddingRight}" y2="${paddingTop}" stroke="var(--surface-border)" stroke-dasharray="2 3"></line>
          <line x1="${paddingLeft}" y1="${paddingTop + plotHeight / 2}" x2="${svgWidth - paddingRight}" y2="${paddingTop + plotHeight / 2}" stroke="var(--surface-border)" stroke-dasharray="2 3"></line>
          <line x1="${paddingLeft}" y1="${paddingTop + plotHeight}" x2="${svgWidth - paddingRight}" y2="${paddingTop + plotHeight}" stroke="var(--surface-border)"></line>
          <text class="chart-text" x="${paddingLeft - 6}" y="${paddingTop + 4}" text-anchor="end" font-size="9">${Math.round(maxVal)}${unitSuffix}</text>
          <text class="chart-text" x="${paddingLeft - 6}" y="${paddingTop + plotHeight}" text-anchor="end" font-size="9">0</text>
          ${targetSvg}
          ${bars}
        </svg>
      `;
    }

    if (metric === "focus") {
      const dailyFocusDict = statsData.daily_focus || {};
      const focusVals = dates.map((d) => (typeof dailyFocusDict[d] === "number" ? dailyFocusDict[d] : 0));
      const totalFocusMin = focusVals.reduce((acc, v) => acc + v, 0);
      const activeDays = focusVals.filter((v) => v > 0).length;
      const avgMin = Math.round(totalFocusMin / numDays);
      const maxMin = Math.max(30, ...focusVals);

      const hours = Math.floor(totalFocusMin / 60);
      const mins = totalFocusMin % 60;
      const totalStr = hours > 0 ? `${hours}ч ${mins}м` : `${mins} мин`;

      kpiHtml = `
        <div class="kpi-grid">
          <div class="card kpi-card">
            <span class="kpi-label">Всего в фокусе</span>
            <span class="kpi-value" style="color:var(--accent);">${totalStr}</span>
            <span class="kpi-sub">~${avgMin} мин / день</span>
          </div>
          <div class="card kpi-card">
            <span class="kpi-label">Активных дней</span>
            <span class="kpi-value" style="color:var(--success);">${activeDays} / ${numDays}</span>
            <span class="kpi-sub">Рекорд: ${maxMin} мин</span>
          </div>
        </div>
      `;

      chartSvg = buildBarChartSvg({
        vals: focusVals,
        maxVal: maxMin,
        colorTop: "var(--accent)",
        colorBottom: "var(--accent)",
        gradId: "gradFocus",
        unitSuffix: "м",
        valueTooltipUnit: " мин",
      });

      let habitsRows = habitsBreakdown.length === 0
        ? `<div class="empty-state-box" style="padding:14px 0;"><span class="empty-state-sub">Нет данных по привычкам за этот период</span></div>`
        : habitsBreakdown.map((h) => `
            <div class="list-row-clean">
              <span style="font-weight:500; font-size:0.88rem;">${escapeHtml(h.name)}</span>
              <span class="badge">${h.habit_type === "checklist" ? `${h.total_repeats || 0} повт.` : `${h.total_spent || h.total_minutes || 0} мин`}</span>
            </div>
          `).join("");

      detailSectionHtml = `
        <div class="card">
          <span class="card-title">${icon("layers")} Привычки за выбранный период</span>
          <div class="stack-col-tight">${habitsRows}</div>
        </div>
      `;

    } else if (metric === "habits") {
      const dailyCompletedDict = statsData.daily_completed || {};
      const completedVals = dates.map((d) => (typeof dailyCompletedDict[d] === "number" ? dailyCompletedDict[d] : 0));
      const totalCompleted = completedVals.reduce((acc, v) => acc + v, 0);
      const activeDays = completedVals.filter((v) => v > 0).length;
      const maxCompleted = Math.max(4, ...completedVals);

      kpiHtml = `
        <div class="kpi-grid">
          <div class="card kpi-card">
            <span class="kpi-label">Выполнено привычек</span>
            <span class="kpi-value" style="color:var(--success);">${totalCompleted}</span>
            <span class="kpi-sub">~${(totalCompleted / numDays).toFixed(1)} / день</span>
          </div>
          <div class="card kpi-card">
            <span class="kpi-label">Продуктивных дней</span>
            <span class="kpi-value" style="color:var(--accent);">${activeDays} / ${numDays}</span>
            <span class="kpi-sub">Всего привычек: ${habitsBreakdown.length}</span>
          </div>
        </div>
      `;

      chartSvg = buildBarChartSvg({
        vals: completedVals,
        maxVal: maxCompleted,
        colorTop: "var(--success)",
        colorBottom: "var(--success)",
        gradId: "gradHabits",
        unitSuffix: "",
        valueTooltipUnit: " выполнено",
      });

      let habitsRows = habitsBreakdown.length === 0
        ? `<div class="empty-state-box" style="padding:14px 0;"><span class="empty-state-sub">Нет активных привычек</span></div>`
        : habitsBreakdown.map((h) => `
            <div class="list-row-clean">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span style="font-weight:500; font-size:0.88rem;">${escapeHtml(h.name)}</span>
                <span style="font-size:0.74rem; color:var(--hint); display:inline-flex; align-items:center; gap:3px;">${icon("flame", "ui-icon-sm")} ${h.streak_days || 0} дн.</span>
              </div>
              <span class="badge badge-success">${h.completed_days || 0} / ${numDays} дн.</span>
            </div>
          `).join("");

      detailSectionHtml = `
        <div class="card">
          <span class="card-title">${icon("target")} Выполнение по каждой привычке</span>
          <div class="stack-col-tight">${habitsRows}</div>
        </div>
      `;

    } else if (metric === "calories") {
      const dailyCalDict = statsData.daily_calories || {};
      const calVals = dates.map((d) => (typeof dailyCalDict[d] === "number" ? dailyCalDict[d] : 0));
      const targetCals = statsData.nutrition_goals?.target_calories || state.bootstrap?.nutrition?.goals?.target_calories || 2000;
      const loggedDays = calVals.filter((v) => v > 0).length;
      const totalCals = calVals.reduce((acc, v) => acc + v, 0);
      const avgCals = loggedDays > 0 ? Math.round(totalCals / loggedDays) : 0;
      const maxCals = Math.max(targetCals * 1.15, ...calVals, 1000);

      kpiHtml = `
        <div class="kpi-grid">
          <div class="card kpi-card">
            <span class="kpi-label">Средняя калорийность</span>
            <span class="kpi-value" style="color:var(--calories);">${avgCals} ккал</span>
            <span class="kpi-sub">Цель: ${targetCals} ккал</span>
          </div>
          <div class="card kpi-card">
            <span class="kpi-label">Дней с записями</span>
            <span class="kpi-value" style="color:var(--accent);">${loggedDays} / ${numDays}</span>
            <span class="kpi-sub">Всего: ${totalCals} ккал</span>
          </div>
        </div>
      `;

      chartSvg = buildBarChartSvg({
        vals: calVals,
        maxVal: maxCals,
        colorTop: "var(--calories)",
        colorBottom: "var(--calories-end)",
        gradId: "gradCalories",
        unitSuffix: "",
        valueTooltipUnit: " ккал",
        targetValue: targetCals,
        targetLabel: `Цель: ${targetCals}`,
      });

    } else if (metric === "water") {
      const dailyWaterDict = statsData.daily_water || {};
      const waterVals = dates.map((d) => (typeof dailyWaterDict[d] === "number" ? dailyWaterDict[d] : 0));
      const targetWater = statsData.water_target || state.bootstrap?.water?.target_ml || 2000;
      const loggedDays = waterVals.filter((v) => v > 0).length;
      const goalReachedDays = waterVals.filter((v) => v >= targetWater).length;
      const totalWater = waterVals.reduce((acc, v) => acc + v, 0);
      const avgWater = loggedDays > 0 ? Math.round(totalWater / loggedDays) : 0;
      const maxWater = Math.max(targetWater * 1.15, ...waterVals, 1000);

      kpiHtml = `
        <div class="kpi-grid">
          <div class="card kpi-card">
            <span class="kpi-label">Среднее за день</span>
            <span class="kpi-value" style="color:var(--water);">${avgWater} мл</span>
            <span class="kpi-sub">Норма: ${targetWater} мл</span>
          </div>
          <div class="card kpi-card">
            <span class="kpi-label">Норма достигнута</span>
            <span class="kpi-value" style="color:var(--success);">${goalReachedDays} дн.</span>
            <span class="kpi-sub">${Math.round((goalReachedDays / numDays) * 100)}% дней</span>
          </div>
        </div>
      `;

      chartSvg = buildBarChartSvg({
        vals: waterVals,
        maxVal: maxWater,
        colorTop: "var(--water)",
        colorBottom: "var(--water)",
        gradId: "gradWater",
        unitSuffix: "",
        valueTooltipUnit: " мл",
        targetValue: targetWater,
        targetLabel: `Цель: ${targetWater} мл`,
      });

    } else if (metric === "weight") {
      const dailyWeightDict = statsData.daily_weight || {};
      const measuredEntries = [];
      dates.forEach((d, idx) => {
        if (typeof dailyWeightDict[d] === "number") {
          measuredEntries.push({ date: d, weight: dailyWeightDict[d], idx });
        }
      });

      if (measuredEntries.length === 0) {
        kpiHtml = `
          <div class="card empty-state-box">
            <span style="color:var(--accent);">${icon("scale", "ui-icon-lg")}</span>
            <span class="empty-state-title">Нет записей веса</span>
            <p class="empty-state-sub">За выбранный период (${numDays} дней) вес не был зафиксирован. Запишите вес на вкладке «Здоровье».</p>
          </div>
        `;
        chartSvg = "";
      } else {
        const weights = measuredEntries.map((e) => e.weight);
        const latestW = weights[weights.length - 1];
        const firstW = weights[0];
        const minW = Math.min(...weights);
        const maxW = Math.max(...weights);
        const diff = (latestW - firstW).toFixed(1);
        const diffStr = diff > 0 ? `+${diff} кг` : `${diff} кг`;
        const diffColor = diff < 0 ? "var(--success)" : diff > 0 ? "var(--warning)" : "var(--hint)";

        kpiHtml = `
          <div class="kpi-grid">
            <div class="card kpi-card">
              <span class="kpi-label">Текущий вес</span>
              <span class="kpi-value" style="color:var(--text);">${latestW} кг</span>
              <span class="kpi-sub" style="color:${diffColor}; font-weight:600;">${diffStr} за период</span>
            </div>
            <div class="card kpi-card">
              <span class="kpi-label">Диапазон веса</span>
              <span class="kpi-value" style="color:var(--accent);">${minW} — ${maxW}</span>
              <span class="kpi-sub">Записей: ${measuredEntries.length}</span>
            </div>
          </div>
        `;

        const wRange = Math.max(1.0, maxW - minW);
        const plotMin = minW - wRange * 0.15;
        const plotMax = maxW + wRange * 0.15;
        const fullWRange = plotMax - plotMin;

        const points = measuredEntries.map((e) => {
          const x = paddingLeft + e.idx * colWidth + colWidth / 2;
          const y = paddingTop + (plotHeight - ((e.weight - plotMin) / fullWRange) * plotHeight);
          return { x, y, weight: e.weight, date: e.date };
        });

        const pointsStr = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        const firstX = points[0].x.toFixed(1);
        const lastX = points[points.length - 1].x.toFixed(1);
        const bottomY = (paddingTop + plotHeight).toFixed(1);
        const areaStr = `${firstX},${bottomY} ${pointsStr} ${lastX},${bottomY}`;

        let dotsSvg = "";
        points.forEach((p) => {
          dotsSvg += `
            <circle class="chart-point" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.8">
              <title>${p.date}: ${p.weight} кг</title>
            </circle>
            <text class="chart-text" x="${p.x.toFixed(1)}" y="${(p.y - 7).toFixed(1)}" font-size="9">${p.weight}</text>
          `;
        });

        let xAxisLabels = "";
        dates.forEach((d, idx) => {
          if ((idx % labelStep === 0) || (idx === numDays - 1)) {
            const x = paddingLeft + idx * colWidth + colWidth / 2;
            const dParts = d.split("-");
            const shortDate = dParts.length === 3 ? `${dParts[2]}.${dParts[1]}` : d;
            xAxisLabels += `<text class="chart-text" x="${x.toFixed(1)}" y="${svgHeight - 6}" font-size="9.5">${shortDate}</text>`;
          }
        });

        chartSvg = `
          <svg class="svg-chart" viewBox="0 0 ${svgWidth} ${svgHeight}">
            <defs>
              <linearGradient id="gradWeightArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.28" />
                <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
              </linearGradient>
            </defs>
            <polygon fill="url(#gradWeightArea)" points="${areaStr}"></polygon>
            <polyline class="chart-line" points="${pointsStr}"></polyline>
            ${dotsSvg}
            <line x1="${paddingLeft}" y1="${paddingTop + plotHeight}" x2="${svgWidth - paddingRight}" y2="${paddingTop + plotHeight}" stroke="var(--surface-border)"></line>
            ${xAxisLabels}
          </svg>
        `;

        let historyRows = measuredEntries.slice().reverse().slice(0, 5).map((e) => `
          <div class="list-row-clean">
            <span style="font-weight:500; font-size:0.88rem;">${formatShortDate(e.date, state.bootstrap?.local_date)}</span>
            <span class="badge">${e.weight} кг</span>
          </div>
        `).join("");

        detailSectionHtml = `
          <div class="card">
            <span class="card-title">${icon("scale")} Последние измерения веса</span>
            <div class="stack-col-tight">${historyRows}</div>
          </div>
        `;
      }
    } else if (metric === "sleep" && trackSleepStats) {
      const dailySleepDict = statsData.daily_sleep || {};
      const dailyQualityDict = statsData.daily_sleep_quality || {};
      const recentSleep = statsData.daily_sleep_recent || [];
      const targetSleepMin = sleepGoals.target_minutes || 480;
      const targetSleepHours = Number((targetSleepMin / 60).toFixed(1));

      const sleepMins = dates.map((d) => (typeof dailySleepDict[d] === "number" ? dailySleepDict[d] : 0));
      const sleepHoursVals = sleepMins.map((m) => Number((m / 60).toFixed(1)));
      const loggedVals = sleepMins.filter((m) => m > 0);
      const avgSleepMin = loggedVals.length > 0
        ? Math.round(loggedVals.reduce((acc, m) => acc + m, 0) / loggedVals.length)
        : 0;
      const goalDays = sleepMins.filter((m) => m >= targetSleepMin).length;
      const maxHours = Math.max(targetSleepHours + 1.5, ...sleepHoursVals, 8);

      const qualVals = Object.values(dailyQualityDict).filter((q) => typeof q === "number");
      const avgQualityStr = qualVals.length > 0
        ? ` · ★ ${(qualVals.reduce((a, b) => a + b, 0) / qualVals.length).toFixed(1)}/5`
        : "";

      kpiHtml = `
        <div class="kpi-grid">
          <div class="card kpi-card">
            <span class="kpi-label">Средний сон</span>
            <span class="kpi-value" style="color:var(--sleep);">${avgSleepMin > 0 ? formatSleepDuration(avgSleepMin) : "0м"}</span>
            <span class="kpi-sub">Цель: ${targetSleepHours}ч${avgQualityStr}</span>
          </div>
          <div class="card kpi-card">
            <span class="kpi-label">В норме</span>
            <span class="kpi-value" style="color:var(--success);">${goalDays} дн.</span>
            <span class="kpi-sub">Записей: ${loggedVals.length} из ${numDays}</span>
          </div>
        </div>
      `;

      chartSvg = buildBarChartSvg({
        vals: sleepHoursVals,
        maxVal: maxHours,
        colorTop: "var(--sleep)",
        colorBottom: "var(--sleep)",
        gradId: "gradSleep",
        unitSuffix: "ч",
        valueTooltipUnit: " ч",
        targetValue: targetSleepHours,
        targetLabel: `Цель: ${targetSleepHours}ч`,
      });

      const qualIcons = { 1: "😫", 2: "😕", 3: "😐", 4: "🙂", 5: "🤩" };
      const recentRows = recentSleep.length === 0
        ? `<div class="empty-state-box" style="padding:14px 0;"><span class="empty-state-sub">Нет записей сна за период (${numDays} дней)</span></div>`
        : recentSleep.slice(0, 6).map((s) => `
            <div class="list-row-clean">
              <div style="display:flex; flex-direction:column; gap:2px;">
                <span style="font-weight:500; font-size:0.86rem;">${formatShortDate(s.logged_date, state.bootstrap?.local_date)}</span>
                <span style="font-size:0.74rem; color:var(--hint); font-variant-numeric:tabular-nums;">${escapeHtml(s.bedtime_hm)} → ${escapeHtml(s.wake_hm)}</span>
              </div>
              <span class="badge badge-sleep">${formatSleepDuration(s.duration_minutes)}${s.quality ? ` · ${qualIcons[s.quality] || ""}` : ""}</span>
            </div>
          `).join("");

      detailSectionHtml = `
        <div class="card">
          <span class="card-title">${icon("moon")} Последние записи сна</span>
          <div class="stack-col-tight">${recentRows}</div>
        </div>
      `;
    }

    container.innerHTML = `
      <!-- Period Selector Pills -->
      <div class="period-selector">
        <button type="button" class="period-pill ${period === 7 ? "active" : ""}" data-period="7">7 дней</button>
        <button type="button" class="period-pill ${period === 15 ? "active" : ""}" data-period="15">15 дней</button>
        <button type="button" class="period-pill ${period === 30 ? "active" : ""}" data-period="30">30 дней</button>
        <button type="button" class="period-pill ${period === 90 ? "active" : ""}" data-period="90">90 дней</button>
      </div>

      <!-- Metric Switcher Tabs -->
      <div class="metric-tabs">
        <button type="button" class="metric-tab-btn ${metric === "focus" ? "active" : ""}" data-metric="focus">${icon("clock", "ui-icon-sm")} Фокус</button>
        <button type="button" class="metric-tab-btn ${metric === "habits" ? "active" : ""}" data-metric="habits">${icon("target", "ui-icon-sm")} Привычки</button>
        <button type="button" class="metric-tab-btn ${metric === "calories" ? "active" : ""}" data-metric="calories">${icon("flame", "ui-icon-sm")} Калории</button>
        <button type="button" class="metric-tab-btn ${metric === "water" ? "active" : ""}" data-metric="water">${icon("droplet", "ui-icon-sm")} Вода</button>
        <button type="button" class="metric-tab-btn ${metric === "weight" ? "active" : ""}" data-metric="weight">${icon("scale", "ui-icon-sm")} Вес</button>
        ${trackSleepStats ? `<button type="button" class="metric-tab-btn ${metric === "sleep" ? "active" : ""}" data-metric="sleep">${icon("moon", "ui-icon-sm")} Сон</button>` : ""}
      </div>

      <!-- KPI Summary Cards -->
      ${kpiHtml}

      <!-- Interactive Native SVG Chart -->
      ${chartSvg ? `
        <div class="card">
          <span class="card-title">${
            metric === "focus" ? `${icon("clock")} Минуты концентрации по дням` :
            metric === "habits" ? `${icon("target")} Выполнение привычек по дням` :
            metric === "calories" ? `${icon("flame")} Калории относительно цели (ккал)` :
            metric === "water" ? `${icon("droplet")} Выпитая вода относительно нормы (мл)` :
            metric === "sleep" ? `${icon("moon")} Длительность сна (часы)` :
            `${icon("scale")} Динамика изменения веса (кг)`
          }</span>
          <div class="chart-container">
            ${chartSvg}
          </div>
        </div>
      ` : ""}

      <!-- Detail Breakdowns -->
      ${detailSectionHtml}
    `;

    setupStatsEvents(container);
  }

  function setupStatsEvents(container) {
    container.querySelectorAll(".period-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        const p = parseInt(pill.dataset.period, 10);
        if (p === state.statsPeriod) return;
        haptic("light");
        state.statsPeriod = p;
        renderStatsView(container);
      });
    });

    container.querySelectorAll(".metric-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = btn.dataset.metric;
        if (m === state.statsMetric) return;
        haptic("light");
        state.statsMetric = m;
        renderStatsView(container);
      });
    });
  }

  // =========================================================================
  // 5. SETTINGS VIEW (Timezone, Checkin, Weight Reminder, Nutrition Goals, Mute)
  // =========================================================================
  function renderSettingsView(container) {
    const user = state.bootstrap?.user || {};
    const goals = state.bootstrap?.nutrition?.goals || {};
    const water = state.bootstrap?.water || {};
    const sleepGoals = state.bootstrap?.sleep?.goals || {};
    const trackSleep = Boolean(sleepGoals.track_sleep);
    const sleepTargetHours = Number(((sleepGoals.target_minutes || 480) / 60).toFixed(1));
    const trackSleepQuality = Boolean(sleepGoals.track_quality);
    const sleepRemEnabled = Boolean(sleepGoals.reminder_enabled);
    const sleepRemTime = sleepGoals.reminder_time || "23:00";

    const tz = user.utc_offset !== undefined ? user.utc_offset : 3;
    const checkinTime = user.checkin_time || "21:00";
    const weightRemEnabled = Boolean(user.weight_reminder_enabled);
    const weightRemTime = user.weight_reminder_time || "08:00";
    const muteUntil = user.notifications_muted_until || 0;
    const nowTs = Math.floor(Date.now() / 1000);
    const isMuted = muteUntil > nowTs || muteUntil === 2147483647;

    container.innerHTML = `
      <!-- Timezone & Checkin Time -->
      <div class="card">
        <span class="card-title">${icon("clock")} Часовой пояс и напоминания</span>
        <div class="form-group">
          <label class="form-label">Часовой пояс (UTC)</label>
          <select class="form-input" id="set-tz-select">
            ${Array.from({ length: 27 }, (_, i) => i - 12)
              .map((off) => `<option value="${off}" ${off === tz ? "selected" : ""}>UTC${off >= 0 ? "+" : ""}${off}</option>`)
              .join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Время вечернего чек-ина (ЧЧ:ММ)</label>
          <input type="time" class="form-input" id="set-checkin-time" value="${checkinTime}">
        </div>

        <div class="form-group settings-divider">
          <div class="settings-toggle-row">
            <label class="form-label" style="margin:0;">Утреннее напоминание о весе</label>
            <input type="checkbox" id="set-weight-rem-toggle" class="toggle-checkbox" ${weightRemEnabled ? "checked" : ""}>
          </div>
          <div id="set-weight-time-box" class="form-group ${weightRemEnabled ? "" : "hidden"}" style="margin-top:6px;">
            <label class="form-label">Время взвешивания</label>
            <input type="time" class="form-input" id="set-weight-time" value="${weightRemTime}">
          </div>
        </div>

        <button type="button" class="btn-timer-ctrl btn-primary" id="btn-save-general-settings" style="margin-top:4px;">Сохранить параметры</button>
      </div>

      <!-- Nutrition & Water Goals -->
      <div class="card">
        <span class="card-title">${icon("target")} Цели питания и трекинга</span>
        <div class="form-group">
          <label class="form-label">Дневная норма калорий (ккал)</label>
          <input type="number" class="form-input" id="set-goal-cals" value="${goals.target_calories || 2000}" min="500" max="10000">
        </div>

        <div class="settings-toggle-row" style="margin-top:2px;">
          <label class="form-label" style="margin:0;">Следить за БЖУ (белки, жиры, углеводы)</label>
          <input type="checkbox" id="set-track-bju-toggle" class="toggle-checkbox" ${goals.track_bju ? "checked" : ""}>
        </div>

        <div class="settings-toggle-row" style="margin-top:4px;">
          <label class="form-label" style="margin:0;">Следить за водным балансом</label>
          <input type="checkbox" id="set-track-water-toggle" class="toggle-checkbox" ${goals.track_water ? "checked" : ""}>
        </div>

        <div class="form-group ${goals.track_water ? "" : "hidden"}" id="set-water-target-box" style="margin-top:4px;">
          <label class="form-label">Цель воды в день (мл)</label>
          <input type="number" class="form-input" id="set-goal-water" value="${water.target_ml || 2000}" min="500" max="10000" step="100">
        </div>

        <button type="button" class="btn-timer-ctrl btn-primary" id="btn-save-nutrition-goals" style="margin-top:4px;">Сохранить цели</button>
      </div>

      <!-- Optional Sleep Tracking Card -->
      <div class="card">
        <div class="card-header">
          <span class="card-title" style="color:var(--sleep);">${icon("moon")} <span style="color:var(--text);">Отслеживание сна</span></span>
        </div>
        <div class="settings-toggle-row">
          <label class="form-label" for="set-track-sleep-toggle" style="margin:0;">Следить за сном во вкладке «Здоровье»</label>
          <input type="checkbox" id="set-track-sleep-toggle" class="toggle-checkbox" ${trackSleep ? "checked" : ""}>
        </div>
        <div id="set-sleep-options-box" class="form-group settings-divider ${trackSleep ? "" : "hidden"}" style="margin-top:6px;">
          <div class="form-group">
            <label class="form-label" for="set-sleep-target-hours">Цель сна (часов в сутки)</label>
            <input type="number" class="form-input" id="set-sleep-target-hours" value="${sleepTargetHours}" min="4" max="14" step="0.5">
          </div>
          <div class="settings-toggle-row">
            <label class="form-label" for="set-track-sleep-quality-toggle" style="margin:0;">Оценивать качество сна (необязательно)</label>
            <input type="checkbox" id="set-track-sleep-quality-toggle" class="toggle-checkbox" ${trackSleepQuality ? "checked" : ""}>
          </div>
          <div class="settings-toggle-row" style="margin-top:2px;">
            <label class="form-label" for="set-sleep-rem-toggle" style="margin:0;">Напоминание ко сну</label>
            <input type="checkbox" id="set-sleep-rem-toggle" class="toggle-checkbox" ${sleepRemEnabled ? "checked" : ""}>
          </div>
          <div id="set-sleep-rem-time-box" class="form-group ${sleepRemEnabled ? "" : "hidden"}" style="margin-top:4px;">
            <label class="form-label" for="set-sleep-rem-time">Время напоминания ко сну</label>
            <input type="time" class="form-input" id="set-sleep-rem-time" value="${sleepRemTime}">
          </div>
          <button type="button" class="btn-timer-ctrl btn-primary" id="btn-save-sleep-settings" style="margin-top:4px;">Сохранить настройки сна</button>
        </div>
      </div>

      <!-- Task Display Settings Card -->
      <div class="card">
        <div class="card-header">
          <span class="card-title">${icon("check")} Задачи</span>
        </div>
        <div class="settings-toggle-row">
          <label class="form-label" for="set-show-completed-tasks-toggle" style="margin:0;">Показывать завершённые задачи</label>
          <input type="checkbox" id="set-show-completed-tasks-toggle" class="toggle-checkbox" ${(user.show_completed_tasks === undefined || Boolean(user.show_completed_tasks)) ? "checked" : ""}>
        </div>
        <p style="font-size:0.78rem; color:var(--hint); margin:6px 0 0; line-height:1.35;">
          Во вкладке «Сегодня» — выполненные сегодня; во «Входящих» и «Все» — за всё время.
        </p>
      </div>

      <!-- Notifications Mute Card -->
      <div class="card">
        <div class="card-header">
          <span class="card-title">${icon("bell")} Уведомления</span>
          <span class="badge ${isMuted ? "badge-ice" : "badge-success"}">
            ${isMuted ? "Заглушены" : "Активны"}
          </span>
        </div>
        <div class="pill-group" style="width:100%; display:grid; grid-template-columns:repeat(4, 1fr); gap:3px;">
          <button type="button" class="pill-btn ${!isMuted ? "active" : ""}" data-mute="unmute">Вкл</button>
          <button type="button" class="pill-btn" data-mute="3600">1 час</button>
          <button type="button" class="pill-btn" data-mute="86400">24ч</button>
          <button type="button" class="pill-btn ${muteUntil === 2147483647 ? "active" : ""}" data-mute="forever">Всегда</button>
        </div>
        <button type="button" class="btn-timer-ctrl btn-secondary" id="btn-test-notification" style="margin-top:4px;">
          ${icon("bell", "ui-icon-sm")} Проверить доставку в чат
        </button>
      </div>
    `;

    document.getElementById("set-weight-rem-toggle")?.addEventListener("change", (e) => {
      document.getElementById("set-weight-time-box")?.classList.toggle("hidden", !e.target.checked);
    });

    document.getElementById("set-show-completed-tasks-toggle")?.addEventListener("change", async (e) => {
      const toggleEl = e.target;
      const checked = Boolean(toggleEl.checked);
      haptic("light");
      toggleEl.disabled = true;
      try {
        await apiFetch("/api/settings", {
          method: "PATCH",
          body: JSON.stringify({ show_completed_tasks: checked }),
        });
        if (state.bootstrap?.user) {
          state.bootstrap.user.show_completed_tasks = checked ? 1 : 0;
        }
        state.tasksData = [];
        await loadBootstrap();
        showToast(checked ? "Завершённые задачи включены" : "Завершённые задачи скрыты");
      } catch (_) {
        toggleEl.checked = !checked;
      } finally {
        toggleEl.disabled = false;
      }
    });

    document.getElementById("set-track-water-toggle")?.addEventListener("change", (e) => {
      document.getElementById("set-water-target-box")?.classList.toggle("hidden", !e.target.checked);
    });

    // Save general settings
    document.getElementById("btn-save-general-settings")?.addEventListener("click", async () => {
      haptic("medium");
      const offset = parseInt(document.getElementById("set-tz-select")?.value, 10);
      const ciTime = document.getElementById("set-checkin-time")?.value;
      const weightRem = document.getElementById("set-weight-rem-toggle")?.checked;
      const weightTime = document.getElementById("set-weight-time")?.value;

      try {
        await apiFetch("/api/settings", {
          method: "PATCH",
          body: JSON.stringify({
            utc_offset: offset,
            checkin_time: ciTime,
            weight_reminder_enabled: weightRem,
            weight_reminder_time: weightTime,
          }),
        });
        showToast("Настройки сохранены! ⚙️");
        await loadBootstrap();
      } catch (_) {}
    });

    // Save nutrition goals
    document.getElementById("btn-save-nutrition-goals")?.addEventListener("click", async () => {
      haptic("medium");
      const cals = parseInt(document.getElementById("set-goal-cals")?.value, 10);
      const trackBju = document.getElementById("set-track-bju-toggle")?.checked;
      const trackWater = document.getElementById("set-track-water-toggle")?.checked;
      const waterTgt = parseInt(document.getElementById("set-goal-water")?.value, 10);

      try {
        await apiFetch("/api/nutrition/goals", {
          method: "PATCH",
          body: JSON.stringify({
            target_calories: cals,
            track_bju: trackBju,
            track_water: trackWater,
            water_target_ml: waterTgt,
          }),
        });
        showToast("Цели обновлены! 🎯");
        await loadBootstrap();
      } catch (_) {}
    });

    // Optional Sleep settings toggles & save
    document.getElementById("set-track-sleep-toggle")?.addEventListener("change", async (e) => {
      const toggleEl = e.target;
      const checked = Boolean(toggleEl.checked);
      haptic("light");
      document.getElementById("set-sleep-options-box")?.classList.toggle("hidden", !checked);
      toggleEl.disabled = true;
      try {
        await apiFetch("/api/sleep/goals", {
          method: "PATCH",
          body: JSON.stringify({ track_sleep: checked }),
        });
        showToast(checked ? "Трекинг сна включён 🌙" : "Трекинг сна отключён");
        await loadBootstrap();
      } catch (_) {
        toggleEl.checked = !checked;
        document.getElementById("set-sleep-options-box")?.classList.toggle("hidden", checked);
      } finally {
        toggleEl.disabled = false;
      }
    });

    document.getElementById("set-track-sleep-quality-toggle")?.addEventListener("change", async (e) => {
      const toggleEl = e.target;
      const checked = Boolean(toggleEl.checked);
      haptic("light");
      toggleEl.disabled = true;
      try {
        await apiFetch("/api/sleep/goals", {
          method: "PATCH",
          body: JSON.stringify({ track_quality: checked }),
        });
        showToast(checked ? "Оценка качества сна включена" : "Оценка качества сна скрыта");
        await loadBootstrap();
      } catch (_) {
        toggleEl.checked = !checked;
      } finally {
        toggleEl.disabled = false;
      }
    });

    document.getElementById("set-sleep-rem-toggle")?.addEventListener("change", (e) => {
      document.getElementById("set-sleep-rem-time-box")?.classList.toggle("hidden", !e.target.checked);
    });

    document.getElementById("btn-save-sleep-settings")?.addEventListener("click", async () => {
      const hoursVal = parseFloat(String(document.getElementById("set-sleep-target-hours")?.value || "8").replace(",", "."));
      if (isNaN(hoursVal) || hoursVal < 4 || hoursVal > 14) {
        showToast("Укажите цель сна от 4 до 14 часов", true);
        return;
      }
      haptic("medium");
      const trackSleepChecked = Boolean(document.getElementById("set-track-sleep-toggle")?.checked);
      const trackQualityChecked = Boolean(document.getElementById("set-track-sleep-quality-toggle")?.checked);
      const remEnabled = Boolean(document.getElementById("set-sleep-rem-toggle")?.checked);
      const remTime = document.getElementById("set-sleep-rem-time")?.value || "23:00";

      try {
        await apiFetch("/api/sleep/goals", {
          method: "PATCH",
          body: JSON.stringify({
            track_sleep: trackSleepChecked,
            target_minutes: Math.round(hoursVal * 60),
            track_quality: trackQualityChecked,
            reminder_enabled: remEnabled,
            reminder_time: remTime,
          }),
        });
        showToast("Настройки сна сохранены! 🌙");
        await loadBootstrap();
      } catch (_) {}
    });

    // Mute actions
    container.querySelectorAll("[data-mute]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        haptic("medium");
        const action = btn.dataset.mute;
        const payload = {};
        if (action === "unmute") {
          payload.mute_action = "unmute";
        } else if (action === "forever") {
          payload.mute_action = "forever";
        } else {
          payload.mute_action = parseInt(action, 10);
        }

        try {
          await apiFetch("/api/settings", {
            method: "PATCH",
            body: JSON.stringify(payload),
          });
          showToast("Статус уведомлений обновлен");
          await loadBootstrap();
        } catch (_) {}
      });
    });

    // Test notification button
    document.getElementById("btn-test-notification")?.addEventListener("click", async () => {
      haptic("medium");
      try {
        await apiFetch("/api/settings/test-notification", { method: "POST" });
        showToast("🔔 Тестовое уведомление отправлено в чат Telegram!");
      } catch (err) {
        showToast(err.message || "Ошибка отправки теста", true);
      }
    });
  }

  // App Bootstrap
  document.addEventListener("DOMContentLoaded", () => {
    initTelegram();
    setupTabs();
    setupFloatingFocusBarEvents();
    loadBootstrap();
  });
})();
