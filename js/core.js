/* DayLog — State, storage, formatting, rendering & core interactions */

  const STORAGE_KEY = 'daylog_office_entries_v1';
  const OFFICE_HOURS_KEY = 'daylog_office_hours_v1';
  const TIMER_KEY = 'daylog_active_timer_v1';
  const THEME_KEY = 'daylog_theme_v2';
  const GOAL_KEY = 'daylog_goal_hours_v1';
  const NUDGE_KEY = 'daylog_nudge_mins_v1';
  const TODO_KEY = 'daylog_todos_v1';
  const CLIPBOARD_KEY = 'daylog_clipboard_v1';
  const PAUSED_KEY = 'daylog_paused_v1';
  const TEMPLATES_KEY = 'daylog_templates_v1';
  const CAT_LABELS_KEY = 'daylog_cat_labels_v1';
  const ZOOM_KEY = 'daylog_zoom_v1';
  const BACKUP_KEY = 'daylog_last_backup_v1';
  const ZOOM_LEVELS = { compact: 120, normal: 192, expanded: 300 };
  let zoomMode = loadJSON(ZOOM_KEY, 'normal');
  let HOUR_WIDTH = ZOOM_LEVELS[zoomMode] || 192;
  const LANE_GUTTER = 120;
  const START_HOUR = 0;
  const END_HOUR = 24;

  const CAT_SWATCHES = [
    { light: '#2B4C7E', dark: '#6E95D1' },
    { light: '#9A5B13', dark: '#D99B4E' },
    { light: '#2A6B4F', dark: '#66B38F' },
    { light: '#7D4E57', dark: '#C48B96' },
    { light: '#5E4375', dark: '#A78BFA' },
    { light: '#1F6E75', dark: '#5CB8C0' },
    { light: '#9C4A36', dark: '#D97E68' },
    { light: '#4A4945', dark: '#9C9990' }
  ];
  const DEFAULT_CATEGORIES = [
    { id: 'focus', label: 'Work', light: '#2B4C7E', dark: '#6E95D1', dashed: false },
    { id: 'meeting', label: 'Meeting', light: '#9A5B13', dark: '#D99B4E', dashed: false },
    { id: 'admin', label: 'Admin', light: '#2A6B4F', dark: '#66B38F', dashed: false },
    { id: 'break', label: 'Break', light: '#7D4E57', dark: '#C48B96', dashed: true }
  ];
  const CATEGORIES_KEY = 'daylog_categories_v1';
  let categoriesList = loadJSON(CATEGORIES_KEY, null);
  if (!Array.isArray(categoriesList) || categoriesList.length === 0) {
    categoriesList = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES));
  }
  const CATEGORIES = {};
  function rebuildCategoriesMap() {
    for (const k of Object.keys(CATEGORIES)) delete CATEGORIES[k];
    const isTerminal = document.documentElement.classList.contains('terminal');
    const isDark = isTerminal || document.documentElement.classList.contains('dark') || document.documentElement.classList.contains('sepia');
    const termColors = { focus: '#4ADE80', meeting: '#FBBF24', admin: '#60A5FA', break: '#FB7185' };
    for (const c of categoriesList) {
      const hex = isTerminal && termColors[c.id] ? termColors[c.id] : (isDark ? (c.dark || c.light) : c.light);
      CATEGORIES[c.id] = {
        ...c,
        hex,
        bgMix: `color-mix(in srgb, ${hex} 14%, var(--bg-surface))`
      };
    }
  }
  function getCategory(id) {
    return CATEGORIES[id] || CATEGORIES[categoriesList[0].id] || { id: 'focus', label: 'Work', hex: '#6E95D1', bgMix: 'var(--bg-subtle)', dashed: false };
  }

  // State
  let allData = loadJSON(STORAGE_KEY, {});
  let officeHoursData = loadJSON(OFFICE_HOURS_KEY, {});
  let activeTimer = loadJSON(TIMER_KEY, null);
  let todos = loadJSON(TODO_KEY, []);
  let clipboardItems = loadJSON(CLIPBOARD_KEY, []);
  if (!Array.isArray(clipboardItems)) clipboardItems = [];
  let pausedTasks = loadJSON(PAUSED_KEY, []);
  let todoCategory = 'focus';
  let sidebarTab = 'tasks'; // 'tasks' | 'todo'
  let selectedDate = toDateKey(new Date());
  let viewMode = 'day'; // 'day' | 'week' | 'month'
  let templates = loadJSON(TEMPLATES_KEY, []);
  let customLabels = loadJSON(CAT_LABELS_KEY, null);
  let daySubView = 'timeline'; // 'timeline' | 'list'
  let selectedCategory = 'focus';
  let groupFilterCategory = 'focus';
  let groupFilterQuery = '';
  let groupSortBy = 'time'; // 'time' | 'name'
  let groupMode = 'tasks'; // 'tasks' | 'tags'
  let groupFilterTag = 'all';
  let dailyGoalHours = Number(loadJSON(GOAL_KEY, 8)) || 8;
  let nudgeMinutes = loadJSON(NUDGE_KEY, 60); // 60 | 90 | 0 (off)
  let dragState = null;
  let createDrag = null;
  let suppressNextBlockClick = false;
  let zenMode = false;
  let timerTargetMins = 0; // 0 = stopwatch, 25 = 25m pomodoro, 50 = 50m
  let undoSnapshot = null;
  let lastSidebarEntries = [];
  let lastSidebarLabel = 'Today';
  let editingCategory = 'focus';
  let toastTimer = null;
  let timerInterval = null;

  // DOM Elements
  const taskInput = document.getElementById('taskInput');
  const startTimeInput = document.getElementById('startTimeInput');
  const endTimeInput = document.getElementById('endTimeInput');
  const durationPreview = document.getElementById('durationPreview');
  const quickAddForm = document.getElementById('quickAddForm');
  const timelineScroll = document.getElementById('timelineScroll');
  const timelineCanvas = document.getElementById('timelineCanvas');
  const hourGrid = document.getElementById('hourGrid');
  const blocksLayer = document.getElementById('blocksLayer');
  const nowIndicator = document.getElementById('nowIndicator');
  const nowTimeBadge = document.getElementById('nowTimeBadge');
  const liveClockBtn = document.getElementById('liveClockBtn');
  const CLOCK_FMT_KEY = 'daylog_clock_24h_v1';
  let use24hClock = loadJSON(CLOCK_FMT_KEY, false);
  const entryCountBadge = document.getElementById('entryCountBadge');
  const totalTimeDisplay = document.getElementById('totalTimeDisplay');
  const totalLoggedHeading = document.getElementById('totalLoggedHeading');
  const taskBreakdownHeading = document.getElementById('taskBreakdownHeading');
  const categoryBar = document.getElementById('categoryBar');
  const categoryLegend = document.getElementById('categoryLegend');
  const taskSummaryList = document.getElementById('taskSummaryList');
  const filteredTaskTotal = document.getElementById('filteredTaskTotal');
  const groupSortBtn = document.getElementById('groupSortBtn');
  const groupSearchInput = document.getElementById('groupSearchInput');
  const clearGroupSearchBtn = document.getElementById('clearGroupSearchBtn');
  const groupModeTasksBtn = document.getElementById('groupModeTasksBtn');
  const groupModeTagsBtn = document.getElementById('groupModeTagsBtn');
  const tagFilterRow = document.getElementById('tagFilterRow');
  const goalDisplayBtn = document.getElementById('goalDisplayBtn');
  const goalHoursInput = document.getElementById('goalHoursInput');
  const goalProgressWrap = document.getElementById('goalProgressWrap');
  const goalProgressBar = document.getElementById('goalProgressBar');
  const goalProgressText = document.getElementById('goalProgressText');
  const breakNudgeBadge = document.getElementById('breakNudgeBadge');
  const nudgeCycleBtn = document.getElementById('nudgeCycleBtn');
  const shortcutsModal = document.getElementById('shortcutsModal');
  const toastMsg = document.getElementById('toastMsg');
  const toastUndoBtn = document.getElementById('toastUndoBtn');
  const timerModeBtn = document.getElementById('timerModeBtn');
  const editNotesInput = document.getElementById('editNotesInput');
  const editNotesBulletBtn = document.getElementById('editNotesBulletBtn');
  const editDurationBadge = document.getElementById('editDurationBadge');
  const editLinksPreview = document.getElementById('editLinksPreview');
  const toggleQuickNotesBtn = document.getElementById('toggleQuickNotesBtn');
  const quickNotesRow = document.getElementById('quickNotesRow');
  const taskNotesInput = document.getElementById('taskNotesInput');
  const quickNotesBulletBtn = document.getElementById('quickNotesBulletBtn');
  const sidebarTabTasksBtn = document.getElementById('sidebarTabTasksBtn');
  const sidebarTabTodoBtn = document.getElementById('sidebarTabTodoBtn');
  const sidebarTabClipBtn = document.getElementById('sidebarTabClipBtn');
  const sidebarTasksPanel = document.getElementById('sidebarTasksPanel');
  const sidebarTodoPanel = document.getElementById('sidebarTodoPanel');
  const sidebarClipPanel = document.getElementById('sidebarClipPanel');
  const clipCountBadge = document.getElementById('clipCountBadge');
  const clipAddForm = document.getElementById('clipAddForm');
  const clipInput = document.getElementById('clipInput');
  const clipPasteBtn = document.getElementById('clipPasteBtn');
  const clipSearchInput = document.getElementById('clipSearchInput');
  const clearUnpinnedClipsBtn = document.getElementById('clearUnpinnedClipsBtn');
  const clipListContainer = document.getElementById('clipListContainer');
  const todoCountBadge = document.getElementById('todoCountBadge');
  const todoAddForm = document.getElementById('todoAddForm');
  const todoInput = document.getElementById('todoInput');
  const todoCatCycleBtn = document.getElementById('todoCatCycleBtn');
  const todoCatDot = document.getElementById('todoCatDot');
  const todoListContainer = document.getElementById('todoListContainer');
  const currentDateLabel = document.getElementById('currentDateLabel');
  const categoryRatioLabel = document.getElementById('categoryRatioLabel');
  const toastEl = document.getElementById('toast');

  // New feature DOM refs
  const modeDayBtn = document.getElementById('modeDayBtn');
  const modeWeekBtn = document.getElementById('modeWeekBtn');
  const modeMonthBtn = document.getElementById('modeMonthBtn');
  const monthViewContainer = document.getElementById('monthViewContainer');
  const monthHeatmapGrid = document.getElementById('monthHeatmapGrid');
  const zoomToggleBtn = document.getElementById('zoomToggleBtn');
  const templatesModal = document.getElementById('templatesModal');
  const templatesList = document.getElementById('templatesList');
  const templateNameInput = document.getElementById('templateNameInput');
  const labelsModal = document.getElementById('labelsModal');
  const mainPanelTitle = document.getElementById('mainPanelTitle');
  const daySubViewToggle = document.getElementById('daySubViewToggle');
  const subViewTimelineBtn = document.getElementById('subViewTimelineBtn');
  const subViewLanesBtn = document.getElementById('subViewLanesBtn');
  const subViewListBtn = document.getElementById('subViewListBtn');
  const rulerGutter = document.getElementById('rulerGutter');
  const hourRulerTicks = document.getElementById('hourRulerTicks');
  const lanesLabelsCol = document.getElementById('lanesLabelsCol');
  const lanesGridLayer = document.getElementById('lanesGridLayer');
  const scrollToNowBtn = document.getElementById('scrollToNowBtn');
  const todayListContainer = document.getElementById('todayListContainer');
  const todayListItems = document.getElementById('todayListItems');
  const weekViewContainer = document.getElementById('weekViewContainer');
  const weekDaysList = document.getElementById('weekDaysList');

  const officeHoursSection = document.getElementById('officeHoursSection');
  const officeCheckInBtn = document.getElementById('officeCheckInBtn');
  const officeCheckOutBtn = document.getElementById('officeCheckOutBtn');
  const officeInTimeLabel = document.getElementById('officeInTimeLabel');
  const officeOutTimeLabel = document.getElementById('officeOutTimeLabel');
  const editOfficeInBtn = document.getElementById('editOfficeInBtn');
  const editOfficeOutBtn = document.getElementById('editOfficeOutBtn');
  const officeInEditInput = document.getElementById('officeInEditInput');
  const officeOutEditInput = document.getElementById('officeOutEditInput');
  const clearOfficeInBtn = document.getElementById('clearOfficeInBtn');
  const clearOfficeOutBtn = document.getElementById('clearOfficeOutBtn');
  const officeSpanLabel = document.getElementById('officeSpanLabel');
  const officeUnloggedLabel = document.getElementById('officeUnloggedLabel');
  const officeInMarker = document.getElementById('officeInMarker');
  const officeOutMarker = document.getElementById('officeOutMarker');
  const officeInBadge = document.getElementById('officeInBadge');
  const officeOutBadge = document.getElementById('officeOutBadge');

  const timerToggleBtn = document.getElementById('timerToggleBtn');
  const timerToggleLabel = document.getElementById('timerToggleLabel');
  const doingNowBanner = document.getElementById('doingNowBanner');
  const doingNowTitle = document.getElementById('doingNowTitle');
  const doingNowSince = document.getElementById('doingNowSince');
  const doingNowElapsed = document.getElementById('doingNowElapsed');
  const doingNowStopBtn = document.getElementById('doingNowStopBtn');
  const doingNowPauseBtn = document.getElementById('doingNowPauseBtn');
  const pausedTasksRow = document.getElementById('pausedTasksRow');
  const pausedTasksList = document.getElementById('pausedTasksList');
  const dragCreateGhost = document.getElementById('dragCreateGhost');
  const dragCreateLabel = document.getElementById('dragCreateLabel');
  const dragTooltip = document.getElementById('dragTooltip');
  const zenModeBtn = document.getElementById('zenModeBtn');
  const mainTimelineSection = document.getElementById('mainTimelineSection');
  const mainSidebar = document.getElementById('mainSidebar');
  const quickAddWrapper = document.getElementById('quickAddWrapper');

  const recentTasksRow = document.getElementById('recentTasksRow');
  const recentTasksList = document.getElementById('recentTasksList');

  const exportMenuBtn = document.getElementById('exportMenuBtn');
  const exportDropdown = document.getElementById('exportDropdown');
  const restoreFileInput = document.getElementById('restoreFileInput');

  // Modals
  const editModal = document.getElementById('editModal');
  const editForm = document.getElementById('editForm');
  const editIdInput = document.getElementById('editIdInput');
  const editTitleInput = document.getElementById('editTitleInput');
  const editStartInput = document.getElementById('editStartInput');
  const editEndInput = document.getElementById('editEndInput');
  const clearModal = document.getElementById('clearModal');
  const clearDateLabel = document.getElementById('clearDateLabel');

  // Storage helpers
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  // Date & Time Helpers
  function toDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function getWeekDates(anchorKey) {
    const d = parseDateKey(anchorKey);
    const day = d.getDay(); // 0=Sun..6=Sat
    const diffToMon = (day === 0 ? -6 : 1 - day);
    const mon = new Date(d);
    mon.setDate(d.getDate() + diffToMon);
    const keys = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(mon);
      cur.setDate(mon.getDate() + i);
      keys.push(toDateKey(cur));
    }
    return keys;
  }

  function formatDateDisplay(key) {
    const todayKey = toDateKey(new Date());
    const d = parseDateKey(key);
    if (key === todayKey) {
      return 'Today · ' + d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }

  const quickCatGroup = document.getElementById('quickCatGroup');
  const groupCatFilterRow = document.getElementById('groupCatFilterRow');
  const editCatGrid = document.getElementById('editCatGrid');
  const manageCatsList = document.getElementById('manageCatsList');
  const newCatSwatchPicker = document.getElementById('newCatSwatchPicker');
  const newCatNameInput = document.getElementById('newCatNameInput');
  let selectedNewSwatchIdx = 4;

  function applyCustomLabels() {
    if (customLabels && typeof customLabels === 'object') {
      for (const c of categoriesList) {
        if (customLabels[c.id]) c.label = customLabels[c.id];
      }
    }
    rebuildCategoriesMap();
    renderCategoryControls();
  }

  function renderCategoryControls() {
    if (!CATEGORIES[selectedCategory]) selectedCategory = categoriesList[0].id;
    if (groupFilterCategory !== 'all' && !CATEGORIES[groupFilterCategory]) groupFilterCategory = 'all';

    quickCatGroup.innerHTML = categoriesList.map(c => {
      const cat = getCategory(c.id);
      const active = c.id === selectedCategory;
      const style = active ? `background-color: ${cat.hex}; color: var(--bg-surface);` : '';
      const cls = active
        ? 'cat-btn flex items-center gap-1.5 px-2 py-1 rounded-sm text-xs font-medium transition-colors'
        : 'cat-btn flex items-center gap-1.5 px-2 py-1 rounded-sm text-xs font-medium transition-colors text-[#575652] hover:text-[#141413]';
      return `<button type="button" data-cat="${escapeHtml(c.id)}" style="${style}" class="${cls}">
        <span class="w-2 h-2 rounded-full" style="background-color: ${active ? 'currentColor' : cat.hex};"></span>
        <span>${escapeHtml(cat.label)}</span>
      </button>`;
    }).join('');

    const allActive = groupFilterCategory === 'all';
    let groupHtml = `<button type="button" data-group-cat="all" class="group-cat-btn inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-sm border ${allActive ? 'border-[#141413] bg-[#141413] text-[#F4F3EE]' : 'border-[#D6D4CC] text-[#575652] hover:border-[#141413]'} transition-colors">All</button>`;
    groupHtml += categoriesList.map(c => {
      const cat = getCategory(c.id);
      const active = groupFilterCategory === c.id;
      const style = active ? `background-color: ${cat.hex}; border-color: ${cat.hex}; color: var(--bg-surface);` : '';
      const cls = active
        ? 'group-cat-btn inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-sm border transition-colors'
        : 'group-cat-btn inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-sm border border-[#D6D4CC] text-[#575652] hover:border-[#141413] transition-colors';
      return `<button type="button" data-group-cat="${escapeHtml(c.id)}" style="${style}" class="${cls}"><span class="w-1.5 h-1.5 rounded-full" style="background-color: ${active ? 'currentColor' : cat.hex};"></span>${escapeHtml(cat.label)}</button>`;
    }).join('');
    groupCatFilterRow.innerHTML = groupHtml;

    editCatGrid.innerHTML = categoriesList.map(c => {
      const cat = getCategory(c.id);
      const active = c.id === editingCategory;
      const style = active ? `background-color: ${cat.hex}; border-color: ${cat.hex}; color: var(--bg-surface);` : '';
      return `<button type="button" data-edit-cat="${escapeHtml(c.id)}" style="${style}" class="edit-cat-btn px-2.5 py-1.5 rounded-sm text-xs font-medium border border-[#D6D4CC] text-[#141413]">${escapeHtml(cat.label)}</button>`;
    }).join('');
  }

  function formatMonthDisplay(anchorKey) {
    const d = parseDateKey(anchorKey);
    return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }

  function formatWeekDisplay(anchorKey) {
    const keys = getWeekDates(anchorKey);
    const s = parseDateKey(keys[0]);
    const e = parseDateKey(keys[6]);
    return `${s.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${e.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  }

  function timeToMinutes(t) {
    if (!t || !t.includes(':')) return 0;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  }

  function minutesToTime(mins) {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, mins));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function formatDuration(mins) {
    if (mins <= 0) return '0m';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  function formatDurationClock(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }

  function formatHourLabel(hour) {
    if (use24hClock) return `${String(hour).padStart(2, '0')}:00`;
    if (hour === 0) return '12 AM';
    if (hour < 12) return `${hour} AM`;
    if (hour === 12) return '12 PM';
    return `${hour - 12} PM`;
  }

  function extractTags(title) {
    const matches = String(title).match(/#[a-zA-Z0-9_-]+/g);
    return matches ? Array.from(new Set(matches.map(t => t.toLowerCase()))) : [];
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let toastCustomAction = null;
  function showToast(msg, canUndo = false) {
    toastMsg.textContent = msg;
    toastCustomAction = null;
    toastUndoBtn.textContent = 'Undo';
    toastUndoBtn.classList.toggle('hidden', !canUndo);
    toastEl.classList.remove('opacity-0', 'translate-y-2', 'pointer-events-none');
    toastEl.classList.add('pointer-events-auto');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('opacity-0', 'translate-y-2', 'pointer-events-none');
      toastEl.classList.remove('pointer-events-auto');
    }, canUndo ? 4500 : 2200);
  }

  function showToastAction(msg, label, fn, duration = 6000) {
    toastMsg.textContent = msg;
    toastCustomAction = fn;
    toastUndoBtn.textContent = label;
    toastUndoBtn.classList.remove('hidden');
    toastEl.classList.remove('opacity-0', 'translate-y-2', 'pointer-events-none');
    toastEl.classList.add('pointer-events-auto');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('opacity-0', 'translate-y-2', 'pointer-events-none');
      toastEl.classList.remove('pointer-events-auto');
    }, duration);
  }

  function saveUndoSnapshot(dateKey = selectedDate) {
    undoSnapshot = {
      dateKey,
      entries: JSON.parse(JSON.stringify(getEntries(dateKey)))
    };
  }

  toastUndoBtn.addEventListener('click', () => {
    if (toastCustomAction) {
      const fn = toastCustomAction;
      toastCustomAction = null;
      toastUndoBtn.classList.add('hidden');
      fn();
      return;
    }
    if (!undoSnapshot) return;
    const snap = undoSnapshot;
    undoSnapshot = null;
    setEntries(snap.entries, snap.dateKey);
    selectedDate = snap.dateKey;
    syncSmartDefaultTimes();
    renderAll();
    showToast('Undone');
  });

  function getEntries(dateKey = selectedDate) {
    return (allData[dateKey] || []).slice().sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  }

  function setEntries(list, dateKey = selectedDate) {
    allData[dateKey] = list;
    saveJSON(STORAGE_KEY, allData);
  }

  function getOfficeHours(dateKey = selectedDate) {
    return officeHoursData[dateKey] || { entry: '', exit: '' };
  }

  // Compute merged logged minutes inside [winStart, winEnd]
  function getLoggedWithinWindow(entries, winStart, winEnd) {
    const intervals = [];
    for (const e of entries) {
      const s = Math.max(winStart, timeToMinutes(e.start));
      const en = Math.min(winEnd, timeToMinutes(e.end));
      if (en > s) intervals.push([s, en]);
    }
    if (intervals.length === 0) return 0;
    intervals.sort((a, b) => a[0] - b[0]);
    let merged = 0;
    let [curS, curE] = intervals[0];
    for (let i = 1; i < intervals.length; i++) {
      const [ns, ne] = intervals[i];
      if (ns <= curE) {
        curE = Math.max(curE, ne);
      } else {
        merged += curE - curS;
        curS = ns;
        curE = ne;
      }
    }
    merged += curE - curS;
    return merged;
  }

  // Smart default times for quick entry
  function syncSmartDefaultTimes() {
    const entries = getEntries();
    if (entries.length > 0) {
      const last = entries[entries.length - 1];
      const lastEnd = timeToMinutes(last.end);
      const nextEnd = Math.min(23 * 60 + 55, lastEnd + 30);
      startTimeInput.value = minutesToTime(lastEnd);
      endTimeInput.value = minutesToTime(nextEnd);
    } else {
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const roundedEnd = Math.round(nowMins / 5) * 5;
      const start = Math.max(0, roundedEnd - 30);
      startTimeInput.value = minutesToTime(start);
      endTimeInput.value = minutesToTime(Math.max(start + 15, roundedEnd));
    }
    updateDurationPreview();
  }

  function updateDurationPreview() {
    const s = timeToMinutes(startTimeInput.value);
    const e = timeToMinutes(endTimeInput.value);
    const diff = e - s;
    if (diff > 0) {
      durationPreview.textContent = formatDuration(diff);
      durationPreview.className = 'ml-1 text-[11px] font-semibold text-[#141413] border border-[#141413] bg-[#FAF9F5] px-1.5 py-0.5 rounded-sm font-mono-num';
    } else {
      durationPreview.textContent = 'Invalid';
      durationPreview.className = 'ml-1 text-[11px] font-semibold text-[#F4F3EE] bg-[#141413] px-1.5 py-0.5 rounded-sm font-mono-num';
    }
  }

  // Build horizontal hour ruler & vertical gridlines
  function renderHourGrid() {
    const totalW = LANE_GUTTER + (END_HOUR - START_HOUR) * HOUR_WIDTH;
    timelineCanvas.style.width = `${totalW}px`;
    let ticksHtml = '';
    let gridHtml = '';
    for (let h = START_HOUR; h < END_HOUR; h++) {
      const left = (h - START_HOUR) * HOUR_WIDTH;
      ticksHtml += `
        <div class="absolute top-0 bottom-0 flex items-center pl-1.5 text-[10px] font-mono-num text-[#6B6963] select-none border-l border-[#D6D4CC]" style="left: ${left}px; width: ${HOUR_WIDTH}px;">
          ${formatHourLabel(h)}
        </div>
      `;
      gridHtml += `
        <div class="absolute top-0 bottom-0 border-l border-[#D6D4CC]" style="left: ${left}px; width: ${HOUR_WIDTH}px;">
          <div class="absolute top-0 bottom-0 left-1/2 border-l border-dotted border-[#E2DFD6]"></div>
        </div>
      `;
    }
    hourRulerTicks.innerHTML = ticksHtml;
    hourGrid.innerHTML = gridHtml;
  }

  function formatClockTime(d, withSeconds = false) {
    const h24 = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const sec = String(d.getSeconds()).padStart(2, '0');
    if (use24hClock) {
      return withSeconds ? `${String(h24).padStart(2, '0')}:${m}:${sec}` : `${String(h24).padStart(2, '0')}:${m}`;
    }
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 || 12;
    return withSeconds ? `${h12}:${m}:${sec} ${ampm}` : `${h12}:${m} ${ampm}`;
  }

  function updateLiveClock() {
    const now = new Date();
    liveClockBtn.textContent = formatClockTime(now, true);
  }

  function updateNowIndicator() {
    const todayKey = toDateKey(new Date());
    if (selectedDate !== todayKey) {
      nowIndicator.classList.add('hidden');
      return;
    }
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const left = LANE_GUTTER + (mins / 60) * HOUR_WIDTH;
    nowIndicator.style.left = `${left}px`;
    nowTimeBadge.textContent = formatClockTime(now, false);
    nowIndicator.classList.remove('hidden');
  }

  function scrollToHour(hour, smooth = false) {
    const target = Math.max(0, hour * HOUR_WIDTH - 80);
    timelineScroll.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' });
  }

  function formatHHMMDisplay(hhmm) {
    if (!hhmm) return '';
    const [hStr, mStr] = hhmm.split(':');
    const h24 = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (Number.isNaN(h24) || Number.isNaN(m)) return hhmm;
    if (use24hClock) return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
  }

  function getCurrentHHMM() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  function renderOfficeHours() {
    const { entry, exit } = getOfficeHours();
    const entryDisp = formatHHMMDisplay(entry);
    const exitDisp = formatHHMMDisplay(exit);
    officeInTimeLabel.textContent = entryDisp || '--:--';
    officeOutTimeLabel.textContent = exitDisp || '--:--';
    clearOfficeInBtn.classList.toggle('hidden', !entry);
    clearOfficeOutBtn.classList.toggle('hidden', !exit);

    if (entry) {
      const inMins = timeToMinutes(entry);
      officeInMarker.style.left = `${LANE_GUTTER + (inMins / 60) * HOUR_WIDTH}px`;
      officeInBadge.textContent = `In · ${entryDisp}`;
      officeInMarker.classList.remove('hidden');
    } else {
      officeInMarker.classList.add('hidden');
    }

    if (exit) {
      const outMins = timeToMinutes(exit);
      officeOutMarker.style.left = `${LANE_GUTTER + (outMins / 60) * HOUR_WIDTH}px`;
      officeOutBadge.textContent = `Out · ${exitDisp}`;
      officeOutMarker.classList.remove('hidden');
    } else {
      officeOutMarker.classList.add('hidden');
    }

    if (entry && exit) {
      const inM = timeToMinutes(entry);
      const outM = timeToMinutes(exit);
      const diff = outM - inM;
      if (diff > 0) {
        officeSpanLabel.textContent = `${formatDuration(diff)} at office`;
        const loggedInWin = getLoggedWithinWindow(getEntries(), inM, outM);
        const unlogged = Math.max(0, diff - loggedInWin);
        officeUnloggedLabel.textContent = `${formatDuration(loggedInWin)} logged · ${formatDuration(unlogged)} unlogged`;
        officeUnloggedLabel.classList.remove('hidden');
      } else {
        officeSpanLabel.textContent = 'Check times';
        officeUnloggedLabel.classList.add('hidden');
      }
    } else if (entry) {
      officeSpanLabel.textContent = `In at ${entryDisp}`;
      officeUnloggedLabel.classList.add('hidden');
    } else if (exit) {
      officeSpanLabel.textContent = `Out at ${exitDisp}`;
      officeUnloggedLabel.classList.add('hidden');
    } else {
      officeSpanLabel.textContent = 'Not set';
      officeUnloggedLabel.classList.add('hidden');
    }
  }

  // Compute horizontal sub-rows for overlapping events (accounting for min-width so short blocks never collide)
  function layoutEntries(entries) {
    const minVisualMins = Math.max(1, (64 / HOUR_WIDTH) * 60);
    const items = entries.map(e => {
      const startMin = timeToMinutes(e.start);
      const endMin = timeToMinutes(e.end);
      return {
        ...e,
        startMin,
        endMin,
        visualEndMin: Math.max(endMin, startMin + minVisualMins)
      };
    });

    const clusters = [];
    let currentCluster = [];
    let clusterEnd = -1;

    for (const item of items) {
      if (currentCluster.length === 0 || item.startMin < clusterEnd) {
        currentCluster.push(item);
        clusterEnd = Math.max(clusterEnd, item.visualEndMin);
      } else {
        clusters.push(currentCluster);
        currentCluster = [item];
        clusterEnd = item.visualEndMin;
      }
    }
    if (currentCluster.length > 0) clusters.push(currentCluster);

    const positioned = [];
    for (const cluster of clusters) {
      const rowEnds = [];
      for (const item of cluster) {
        let row = rowEnds.findIndex(end => end <= item.startMin);
        if (row === -1) {
          row = rowEnds.length;
          rowEnds.push(item.visualEndMin);
        } else {
          rowEnds[row] = item.visualEndMin;
        }
        item._row = row;
      }
      const totalRows = rowEnds.length;
      for (const item of cluster) {
        item._totalRows = totalRows;
        positioned.push(item);
      }
    }
    return positioned;
  }

  // Recent Repeat Tasks
  function renderRecentTasks() {
    const freq = new Map();
    const dates = Object.keys(allData).sort().reverse();
    for (const dk of dates) {
      const list = allData[dk] || [];
      for (const item of list) {
        const key = item.title.trim().toLowerCase();
        if (!key) continue;
        if (!freq.has(key)) {
          freq.set(key, { title: item.title.trim(), category: item.category || 'focus', count: 0 });
        }
        freq.get(key).count += 1;
      }
    }
    const top = Array.from(freq.values()).sort((a, b) => b.count - a.count).slice(0, 5);
    if (top.length === 0) {
      recentTasksRow.classList.add('hidden');
      recentTasksRow.classList.remove('flex');
      return;
    }
    recentTasksRow.classList.remove('hidden');
    recentTasksRow.classList.add('flex');
    recentTasksList.innerHTML = top.map(t => `
      <button
        type="button"
        data-repeat-title="${escapeHtml(t.title)}"
        data-repeat-cat="${escapeHtml(t.category)}"
        class="repeat-chip text-[11px] text-[#575652] hover:text-[#141413] bg-[#F4F3EE] border border-[#D6D4CC] hover:border-[#141413] px-2 py-0.5 rounded-sm transition-colors"
      >
        ↻ ${escapeHtml(t.title)}
      </button>
    `).join('');
  }

  // Live Timer UI
  function formatElapsed(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderTimerState() {
    clearInterval(timerInterval);
    if (!activeTimer) {
      doingNowBanner.classList.add('hidden');
      timerToggleBtn.className = 'border border-[#141413] bg-[#FAF9F5] hover:bg-[#EAE8E1] text-[#141413] text-xs font-semibold px-3 py-2 rounded-sm transition-colors flex items-center gap-1.5 shrink-0 font-mono-num';
      timerToggleLabel.textContent = 'Start';
      return;
    }

    doingNowTitle.textContent = activeTimer.title;
    doingNowSince.textContent = `since ${activeTimer.start}`;
    doingNowBanner.classList.remove('hidden');
    timerToggleBtn.className = 'border border-[#141413] bg-[#141413] text-[#F4F3EE] text-xs font-semibold px-3 py-2 rounded-sm transition-colors flex items-center gap-1.5 shrink-0 font-mono-num';

    nudgeCycleBtn.textContent = nudgeMinutes > 0 ? `Nudge: ${nudgeMinutes}m` : 'Nudge: Off';
    const tick = () => {
      const elapsedMs = Date.now() - activeTimer.startedAt;
      const tMins = activeTimer.targetMins || 0;
      if (tMins > 0) {
        const remMs = tMins * 60000 - elapsedMs;
        if (remMs <= 0) {
          stopLiveTimer(true);
          return;
        }
        const remStr = formatElapsed(remMs);
        doingNowElapsed.textContent = `-${remStr}`;
        timerToggleLabel.textContent = `Stop -${remStr}`;
        breakNudgeBadge.classList.add('hidden');
      } else {
        const str = formatElapsed(elapsedMs);
        doingNowElapsed.textContent = str;
        timerToggleLabel.textContent = `Stop ${str}`;
        const elapsedMins = elapsedMs / 60000;
        breakNudgeBadge.classList.toggle('hidden', !(nudgeMinutes > 0 && elapsedMins >= nudgeMinutes));
      }
    };
    tick();
    timerInterval = setInterval(tick, 1000);
  }

  function renderPausedTasks() {
    if (!pausedTasks || pausedTasks.length === 0) {
      pausedTasksRow.classList.add('hidden');
      pausedTasksRow.classList.remove('flex');
      return;
    }
    pausedTasksRow.classList.remove('hidden');
    pausedTasksRow.classList.add('flex');
    pausedTasksList.innerHTML = pausedTasks.map(p => {
      const cat = getCategory(p.category);
      const remTag = p.remainingMs > 0 ? ` · ${Math.ceil(p.remainingMs / 60000)}m left` : '';
      return `
        <div class="inline-flex items-center border border-[#141413] bg-[#FAF9F5] rounded-sm text-[11px] overflow-hidden">
          <button type="button" data-resume-id="${escapeHtml(p.id)}" title="Resume ${escapeHtml(p.title)}" class="px-2 py-0.5 hover:bg-[#141413] hover:text-[#F4F3EE] flex items-center gap-1.5 transition-colors">
            <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: ${cat.hex};"></span>
            <span class="font-medium">${escapeHtml(p.title)}</span>
            <span class="font-mono-num text-[10px] opacity-75">▶ Resume${remTag}</span>
          </button>
          <button type="button" data-dismiss-paused="${escapeHtml(p.id)}" title="Dismiss paused task" class="px-1.5 py-0.5 border-l border-[#D6D4CC] text-[#6B6963] hover:text-[#141413] hover:bg-[#EAE8E1] transition-colors">×</button>
        </div>
      `;
    }).join('');
  }

  function commitTimerSegment(timerObj) {
    const now = new Date();
    const todayKey = toDateKey(now);
    const endMinsRaw = now.getHours() * 60 + now.getMinutes();
    const startMins = timeToMinutes(timerObj.start);
    const targetDate = timerObj.dateKey || selectedDate;
    const base = {
      title: timerObj.title,
      category: timerObj.category || categoriesList[0].id,
      notes: timerObj.notes || ''
    };
    const makeEntry = (start, end) => ({
      ...base,
      id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      start,
      end
    });

    if (targetDate < todayKey && endMinsRaw < startMins) {
      // Live timer ran across midnight: split into two day entries.
      const firstList = getEntries(targetDate);
      firstList.push(makeEntry(timerObj.start, minutesToTime(1439)));
      setEntries(firstList, targetDate);
      const nextEnd = Math.max(1, endMinsRaw);
      const nextList = getEntries(todayKey);
      nextList.push(makeEntry(minutesToTime(0), minutesToTime(nextEnd)));
      setEntries(nextList, todayKey);
      selectedDate = todayKey;
      return { dur: (1439 - startMins) + nextEnd, title: timerObj.title };
    }

    const endMins = Math.max(startMins + 1, Math.min(1439, endMinsRaw));
    const list = getEntries(targetDate);
    list.push(makeEntry(timerObj.start, minutesToTime(endMins)));
    setEntries(list, targetDate);
    selectedDate = targetDate;
    return { dur: endMins - startMins, title: timerObj.title };
  }

  function pauseLiveTimer(silent = false) {
    if (!activeTimer) return;
    const elapsedMs = Date.now() - activeTimer.startedAt;
    const tMins = activeTimer.targetMins || 0;
    const remainingMs = tMins > 0 ? Math.max(60000, tMins * 60000 - elapsedMs) : 0;

    commitTimerSegment(activeTimer);

    const existingIdx = pausedTasks.findIndex(p => p.title.toLowerCase() === activeTimer.title.toLowerCase());
    const parked = {
      id: 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      title: activeTimer.title,
      category: activeTimer.category || categoriesList[0].id,
      notes: activeTimer.notes || '',
      remainingMs,
      targetMins: tMins
    };
    if (existingIdx !== -1) pausedTasks.splice(existingIdx, 1);
    pausedTasks.unshift(parked);
    saveJSON(PAUSED_KEY, pausedTasks);

    const pausedTitle = activeTimer.title;
    activeTimer = null;
    saveJSON(TIMER_KEY, null);
    renderTimerState();
  renderClipboard();
    syncSmartDefaultTimes();
    renderAll();
    if (!silent) showToast(`Paused "${pausedTitle}" — segment logged`);
  }

  function findLatestNotesForTask(title, dateKey = selectedDate) {
    const norm = (title || '').trim().toLowerCase();
    if (!norm) return '';
    const dayList = getEntries(dateKey).slice().sort((a, b) => timeToMinutes(b.end) - timeToMinutes(a.end));
    for (const e of dayList) {
      if (e.title.trim().toLowerCase() === norm && e.notes && e.notes.trim()) {
        return e.notes.trim();
      }
    }
    const dateKeys = Object.keys(allData || {}).sort().reverse();
    for (const dk of dateKeys) {
      if (dk === dateKey) continue;
      const list = getEntries(dk).slice().sort((a, b) => timeToMinutes(b.end) - timeToMinutes(a.end));
      for (const e of list) {
        if (e.title.trim().toLowerCase() === norm && e.notes && e.notes.trim()) {
          return e.notes.trim();
        }
      }
    }
    return '';
  }

  function startLiveTimer(override = null) {
    const title = override ? override.title : taskInput.value.trim();
    if (!title) {
      showToast('Type a task name to start timer');
      taskInput.focus();
      return;
    }
    let autoPausedTitle = '';
    if (activeTimer) {
      autoPausedTitle = activeTimer.title;
      pauseLiveTimer(true);
    }
    const now = new Date();
    const startStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const rawQuickNotes = override ? (override.notes || '') : taskNotesInput.value.trim();
    const quickNotes = rawQuickNotes || findLatestNotesForTask(title);
    activeTimer = {
      title,
      category: override ? override.category : selectedCategory,
      notes: quickNotes,
      start: startStr,
      dateKey: toDateKey(now),
      startedAt: Date.now(),
      targetMins: override ? (override.remainingMs > 0 ? Math.ceil(override.remainingMs / 60000) : 0) : timerTargetMins
    };
    saveJSON(TIMER_KEY, activeTimer);
    if (!override) {
      taskInput.value = '';
      taskNotesInput.value = '';
    }
    renderTimerState();
    renderPausedTasks();
    showToast(autoPausedTitle ? `Paused "${autoPausedTitle}" · Started "${title}"` : `Started "${title}"`);
  }

  function stopLiveTimer(autoCompleted = false) {
    if (!activeTimer) return;
    const { dur, title: loggedTitle } = commitTimerSegment(activeTimer);
    activeTimer = null;
    saveJSON(TIMER_KEY, null);
    renderTimerState();
    syncSmartDefaultTimes();
    renderAll();
    showToast(autoCompleted ? `Session complete — logged "${loggedTitle}"` : `Logged "${loggedTitle}" (${formatDuration(dur)})`);
  }

  function renderSidebarSummary(entries, labelText) {
    lastSidebarEntries = entries;
    lastSidebarLabel = labelText;
    let totalMins = 0;
    const catTotals = {};
    for (const c of categoriesList) catTotals[c.id] = 0;
    const taskMap = new Map();

    for (const item of entries) {
      const dur = Math.max(0, timeToMinutes(item.end) - timeToMinutes(item.start));
      totalMins += dur;
      const catKey = CATEGORIES[item.category] ? item.category : categoriesList[0].id;
      catTotals[catKey] = (catTotals[catKey] || 0) + dur;

      const normKey = item.title.trim().toLowerCase();
      if (!taskMap.has(normKey)) {
        taskMap.set(normKey, {
          title: item.title.trim(),
          mins: 0,
          count: 0,
          category: catKey
        });
      }
      const rec = taskMap.get(normKey);
      rec.mins += dur;
      rec.count += 1;
    }

    totalTimeDisplay.textContent = formatDurationClock(totalMins);
    categoryRatioLabel.textContent = labelText;

    const targetMins = (viewMode === 'week' ? dailyGoalHours * 5 : dailyGoalHours) * 60;
    goalDisplayBtn.textContent = viewMode === 'week' ? `Goal: ${dailyGoalHours * 5}h` : `Goal: ${dailyGoalHours}h`;
    const goalPct = targetMins > 0 ? Math.min(100, Math.round((totalMins / targetMins) * 100)) : 0;
    goalProgressBar.style.width = `${goalPct}%`;
    if (totalMins >= targetMins && targetMins > 0) {
      goalProgressText.textContent = `${goalPct}% · Goal met ✓`;
    } else {
      const rem = Math.max(0, targetMins - totalMins);
      goalProgressText.textContent = `${goalPct}% · ${formatDuration(rem)} left`;
    }

    if (totalMins === 0) {
      categoryBar.innerHTML = `<div class="w-full h-full bg-[#EAE8E1]"></div>`;
    } else {
      categoryBar.innerHTML = categoriesList.map(c => {
        const cat = getCategory(c.id);
        const pct = ((catTotals[c.id] || 0) / totalMins) * 100;
        if (pct <= 0) return '';
        return `<div class="h-full transition-all" style="width: ${pct}%; background-color: ${cat.hex};"></div>`;
      }).join('');
    }

    categoryLegend.innerHTML = categoriesList.map(c => {
      const cat = getCategory(c.id);
      return `
        <div class="flex items-center justify-between border border-[#D6D4CC] bg-[#F4F3EE] rounded-sm px-2.5 py-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${cat.hex};"></span>
            <span class="text-[#575652] font-medium truncate">${escapeHtml(cat.label)}</span>
          </div>
          <span class="font-semibold font-mono-num text-[#141413] shrink-0">${formatDuration(catTotals[c.id] || 0)}</span>
        </div>
      `;
    }).join('');

    // Build tag filter pills from current entries
    const allTagsMap = new Map();
    for (const item of entries) {
      const dur = Math.max(0, timeToMinutes(item.end) - timeToMinutes(item.start));
      for (const tg of extractTags(item.title)) {
        if (!allTagsMap.has(tg)) allTagsMap.set(tg, { title: tg, mins: 0, count: 0, category: item.category || 'focus' });
        const r = allTagsMap.get(tg);
        r.mins += dur;
        r.count += 1;
      }
    }
    const availableTags = Array.from(allTagsMap.keys()).sort();
    if (groupFilterTag !== 'all' && !allTagsMap.has(groupFilterTag)) {
      groupFilterTag = 'all';
    }

    if (availableTags.length > 0 && groupMode === 'tasks') {
      tagFilterRow.classList.remove('hidden');
      tagFilterRow.innerHTML = ['all', ...availableTags].map(tg => {
        const active = groupFilterTag === tg;
        const cls = active
          ? 'border-[#141413] bg-[#141413] text-[#F4F3EE]'
          : 'border-[#D6D4CC] text-[#575652] hover:border-[#141413]';
        return `<button type="button" data-tag-filter="${escapeHtml(tg)}" class="tag-filter-btn px-1.5 py-0.5 text-[10px] font-mono-num rounded-sm border ${cls} transition-colors">${tg === 'all' ? '#all' : escapeHtml(tg)}</button>`;
      }).join('');
    } else {
      tagFilterRow.classList.add('hidden');
    }

    let groupedTasks = groupMode === 'tags' ? Array.from(allTagsMap.values()) : Array.from(taskMap.values());

    if (groupMode === 'tasks') {
      if (groupFilterCategory !== 'all') {
        groupedTasks = groupedTasks.filter(t => t.category === groupFilterCategory);
      }
      if (groupFilterTag !== 'all') {
        groupedTasks = groupedTasks.filter(t => extractTags(t.title).includes(groupFilterTag));
      }
    }
    if (groupFilterQuery) {
      const q = groupFilterQuery.toLowerCase();
      groupedTasks = groupedTasks.filter(t => t.title.toLowerCase().includes(q));
    }

    if (groupSortBy === 'name') {
      groupedTasks.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      groupedTasks.sort((a, b) => b.mins - a.mins);
    }

    const isFiltered = (groupMode === 'tasks' && (groupFilterCategory !== 'all' || groupFilterTag !== 'all')) || groupFilterQuery.length > 0;
    if (isFiltered && groupedTasks.length > 0) {
      const filteredMins = groupedTasks.reduce((acc, t) => acc + t.mins, 0);
      filteredTaskTotal.textContent = formatDuration(filteredMins);
      filteredTaskTotal.classList.remove('hidden');
    } else {
      filteredTaskTotal.classList.add('hidden');
    }

    if (groupedTasks.length === 0) {
      taskSummaryList.innerHTML = `
        <div class="h-full flex items-center justify-center text-center py-8">
          <p class="text-xs text-[#8A8882]">${isFiltered ? 'No matching tasks for this filter.' : 'Per-task totals will appear here.'}</p>
        </div>
      `;
    } else {
      taskSummaryList.innerHTML = groupedTasks.map(task => {
        const cat = getCategory(task.category);
        const pct = totalMins > 0 ? Math.round((task.mins / totalMins) * 100) : 0;
        return `
          <div class="p-2.5 rounded-sm border border-[#D6D4CC] bg-[#F4F3EE]">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${cat.hex};"></span>
                <span class="text-xs font-medium text-[#141413] truncate">${escapeHtml(task.title)}</span>
                ${task.count > 1 ? `<span class="text-[10px] font-mono-num text-[#575652] border border-[#D6D4CC] px-1 rounded-sm">×${task.count}</span>` : ''}
              </div>
              <span class="text-xs font-semibold font-mono-num text-[#141413] shrink-0">${formatDuration(task.mins)}</span>
            </div>
            <div class="mt-1.5 h-1 w-full bg-[#E2DFD6] overflow-hidden">
              <div class="h-full transition-all duration-300 ease-out" style="width: ${pct}%; background-color: ${cat.hex};"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  function renderTodayList(entries) {
    if (entries.length === 0) {
      todayListItems.innerHTML = `
        <div class="py-12 text-center border border-dashed border-[#8A8882] bg-[#F4F3EE] rounded-sm">
          <p class="text-xs font-semibold uppercase tracking-wider text-[#141413]">No entries yet</p>
          <p class="text-xs text-[#575652] mt-1">Add a task above or start a live timer.</p>
        </div>
      `;
      return;
    }

    todayListItems.innerHTML = entries.map(item => {
      const cat = getCategory(item.category);
      const dur = timeToMinutes(item.end) - timeToMinutes(item.start);
      const effectiveNotes = (item.notes && item.notes.trim()) ? item.notes.trim() : findLatestNotesForTask(item.title, selectedDate);
      return `
        <button
          type="button"
          data-entry-id="${escapeHtml(item.id)}"
          class="list-entry-row w-full text-left p-3 rounded-sm border border-[#D6D4CC] hover:border-[#141413] bg-[#F4F3EE] flex items-center justify-between gap-3 transition-colors"
        >
          <div class="w-full">
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <span class="text-xs font-mono-num text-[#575652] shrink-0">${item.start} – ${item.end}</span>
                <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${cat.hex};"></span>
                <span class="text-xs font-semibold text-[#141413] truncate">${escapeHtml(item.title)}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="text-[10px] text-[#6B6963] hidden sm:inline">${escapeHtml(cat.label)}</span>
                <span class="text-[11px] font-mono-num font-semibold px-1.5 py-0.5 rounded-sm" style="background-color: ${cat.hex}; color: var(--bg-surface);">${formatDuration(dur)}</span>
              </div>
            </div>
            ${effectiveNotes ? `<div class="note-highlight-box mt-2 px-2.5 py-1.5 rounded-sm text-[11px] flex items-start gap-2"><span class="note-highlight-badge px-1 py-0.5 rounded-sm text-[9px] font-mono-num font-semibold uppercase tracking-wider shrink-0 mt-0.5">Note</span><div class="min-w-0 flex-1 space-y-0.5">${formatNotesHtml(effectiveNotes)}</div></div>` : ''}
          </div>
        </button>
      `;
    }).join('');
  }

  function renderWeekView() {
    const weekKeys = getWeekDates(selectedDate);
    let weekEntries = [];
    let maxDayMins = 60;

    const dayStats = weekKeys.map(dk => {
      const list = getEntries(dk);
      weekEntries = weekEntries.concat(list);
      const mins = list.reduce((acc, e) => acc + Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start)), 0);
      if (mins > maxDayMins) maxDayMins = mins;
      return { dateKey: dk, entries: list, mins, office: getOfficeHours(dk) };
    });

    entryCountBadge.textContent = `${weekEntries.length} ${weekEntries.length === 1 ? 'entry' : 'entries'}`;
    renderSidebarSummary(weekEntries, 'This Week');

    const todayKey = toDateKey(new Date());
    weekDaysList.innerHTML = dayStats.map(d => {
      const dt = parseDateKey(d.dateKey);
      const label = dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      const pct = Math.round((d.mins / maxDayMins) * 100);
      const isToday = d.dateKey === todayKey;
      const officeTxt = (d.office.entry && d.office.exit)
        ? `Office ${d.office.entry}–${d.office.exit}`
        : (d.office.entry ? `In ${d.office.entry}` : '');

      return `
        <button
          type="button"
          data-jump-date="${d.dateKey}"
          class="week-day-btn w-full text-left p-3 rounded-sm border ${isToday ? 'border-[#141413] bg-[#EAE8E1]' : 'border-[#D6D4CC] bg-[#F4F3EE]'} hover:border-[#141413] transition-colors"
        >
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <div class="flex items-center gap-2">
              <span class="text-xs font-semibold text-[#141413]">${label}</span>
              ${isToday ? '<span class="text-[10px] font-mono-num uppercase bg-[#141413] text-[#F4F3EE] px-1.5 py-0.5 rounded-sm">Today</span>' : ''}
              ${officeTxt ? `<span class="text-[11px] font-mono-num text-[#6B6963]">${officeTxt}</span>` : ''}
            </div>
            <div class="flex items-center gap-2">
              <span class="text-[11px] text-[#6B6963]">${d.entries.length} tasks</span>
              <span class="text-xs font-semibold font-mono-num text-[#141413]">${formatDurationClock(d.mins)}</span>
            </div>
          </div>
          <div class="h-1.5 w-full bg-[#E2DFD6] overflow-hidden">
            <div class="bg-[#141413] h-full" style="width: ${pct}%"></div>
          </div>
        </button>
      `;
    }).join('');
  }

  function renderTodos() {
    const pendingCount = todos.filter(t => !t.done).length;
    todoCountBadge.textContent = String(pendingCount);

    if (todos.length === 0) {
      todoListContainer.innerHTML = `
        <div class="h-full flex items-center justify-center text-center py-8">
          <p class="text-xs text-[#8A8882]">Add tasks here and push them to your timeline whenever ready.</p>
        </div>
      `;
      return;
    }

    const sorted = todos.slice().sort((a, b) => Number(a.done) - Number(b.done));
    todoListContainer.innerHTML = sorted.map(t => {
      const cat = getCategory(t.category);
      const hasNotes = Boolean(t.notes && t.notes.trim());
      const imgCount = Array.isArray(t.images) ? t.images.length : 0;
      const notePreview = hasNotes ? t.notes.trim().split(/\r?\n/)[0].slice(0, 72) : '';
      const hasDetails = hasNotes || imgCount > 0;
      return `
        <div data-todo-row="${escapeHtml(t.id)}" class="p-2 rounded-sm border border-[#D6D4CC] bg-[#F4F3EE] ${t.done ? 'opacity-60' : ''}">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0 flex-1">
              <button type="button" data-todo-toggle="${escapeHtml(t.id)}" title="Mark done" class="w-4 h-4 rounded-sm border border-[#141413] flex items-center justify-center shrink-0 ${t.done ? 'bg-[#141413] text-[#F4F3EE]' : 'bg-[#FAF9F5]'}">
                ${t.done ? '<span class="text-[10px] leading-none">✓</span>' : ''}
              </button>
              <button type="button" data-todo-cat="${escapeHtml(t.id)}" title="Cycle category (${escapeHtml(cat.label)})" class="p-0.5 rounded-full hover:ring-1 hover:ring-[#141413] shrink-0">
                <span class="block w-2 h-2 rounded-full" style="background-color: ${cat.hex};"></span>
              </button>
              <button type="button" data-todo-edit="${escapeHtml(t.id)}" title="Click to rename task" class="text-left text-xs text-[#141413] truncate flex-1 min-w-0 hover:underline decoration-dotted underline-offset-2 ${t.done ? 'line-through' : 'font-medium'}">${escapeHtml(t.title)}</button>
              <input type="text" data-todo-edit-input="${escapeHtml(t.id)}" value="${escapeHtml(t.title)}" class="hidden flex-1 min-w-0 bg-[#FAF9F5] border border-[#141413] rounded-sm px-1.5 py-0.5 text-xs text-[#141413] focus:outline-none" />
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-todo-notes="${escapeHtml(t.id)}" title="${hasDetails ? 'View/edit details & notes' : 'Add details & notes'}" class="text-[10px] font-mono-num px-1.5 py-0.5 rounded-sm border transition-colors ${hasDetails ? 'border-[#141413] bg-[#EAE8E1] text-[#141413] font-semibold' : 'border-[#D6D4CC] hover:border-[#141413] text-[#575652] hover:text-[#141413]'}">
                ${hasDetails ? 'Notes •' : 'Notes'}
              </button>
              <button type="button" data-todo-schedule="${escapeHtml(t.id)}" title="Send to timeline quick-add" class="text-[10px] font-mono-num font-medium border border-[#141413] bg-[#FAF9F5] hover:bg-[#141413] hover:text-[#F4F3EE] px-1.5 py-0.5 rounded-sm transition-colors">
                → Timeline
              </button>
              <button type="button" data-todo-start="${escapeHtml(t.id)}" title="Start timer now" class="text-[10px] font-mono-num border border-[#D6D4CC] hover:border-[#141413] px-1.5 py-0.5 rounded-sm transition-colors">
                ▶
              </button>
              <button type="button" data-todo-edit="${escapeHtml(t.id)}" title="Rename task" class="text-[10px] text-[#6B6963] hover:text-[#141413] px-1">
                ✎
              </button>
              <button type="button" data-todo-del="${escapeHtml(t.id)}" title="Remove to-do" class="text-xs text-[#6B6963] hover:text-[#141413] px-1">
                ×
              </button>
            </div>
          </div>
          ${hasDetails ? `<button type="button" data-todo-notes="${escapeHtml(t.id)}" class="mt-1 pl-8 w-full text-left flex items-center gap-1.5 text-[10px] font-mono-num text-[#6B6963] hover:text-[#141413] truncate">
            ${notePreview ? `<span class="truncate">${escapeHtml(notePreview)}</span>` : ''}
            ${imgCount > 0 ? `<span class="shrink-0 px-1 border border-[#D6D4CC] rounded-sm">🖼 ${imgCount}</span>` : ''}
          </button>` : ''}
        </div>
      `;
    }).join('');
  }

  function renderMonthView() {
    const anchor = parseDateKey(selectedDate);
    const year = anchor.getFullYear();
    const month = anchor.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = (firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1);
    const daysInMonth = lastDay.getDate();

    let monthEntries = [];
    const dayCells = [];
    for (let i = 0; i < startOffset; i++) {
      dayCells.push('<div class="h-16 rounded-sm border border-transparent"></div>');
    }

    const todayKey = toDateKey(new Date());
    for (let day = 1; day <= daysInMonth; day++) {
      const dk = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const list = getEntries(dk);
      monthEntries = monthEntries.concat(list);
      const mins = list.reduce((acc, e) => acc + Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start)), 0);
      const hrs = mins / 60;
      let bgCls = 'bg-[#F4F3EE] border-[#D6D4CC]';
      if (hrs >= 6) bgCls = 'bg-[#141413] text-[#F4F3EE] border-[#141413]';
      else if (hrs >= 3) bgCls = 'bg-[#EAE8E1] border-[#141413]';
      else if (hrs > 0) bgCls = 'bg-[#FAF9F5] border-[#575652]';

      const isToday = dk === todayKey;
      dayCells.push(`
        <button type="button" data-jump-date="${dk}" class="month-day-btn h-16 p-1.5 rounded-sm border ${bgCls} hover:border-[#141413] flex flex-col justify-between text-left transition-colors">
          <div class="flex items-center justify-between w-full">
            <span class="text-[11px] font-mono-num font-semibold">${day}</span>
            ${isToday ? '<span class="w-1.5 h-1.5 rounded-full bg-[var(--cat-focus)]"></span>' : ''}
          </div>
          <span class="text-[10px] font-mono-num opacity-80">${mins > 0 ? formatDuration(mins) : '—'}</span>
        </button>
      `);
    }

    monthHeatmapGrid.innerHTML = dayCells.join('');
    entryCountBadge.textContent = `${monthEntries.length} ${monthEntries.length === 1 ? 'entry' : 'entries'}`;
    renderSidebarSummary(monthEntries, formatMonthDisplay(selectedDate));
  }

  function renderAll() {
    renderRecentTasks();
    renderTodos();
    renderPausedTasks();
    if (typeof updateWindowStatuses === 'function') updateWindowStatuses();

    if (viewMode === 'month') {
      currentDateLabel.textContent = formatMonthDisplay(selectedDate);
      mainPanelTitle.textContent = 'Month Heatmap';
      daySubViewToggle.classList.add('hidden');
      scrollToNowBtn.classList.add('hidden');
      zoomToggleBtn.classList.add('hidden');
      const fg = document.getElementById('fillGapBtn');
      if (fg) fg.classList.add('hidden');
      timelineScroll.classList.add('hidden');
      todayListContainer.classList.add('hidden');
      weekViewContainer.classList.add('hidden');
      monthViewContainer.classList.remove('hidden');
      officeHoursSection.classList.add('hidden');
      totalLoggedHeading.textContent = 'Month Total';
      taskBreakdownHeading.textContent = 'Month by Task';
      renderMonthView();
      if (typeof updateWindowStatuses === 'function') updateWindowStatuses();
      return;
    }

    if (viewMode === 'week') {
      currentDateLabel.textContent = formatWeekDisplay(selectedDate);
      mainPanelTitle.textContent = 'Week Overview';
      daySubViewToggle.classList.add('hidden');
      scrollToNowBtn.classList.add('hidden');
      zoomToggleBtn.classList.add('hidden');
      const fg = document.getElementById('fillGapBtn');
      if (fg) fg.classList.add('hidden');
      timelineScroll.classList.add('hidden');
      todayListContainer.classList.add('hidden');
      monthViewContainer.classList.add('hidden');
      weekViewContainer.classList.remove('hidden');
      officeHoursSection.classList.add('hidden');
      totalLoggedHeading.textContent = 'Week Total';
      taskBreakdownHeading.textContent = 'Week by Task';
      renderWeekView();
      if (typeof updateWindowStatuses === 'function') updateWindowStatuses();
      return;
    }

    // Day Mode
    currentDateLabel.textContent = formatDateDisplay(selectedDate);
    daySubViewToggle.classList.remove('hidden');
    zoomToggleBtn.classList.remove('hidden');
    const fg = document.getElementById('fillGapBtn');
    if (fg) fg.classList.remove('hidden');
    weekViewContainer.classList.add('hidden');
    monthViewContainer.classList.add('hidden');
    officeHoursSection.classList.remove('hidden');
    totalLoggedHeading.textContent = 'Total Logged';
    taskBreakdownHeading.textContent = 'Time by Task';

    const entries = getEntries();
    entryCountBadge.textContent = `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`;

    if (daySubView === 'list') {
      mainPanelTitle.textContent = "Today's List";
      scrollToNowBtn.classList.add('hidden');
      timelineScroll.classList.add('hidden');
      todayListContainer.classList.remove('hidden');
      renderTodayList(entries);
    } else {
      const isLanes = daySubView === 'lanes';
      mainPanelTitle.textContent = isLanes ? 'Category Lanes' : 'Timeline';
      rulerGutter.textContent = isLanes ? 'Category' : 'Day Track';
      scrollToNowBtn.classList.remove('hidden');
      todayListContainer.classList.add('hidden');
      timelineScroll.classList.remove('hidden');
      updateNowIndicator();
      renderOfficeHours();

      if (entries.length === 0) {
        lanesLabelsCol.innerHTML = `<div class="h-44 flex flex-col justify-center px-2.5 text-[11px] font-semibold text-[#6B6963]">All Tasks</div>`;
        lanesGridLayer.innerHTML = '';
        timelineCanvas.style.height = '100%';
        blocksLayer.innerHTML = `
          <div class="absolute top-12 left-[1280px] flex flex-col items-center justify-center text-center px-4 pointer-events-none">
            <div class="bg-[#F4F3EE] border border-dashed border-[#8A8882] rounded-sm px-6 py-4 max-w-sm">
              <p class="text-xs font-semibold uppercase tracking-wider text-[#141413]">No entries yet</p>
              <p class="text-xs text-[#575652] mt-1">Type a task above or click any hour slot to log it.</p>
            </div>
          </div>
        `;
      } else {
        let positioned = [];
        let labelsHtml = '';
        let dividersHtml = '';
        let totalCanvasBodyH = 0;

        if (isLanes) {
          const usedCatIds = [];
          const catTotals = new Map();
          for (const e of entries) {
            const cid = getCategory(e.category).id;
            catTotals.set(cid, (catTotals.get(cid) || 0) + (timeToMinutes(e.end) - timeToMinutes(e.start)));
          }
          for (const c of categoriesList) {
            if (catTotals.has(c.id)) usedCatIds.push(c.id);
          }
          if (usedCatIds.length === 0) usedCatIds.push(categoriesList[0].id);

          let yOffset = 0;
          const BASE_ROW_H = 88;
          usedCatIds.forEach((cid) => {
            const c = getCategory(cid);
            const laneEntries = entries.filter(e => getCategory(e.category).id === cid);
            const lanePositioned = layoutEntries(laneEntries);
            const maxSubRows = lanePositioned.reduce((m, it) => Math.max(m, it._totalRows || 1), 1);
            const laneH = Math.max(BASE_ROW_H, maxSubRows * 82);
            const subRowH = laneH / maxSubRows;

            labelsHtml += `
              <div class="flex flex-col justify-center px-2.5 border-b border-[#D6D4CC] bg-[#FAF9F5]" style="height: ${laneH}px;">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${c.hex};"></span>
                  <span class="text-xs font-semibold text-[#141413] truncate">${escapeHtml(c.label)}</span>
                </div>
                <span class="text-[10px] font-mono-num text-[#6B6963] mt-0.5 pl-3.5">${formatDuration(catTotals.get(cid) || 0)}</span>
              </div>
            `;
            dividersHtml += `<div class="border-b border-[#E2DFD6]" style="height: ${laneH}px;"></div>`;

            for (const item of lanePositioned) {
              item._topPx = yOffset + item._row * subRowH + 5;
              item._heightPx = Math.max(54, subRowH - 10);
              positioned.push(item);
            }
            yOffset += laneH;
          });
          totalCanvasBodyH = Math.max(260, yOffset);
        } else {
          const allPositioned = layoutEntries(entries);
          const maxRows = allPositioned.reduce((m, it) => Math.max(m, it._totalRows || 1), 1);
          const rowH = Math.max(108, Math.floor(276 / maxRows));
          totalCanvasBodyH = Math.max(276, maxRows * rowH);
          labelsHtml = `
            <div class="flex flex-col justify-center px-2.5 border-b border-[#D6D4CC] bg-[#FAF9F5]" style="height: ${totalCanvasBodyH}px;">
              <span class="text-xs font-semibold text-[#141413]">All Tasks</span>
              <span class="text-[10px] font-mono-num text-[#6B6963] mt-0.5">${entries.length} ${entries.length === 1 ? 'block' : 'blocks'}</span>
            </div>
          `;
          dividersHtml = `<div class="border-b border-[#E2DFD6]" style="height: ${totalCanvasBodyH}px;"></div>`;
          for (const item of allPositioned) {
            item._topPx = item._row * rowH + 6;
            item._heightPx = Math.max(88, rowH - 12);
            positioned.push(item);
          }
        }

        timelineCanvas.style.height = `${totalCanvasBodyH + 54}px`;
        lanesLabelsCol.innerHTML = labelsHtml;
        lanesGridLayer.innerHTML = dividersHtml;

        blocksLayer.innerHTML = positioned.map(item => {
          const cat = getCategory(item.category);
          const dur = item.endMin - item.startMin;
          const left = (item.startMin / 60) * HOUR_WIDTH;
          const width = Math.max(18, (dur / 60) * HOUR_WIDTH - 2);
          const isNarrow = width < 104;
          const isTiny = width < 56;
          const effectiveNotes = (item.notes && item.notes.trim()) ? item.notes.trim() : findLatestNotesForTask(item.title, selectedDate);

          return `
            <button
              type="button"
              data-entry-id="${escapeHtml(item.id)}"
              title="${escapeHtml(item.title + ' (' + item.start + ' – ' + item.end + ')' + (effectiveNotes ? '\nNote: ' + effectiveNotes : ''))}"
              style="top: ${item._topPx}px; height: ${item._heightPx}px; left: ${left}px; width: ${width}px; background-color: ${cat.bgMix}; border-color: var(--border-soft);"
              class="entry-block absolute rounded-sm border ${cat.dashed ? 'border-dashed' : ''} hover:border-[#141413] text-[#141413] text-left overflow-hidden transition-colors group focus:outline-none cursor-pointer"
            >
              <div class="absolute left-0 top-0 bottom-0 w-[3px]" style="background-color: ${cat.hex};"></div>
              <span class="quick-block-action opacity-0 group-hover:opacity-100 transition-opacity absolute top-1 right-1 z-10 inline-flex items-center gap-0.5">
                <span role="button" tabindex="-1" data-quick-start-id="${escapeHtml(item.id)}" title="Start timer for this task" class="px-1 py-0.5 text-[10px] rounded-sm bg-[#FAF9F5] text-[#141413] border border-[#141413] hover:bg-[#141413] hover:text-[#F4F3EE]">▶</span>
                <span role="button" tabindex="-1" data-quick-del-id="${escapeHtml(item.id)}" title="Delete entry" class="px-1 py-0.5 text-[10px] rounded-sm bg-[#FAF9F5] text-[#141413] border border-[#141413] hover:bg-[#141413] hover:text-[#F4F3EE]">×</span>
              </span>
              <div class="pl-2.5 pr-2 py-1.5 flex flex-col justify-between gap-1 h-full">
                <div class="text-xs font-semibold leading-snug ${isNarrow ? 'line-clamp-2' : 'line-clamp-2'} break-words">${escapeHtml(item.title)}</div>
                ${effectiveNotes ? `<div class="note-highlight-inline px-1.5 py-0.5 rounded-sm text-[10px] font-medium overflow-hidden ${isNarrow ? 'truncate' : 'space-y-0.5 max-h-12'}">${isNarrow ? 'Note' : formatCardNotesHtml(effectiveNotes)}</div>` : ''}
                <div class="flex items-center justify-between gap-1 min-w-0 mt-auto">
                  <span class="text-[10px] opacity-70 font-mono-num truncate">${isTiny ? '' : (isNarrow ? item.start : `${item.start} – ${item.end}`)}</span>
                  <span class="text-[10px] font-mono-num font-semibold px-1 py-0.2 rounded-sm shrink-0" style="background-color: ${cat.hex}; color: var(--bg-surface);">${formatDuration(dur)}</span>
                </div>
              </div>
              <div class="resize-handle absolute top-0 bottom-0 right-0 w-2 cursor-ew-resize"></div>
            </button>
          `;
        }).join('');
      }
    }

    renderOfficeHours();
    updateNowIndicator();
    renderSidebarSummary(entries, selectedDate === toDateKey(new Date()) ? 'Today' : formatDateDisplay(selectedDate));
    if (typeof updateWindowStatuses === 'function') updateWindowStatuses();
  }

  // Drag-to-move, drag-bottom-to-resize, drag-to-create, quick actions, and click-to-edit / click-gap
  blocksLayer.addEventListener('pointerdown', e => {
    const quickStart = e.target.closest('[data-quick-start-id]');
    if (quickStart) {
      e.stopPropagation();
      e.preventDefault();
      const item = getEntries().find(x => x.id === quickStart.dataset.quickStartId);
      if (item) startLiveTimer({ title: item.title, category: item.category, notes: item.notes || findLatestNotesForTask(item.title), remainingMs: 0 });
      return;
    }
    const quickDel = e.target.closest('[data-quick-del-id]');
    if (quickDel) {
      e.stopPropagation();
      e.preventDefault();
      saveUndoSnapshot();
      setEntries(getEntries().filter(x => x.id !== quickDel.dataset.quickDelId));
      syncSmartDefaultTimes();
      renderAll();
      showToast('Entry deleted', true);
      return;
    }

    const block = e.target.closest('.entry-block');
    if (block) {
      const id = block.dataset.entryId;
      const item = getEntries().find(x => x.id === id);
      if (!item) return;

      const isResize = Boolean(e.target.closest('.resize-handle'));
      e.preventDefault();
      dragState = {
        id,
        block,
        mode: isResize ? 'resize' : 'move',
        startX: e.clientX,
        moved: false,
        origStart: timeToMinutes(item.start),
        origEnd: timeToMinutes(item.end),
        newStart: timeToMinutes(item.start),
        newEnd: timeToMinutes(item.end)
      };
      return;
    }

    // Empty timeline area: start horizontal drag-to-create
    e.preventDefault();
    const rect = blocksLayer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const anchorMin = Math.max(0, Math.min(23 * 60 + 45, Math.round(((x / HOUR_WIDTH) * 60) / 15) * 15));
    createDrag = { startX: e.clientX, anchorMin, curMin: anchorMin, moved: false };
  });

  document.addEventListener('pointermove', e => {
    if (dragState) {
      const dx = e.clientX - dragState.startX;
      if (Math.abs(dx) > 4) dragState.moved = true;
      if (!dragState.moved) return;

      const deltaMins = Math.round(((dx / HOUR_WIDTH) * 60) / 5) * 5;
      if (dragState.mode === 'move') {
        const dur = dragState.origEnd - dragState.origStart;
        const clampedStart = Math.max(0, Math.min(24 * 60 - dur, dragState.origStart + deltaMins));
        dragState.newStart = clampedStart;
        dragState.newEnd = clampedStart + dur;
        dragState.block.style.left = `${(clampedStart / 60) * HOUR_WIDTH}px`;
      } else {
        const clampedEnd = Math.max(dragState.origStart + 5, Math.min(24 * 60 - 1, dragState.origEnd + deltaMins));
        dragState.newEnd = clampedEnd;
        const dur = clampedEnd - dragState.origStart;
        dragState.block.style.width = `${Math.max(18, (dur / 60) * HOUR_WIDTH - 2)}px`;
      }
      const tipLeft = LANE_GUTTER + (dragState.newStart / 60) * HOUR_WIDTH + 40;
      dragTooltip.style.left = `${tipLeft}px`;
      dragTooltip.textContent = `${minutesToTime(dragState.newStart)} – ${minutesToTime(dragState.newEnd)} · ${formatDuration(dragState.newEnd - dragState.newStart)}`;
      dragTooltip.classList.remove('hidden');
      return;
    }

    if (createDrag) {
      const dx = e.clientX - createDrag.startX;
      if (Math.abs(dx) > 6) createDrag.moved = true;
      if (!createDrag.moved) return;

      const rect = blocksLayer.getBoundingClientRect();
      const x = e.clientX - rect.left;
      createDrag.curMin = Math.max(0, Math.min(23 * 60 + 55, Math.round(((x / HOUR_WIDTH) * 60) / 15) * 15));
      const sMin = Math.min(createDrag.anchorMin, createDrag.curMin);
      const eMin = Math.max(createDrag.anchorMin, createDrag.curMin);
      if (eMin > sMin) {
        dragCreateGhost.style.left = `${LANE_GUTTER + (sMin / 60) * HOUR_WIDTH}px`;
        dragCreateGhost.style.width = `${Math.max(24, ((eMin - sMin) / 60) * HOUR_WIDTH)}px`;
        dragCreateLabel.textContent = `${minutesToTime(sMin)} – ${minutesToTime(eMin)} · ${formatDuration(eMin - sMin)}`;
        dragCreateGhost.classList.remove('hidden');
      }
    }
  });

  document.addEventListener('pointerup', () => {
    if (dragState) {
      const st = dragState;
      dragState = null;
      dragTooltip.classList.add('hidden');
      if (!st.moved) {
        openEditModal(st.id);
        return;
      }
      saveUndoSnapshot();
      const entries = getEntries().map(item =>
        item.id === st.id
          ? { ...item, start: minutesToTime(st.newStart), end: minutesToTime(st.newEnd) }
          : item
      );
      setEntries(entries);
      syncSmartDefaultTimes();
      renderAll();
      showToast(st.mode === 'move'
        ? `Moved to ${minutesToTime(st.newStart)} – ${minutesToTime(st.newEnd)}`
        : `Resized to ${formatDuration(st.newEnd - st.newStart)}`, true);
      return;
    }

    if (createDrag) {
      const cd = createDrag;
      createDrag = null;
      dragCreateGhost.classList.add('hidden');
      if (cd.moved) {
        suppressNextBlockClick = true;
        setTimeout(() => { suppressNextBlockClick = false; }, 0);
        const sMin = Math.min(cd.anchorMin, cd.curMin);
        const eMin = Math.max(cd.anchorMin, cd.curMin);
        if (eMin - sMin >= 15) {
          startTimeInput.value = minutesToTime(sMin);
          endTimeInput.value = minutesToTime(eMin);
          updateDurationPreview();
          taskInput.focus();
          showToast(`Selected ${startTimeInput.value} – ${endTimeInput.value} — type task & Add`);
        }
      }
    }
  });

  // Click empty gap on timeline to pre-fill start/end
  blocksLayer.addEventListener('click', e => {
    if (suppressNextBlockClick || e.target.closest('.entry-block') || e.target.closest('.quick-block-action')) return;
    const rect = blocksLayer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const clickedMins = Math.max(0, Math.min(23 * 60 + 45, Math.round(((x / HOUR_WIDTH) * 60) / 15) * 15));

    const entries = getEntries();
    const { entry, exit } = getOfficeHours();
    let prevBound = entry ? timeToMinutes(entry) : 0;
    let nextBound = exit ? timeToMinutes(exit) : 24 * 60;

    for (const item of entries) {
      const s = timeToMinutes(item.start);
      const en = timeToMinutes(item.end);
      if (en <= clickedMins && en > prevBound) prevBound = en;
      if (s >= clickedMins && s < nextBound) nextBound = s;
    }

    const gapStart = Math.max(prevBound, clickedMins);
    let gapEnd = nextBound;
    if (gapEnd - gapStart > 60 || gapEnd === 24 * 60) {
      gapEnd = Math.min(23 * 60 + 55, gapStart + 30);
    }
    if (gapEnd <= gapStart) {
      gapEnd = Math.min(23 * 60 + 55, gapStart + 30);
    }

    startTimeInput.value = minutesToTime(gapStart);
    endTimeInput.value = minutesToTime(gapEnd);
    updateDurationPreview();
    taskInput.focus();
    showToast(`Pre-filled ${startTimeInput.value} – ${endTimeInput.value}`);
  });

  todayListItems.addEventListener('click', e => {
    const row = e.target.closest('.list-entry-row');
    if (row) openEditModal(row.dataset.entryId);
  });

  weekDaysList.addEventListener('click', e => {
    const btn = e.target.closest('.week-day-btn');
    if (!btn) return;
    selectedDate = btn.dataset.jumpDate;
    setViewMode('day');
  });

  function openEditModal(id) {
    const entries = getEntries();
    const item = entries.find(x => x.id === id);
    if (!item) return;

    editIdInput.value = item.id;
    editTitleInput.value = item.title;
    editStartInput.value = item.start;
    editEndInput.value = item.end;
    const effectiveNotes = (item.notes && item.notes.trim()) ? item.notes.trim() : findLatestNotesForTask(item.title);
    editNotesInput.value = effectiveNotes;
    const dur = timeToMinutes(item.end) - timeToMinutes(item.start);
    editDurationBadge.textContent = formatDuration(dur);
    renderEditLinksPreview(effectiveNotes);
    pendingEditImages = Array.isArray(item.images) ? [...item.images] : [];
    renderEditImagesPreview();
    setEditCategory(item.category || 'focus');
    editModal.classList.remove('hidden');
  }

  // View Mode & Sub-View Toggles
  function setViewMode(mode) {
    viewMode = mode;
    const activeCls = 'px-2.5 py-1 text-xs font-medium bg-[#141413] text-[#F4F3EE] transition-colors';
    const idleCls = 'px-2.5 py-1 text-xs font-medium text-[#575652] hover:text-[#141413] transition-colors';
    modeDayBtn.className = mode === 'day' ? activeCls : idleCls;
    modeWeekBtn.className = mode === 'week' ? activeCls : idleCls;
    modeMonthBtn.className = mode === 'month' ? activeCls : idleCls;
    renderAll();
  }

  function setDaySubView(sub) {
    daySubView = sub;
    const activeSubCls = 'px-2 py-0.5 text-[11px] font-medium bg-[#141413] text-[#F4F3EE] transition-colors';
    const idleSubCls = 'px-2 py-0.5 text-[11px] font-medium text-[#575652] hover:text-[#141413] transition-colors';
    subViewTimelineBtn.className = sub === 'timeline' ? activeSubCls : idleSubCls;
    subViewLanesBtn.className = sub === 'lanes' ? activeSubCls : idleSubCls;
    subViewListBtn.className = sub === 'list' ? activeSubCls : idleSubCls;
    renderAll();
  }

  modeDayBtn.addEventListener('click', () => setViewMode('day'));
  modeWeekBtn.addEventListener('click', () => setViewMode('week'));
  modeMonthBtn.addEventListener('click', () => setViewMode('month'));

  monthHeatmapGrid.addEventListener('click', e => {
    const btn = e.target.closest('.month-day-btn');
    if (!btn) return;
    selectedDate = btn.dataset.jumpDate;
    setViewMode('day');
  });
  subViewTimelineBtn.addEventListener('click', () => setDaySubView('timeline'));
  subViewLanesBtn.addEventListener('click', () => setDaySubView('lanes'));
  subViewListBtn.addEventListener('click', () => setDaySubView('list'));

  // Quick Notes Toggle & Edit Modal Links Preview
  toggleQuickNotesBtn.addEventListener('click', () => {
    const isHidden = quickNotesRow.classList.toggle('hidden');
    toggleQuickNotesBtn.textContent = isHidden ? '+ Notes' : '− Notes';
    if (!isHidden) {
      const more = document.getElementById('captureMore');
      if (more) {
        more.classList.remove('hidden');
        layoutState.captureMore = true;
        saveLayout();
      }
      taskNotesInput.focus();
    }
  });

  function renderEditLinksPreview(text) {
    const urls = String(text).match(/https?:\/\/[^\s]+/g);
    if (!urls || urls.length === 0) {
      editLinksPreview.classList.add('hidden');
      editLinksPreview.innerHTML = '';
      return;
    }
    editLinksPreview.classList.remove('hidden');
    editLinksPreview.innerHTML = Array.from(new Set(urls)).map(u =>
      `<a href="${escapeHtml(u)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-mono-num underline underline-offset-2 text-[#141413] hover:opacity-75 truncate max-w-xs">${escapeHtml(u)}</a>`
    ).join('');
  }

  function formatCardNotesHtml(text) {
    const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length <= 1 && !/^[-*]\s+/.test(lines[0] || '')) {
      return `<div class="truncate">${escapeHtml(lines[0] || '')}</div>`;
    }
    return lines.slice(0, 3).map(line => {
      const isBullet = /^[-*]\s+/.test(line);
      const clean = isBullet ? line.replace(/^[-*]\s+/, '') : line;
      return `<div class="flex items-start gap-1 min-w-0 leading-tight"><span class="opacity-80 shrink-0">${isBullet ? '•' : '·'}</span><span class="truncate">${escapeHtml(clean)}</span></div>`;
    }).join('');
  }

  function formatNotesHtml(text) {
    return String(text || '').split(/\r?\n/).map(line => {
      const trimmed = line.trim();
      if (/^[-*]\s+/.test(trimmed)) {
        return `<div class="flex items-start gap-1.5"><span class="opacity-85 select-none">•</span><span class="min-w-0 break-words">${escapeHtml(trimmed.replace(/^[-*]\s+/, ''))}</span></div>`;
      }
      return `<div class="min-w-0 break-words">${escapeHtml(line)}</div>`;
    }).join('');
  }

  function toggleBulletsInTextarea(ta) {
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const val = ta.value;
    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
    const nextNl = val.indexOf('\n', end);
    const lineEnd = nextNl === -1 ? val.length : nextNl;
    const block = val.slice(lineStart, lineEnd);
    const lines = block.split('\n');
    const hasNonEmpty = lines.some(l => l.trim() !== '');
    const allBulleted = hasNonEmpty && lines.every(l => l.trim() === '' || /^[-*]\s+/.test(l.trimStart()));
    const updated = lines.map(l => {
      if (allBulleted) return l.replace(/^(\s*)[-*]\s+/, '$1');
      return l.trim() === '' ? '- ' : (l.match(/^\s*[-*]\s+/) ? l : '- ' + l);
    }).join('\n');
    ta.value = val.slice(0, lineStart) + updated + val.slice(lineEnd);
    ta.focus();
    ta.setSelectionRange(lineStart + updated.length, lineStart + updated.length);
    ta.dispatchEvent(new Event('input'));
  }

  function handleBulletEnter(e) {
    if (e.key !== 'Enter' || e.shiftKey) return;
    const ta = e.target;
    const pos = ta.selectionStart;
    const val = ta.value;
    const lineStart = val.lastIndexOf('\n', pos - 1) + 1;
    const currentLine = val.slice(lineStart, pos);
    const match = currentLine.match(/^(\s*[-*]\s+)(.*)$/);
    if (!match) return;
    e.preventDefault();
    if (match[2].trim() === '') {
      ta.value = val.slice(0, lineStart) + val.slice(pos);
      ta.setSelectionRange(lineStart, lineStart);
    } else {
      const insert = '\n' + match[1];
      ta.value = val.slice(0, pos) + insert + val.slice(ta.selectionEnd);
      const nextPos = pos + insert.length;
      ta.setSelectionRange(nextPos, nextPos);
    }
    ta.dispatchEvent(new Event('input'));
  }

  quickNotesBulletBtn.addEventListener('click', () => toggleBulletsInTextarea(taskNotesInput));
  editNotesBulletBtn.addEventListener('click', () => toggleBulletsInTextarea(editNotesInput));
  taskNotesInput.addEventListener('keydown', handleBulletEnter);
  editNotesInput.addEventListener('keydown', handleBulletEnter);
  editNotesInput.addEventListener('input', () => renderEditLinksPreview(editNotesInput.value));

  // Category Pills
  function setSelectedCategory(cat) {
    selectedCategory = CATEGORIES[cat] ? cat : categoriesList[0].id;
    renderCategoryControls();
  }

  quickCatGroup.addEventListener('click', e => {
    const btn = e.target.closest('.cat-btn');
    if (btn) setSelectedCategory(btn.dataset.cat);
  });

  // Group View Filters & Sort
  groupCatFilterRow.addEventListener('click', e => {
    const btn = e.target.closest('.group-cat-btn');
    if (!btn) return;
    groupFilterCategory = btn.dataset.groupCat;
    renderCategoryControls();
    renderSidebarSummary(lastSidebarEntries, lastSidebarLabel);
  });

  groupSearchInput.addEventListener('input', () => {
    groupFilterQuery = groupSearchInput.value.trim();
    clearGroupSearchBtn.classList.toggle('hidden', groupFilterQuery.length === 0);
    renderSidebarSummary(lastSidebarEntries, lastSidebarLabel);
  });

  clearGroupSearchBtn.addEventListener('click', () => {
    groupSearchInput.value = '';
    groupFilterQuery = '';
    clearGroupSearchBtn.classList.add('hidden');
    renderSidebarSummary(lastSidebarEntries, lastSidebarLabel);
  });

  groupSortBtn.addEventListener('click', () => {
    groupSortBy = groupSortBy === 'time' ? 'name' : 'time';
    groupSortBtn.textContent = groupSortBy === 'time' ? 'Sort: Time ↓' : 'Sort: A–Z';
    renderSidebarSummary(lastSidebarEntries, lastSidebarLabel);
  });

  groupModeTasksBtn.addEventListener('click', () => {
    groupMode = 'tasks';
    groupModeTasksBtn.className = 'px-1.5 py-0.5 text-[10px] font-medium bg-[#141413] text-[#F4F3EE]';
    groupModeTagsBtn.className = 'px-1.5 py-0.5 text-[10px] font-medium text-[#575652] hover:text-[#141413]';
    renderSidebarSummary(lastSidebarEntries, lastSidebarLabel);
  });

  groupModeTagsBtn.addEventListener('click', () => {
    groupMode = 'tags';
    groupModeTagsBtn.className = 'px-1.5 py-0.5 text-[10px] font-medium bg-[#141413] text-[#F4F3EE]';
    groupModeTasksBtn.className = 'px-1.5 py-0.5 text-[10px] font-medium text-[#575652] hover:text-[#141413]';
    renderSidebarSummary(lastSidebarEntries, lastSidebarLabel);
  });

  tagFilterRow.addEventListener('click', e => {
    const btn = e.target.closest('.tag-filter-btn');
    if (!btn) return;
    groupFilterTag = btn.dataset.tagFilter;
    renderSidebarSummary(lastSidebarEntries, lastSidebarLabel);
  });

  goalDisplayBtn.addEventListener('click', () => {
    goalDisplayBtn.classList.add('hidden');
    goalHoursInput.value = String(dailyGoalHours);
    goalHoursInput.classList.remove('hidden');
    goalHoursInput.focus();
    goalHoursInput.select();
  });

  function commitGoalInput() {
    const val = parseFloat(goalHoursInput.value);
    if (!isNaN(val) && val >= 0.5 && val <= 24) {
      dailyGoalHours = Math.round(val * 2) / 2;
      saveJSON(GOAL_KEY, dailyGoalHours);
    }
    goalHoursInput.classList.add('hidden');
    goalDisplayBtn.classList.remove('hidden');
    renderSidebarSummary(lastSidebarEntries, lastSidebarLabel);
  }

  goalHoursInput.addEventListener('blur', commitGoalInput);
  goalHoursInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitGoalInput();
    } else if (e.key === 'Escape') {
      goalHoursInput.classList.add('hidden');
      goalDisplayBtn.classList.remove('hidden');
    }
  });

  nudgeCycleBtn.addEventListener('click', () => {
    nudgeMinutes = nudgeMinutes === 60 ? 90 : (nudgeMinutes === 90 ? 0 : 60);
    saveJSON(NUDGE_KEY, nudgeMinutes);
    renderTimerState();
    showToast(nudgeMinutes > 0 ? `Break nudge set to ${nudgeMinutes}m` : 'Break nudge off');
  });

  document.getElementById('shortcutsBtn').addEventListener('click', () => {
    shortcutsModal.classList.toggle('hidden');
  });
  document.getElementById('closeShortcutsBtn').addEventListener('click', () => {
    shortcutsModal.classList.add('hidden');
      if (!petsModal.classList.contains('hidden')) closePetsModal();
  });
  shortcutsModal.addEventListener('click', e => {
    if (e.target === shortcutsModal) shortcutsModal.classList.add('hidden');
  });

  document.addEventListener('keydown', e => {
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    const isTyping = tag === 'input' || tag === 'textarea';

    if (e.key === 'Escape') {
      closeEditModal();
      clearModal.classList.add('hidden');
      shortcutsModal.classList.add('hidden');
      if (typeof cmdPaletteModal !== 'undefined') cmdPaletteModal.classList.add('hidden');
      templatesModal.classList.add('hidden');
      labelsModal.classList.add('hidden');
      exportDropdown.classList.add('hidden');
      if (isTyping) document.activeElement.blur();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCmdPalette();
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const k = e.key.toLowerCase();
      const panelKeys = ['capture', 'timeline', 'glance', 'workbench'];
      if (['1', '2', '3', '4'].includes(k)) {
        e.preventDefault();
        toggleWindow(panelKeys[Number(k) - 1]);
        return;
      }
      if (k === 'm') {
        e.preventDefault();
        toggleMaximize(lastFocusedWindow || 'timeline');
        return;
      }
      if (k === '0') {
        e.preventDefault();
        resetLayout();
        return;
      }
    }
    if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === '/') {
      e.preventDefault();
      taskInput.focus();
    } else if (e.key.toLowerCase() === 'd') {
      themeToggleBtn.click();
    } else if (e.key.toLowerCase() === 'f') {
      zenModeBtn.click();
    } else if (e.key.toLowerCase() === 't') {
      if (viewMode === 'day') setDaySubView(daySubView === 'timeline' ? 'list' : 'timeline');
    } else if (e.key.toLowerCase() === 'w') {
      setViewMode(viewMode === 'day' ? 'week' : 'day');
    } else if (e.key.toLowerCase() === 'n') {
      scrollToNowBtn.click();
    } else if (e.key.toLowerCase() === 'g') {
      e.preventDefault();
      openGlobalSearch();
    } else if (e.key === '?') {
      shortcutsModal.classList.toggle('hidden');
    }
  });



  // Repeat Chip Click
  recentTasksList.addEventListener('click', e => {
    const chip = e.target.closest('.repeat-chip');
    if (!chip) return;
    taskInput.value = chip.dataset.repeatTitle;
    setSelectedCategory(chip.dataset.repeatCat || 'focus');
    taskInput.focus();
  });

  // Quick Duration Pills
  document.querySelectorAll('.dur-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      const mins = Number(btn.dataset.dur);
      const start = timeToMinutes(startTimeInput.value);
      endTimeInput.value = minutesToTime(start + mins);
      updateDurationPreview();
    });
  });

  startTimeInput.addEventListener('input', updateDurationPreview);
  endTimeInput.addEventListener('input', updateDurationPreview);

  officeCheckInBtn.addEventListener('click', () => {
    const cur = getOfficeHours();
    const t = getCurrentHHMM();
    officeHoursData[selectedDate] = { ...cur, entry: t };
    saveJSON(OFFICE_HOURS_KEY, officeHoursData);
    renderOfficeHours();
    scrollToHour(Math.max(0, new Date().getHours() - 1), true);
    showToast(`Checked in at ${formatHHMMDisplay(t)}`);
  });
  officeCheckOutBtn.addEventListener('click', () => {
    const cur = getOfficeHours();
    const t = getCurrentHHMM();
    officeHoursData[selectedDate] = { ...cur, exit: t };
    saveJSON(OFFICE_HOURS_KEY, officeHoursData);
    renderOfficeHours();
    scrollToHour(Math.max(0, new Date().getHours() - 1), true);
    showToast(`Checked out at ${formatHHMMDisplay(t)}`);
  });
  clearOfficeInBtn.addEventListener('click', () => {
    const cur = getOfficeHours();
    officeHoursData[selectedDate] = { ...cur, entry: '' };
    saveJSON(OFFICE_HOURS_KEY, officeHoursData);
    renderOfficeHours();
    showToast('Check-in cleared');
  });
  clearOfficeOutBtn.addEventListener('click', () => {
    const cur = getOfficeHours();
    officeHoursData[selectedDate] = { ...cur, exit: '' };
    saveJSON(OFFICE_HOURS_KEY, officeHoursData);
    renderOfficeHours();
    showToast('Check-out cleared');
  });

  function startOfficeTimeEdit(field, btnEl, inputEl) {
    const cur = getOfficeHours();
    inputEl.value = cur[field] || getCurrentHHMM();
    btnEl.classList.add('hidden');
    inputEl.classList.remove('hidden');
    inputEl.focus();
  }

  function finishOfficeTimeEdit(field, btnEl, inputEl, save) {
    if (save) {
      const cur = getOfficeHours();
      officeHoursData[selectedDate] = { ...cur, [field]: inputEl.value || '' };
      saveJSON(OFFICE_HOURS_KEY, officeHoursData);
      renderOfficeHours();
    }
    inputEl.classList.add('hidden');
    btnEl.classList.remove('hidden');
  }

  editOfficeInBtn.addEventListener('click', () => startOfficeTimeEdit('entry', editOfficeInBtn, officeInEditInput));
  editOfficeOutBtn.addEventListener('click', () => startOfficeTimeEdit('exit', editOfficeOutBtn, officeOutEditInput));
  officeInEditInput.addEventListener('change', () => finishOfficeTimeEdit('entry', editOfficeInBtn, officeInEditInput, true));
  officeOutEditInput.addEventListener('change', () => finishOfficeTimeEdit('exit', editOfficeOutBtn, officeOutEditInput, true));
  officeInEditInput.addEventListener('blur', () => finishOfficeTimeEdit('entry', editOfficeInBtn, officeInEditInput, true));
  officeOutEditInput.addEventListener('blur', () => finishOfficeTimeEdit('exit', editOfficeOutBtn, officeOutEditInput, true));
  officeInEditInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); officeInEditInput.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); finishOfficeTimeEdit('entry', editOfficeInBtn, officeInEditInput, false); }
  });
  officeOutEditInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); officeOutEditInput.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); finishOfficeTimeEdit('exit', editOfficeOutBtn, officeOutEditInput, false); }
  });

  // Live Timer Controls
  timerModeBtn.addEventListener('click', () => {
    if (activeTimer) return;
    timerTargetMins = timerTargetMins === 0 ? 25 : (timerTargetMins === 25 ? 50 : 0);
    timerModeBtn.textContent = timerTargetMins === 0 ? '∞' : `${timerTargetMins}m`;
    showToast(timerTargetMins === 0 ? 'Timer: Stopwatch' : `Timer: ${timerTargetMins}m countdown`);
  });

  document.getElementById('printSheetBtn').addEventListener('click', () => {
    window.print();
  });

  timerToggleBtn.addEventListener('click', () => {
    if (activeTimer) stopLiveTimer();
    else startLiveTimer();
  });
  doingNowStopBtn.addEventListener('click', () => stopLiveTimer(false));
  doingNowPauseBtn.addEventListener('click', () => pauseLiveTimer(false));

  pausedTasksList.addEventListener('click', e => {
    const resumeBtn = e.target.closest('[data-resume-id]');
    if (resumeBtn) {
      const id = resumeBtn.dataset.resumeId;
      const item = pausedTasks.find(p => p.id === id);
      if (!item) return;
      pausedTasks = pausedTasks.filter(p => p.id !== id);
      saveJSON(PAUSED_KEY, pausedTasks);
      startLiveTimer(item);
      return;
    }
    const dismissBtn = e.target.closest('[data-dismiss-paused]');
    if (dismissBtn) {
      const id = dismissBtn.dataset.dismissPaused;
      pausedTasks = pausedTasks.filter(p => p.id !== id);
      saveJSON(PAUSED_KEY, pausedTasks);
      renderPausedTasks();
    }
  });

  // Quick Add Submit
  quickAddForm.addEventListener('submit', e => {
    e.preventDefault();
    const title = taskInput.value.trim();
    const start = startTimeInput.value;
    const end = endTimeInput.value;
    if (!title) return;

    const sMin = timeToMinutes(start);
    const eMin = timeToMinutes(end);
    if (eMin <= sMin) {
      showToast('End time must be after start time');
      return;
    }

    const notes = taskNotesInput.value.trim() || findLatestNotesForTask(title);
    const newEntry = {
      id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title,
      start,
      end,
      category: selectedCategory,
      notes
    };

    const entries = getEntries();
    entries.push(newEntry);
    setEntries(entries);

    taskInput.value = '';
    taskNotesInput.value = '';
    syncSmartDefaultTimes();
    if (viewMode === 'week') setViewMode('day');
    else renderAll();
    scrollToHour(Math.max(0, Math.floor(sMin / 60) - 1), true);
    taskInput.focus();
    if (typeof awardPokeXp === 'function') awardPokeXp(25);
    const overlaps = entries.filter(e => e !== newEntry && timeToMinutes(e.start) < eMin && timeToMinutes(e.end) > sMin).length;
    showToast(`Added "${title}" (${formatDuration(eMin - sMin)}) · +25 XP${overlaps ? ` · ${overlaps} overlap${overlaps > 1 ? 's' : ''}` : ''}`);
  });

  function setEditCategory(cat) {
    editingCategory = CATEGORIES[cat] ? cat : categoriesList[0].id;
    renderCategoryControls();
  }

  editCatGrid.addEventListener('click', e => {
    const btn = e.target.closest('.edit-cat-btn');
    if (btn) setEditCategory(btn.dataset.editCat);
  });

  function closeEditModal() {
    editModal.classList.add('hidden');
  }

  document.getElementById('closeEditModalBtn').addEventListener('click', closeEditModal);
  document.getElementById('cancelEditBtn').addEventListener('click', closeEditModal);
  editModal.addEventListener('click', e => {
    if (e.target === editModal) closeEditModal();
  });

  editForm.addEventListener('submit', e => {
    e.preventDefault();
    const id = editIdInput.value;
    const title = editTitleInput.value.trim();
    const start = editStartInput.value;
    const end = editEndInput.value;

    if (timeToMinutes(end) <= timeToMinutes(start)) {
      showToast('End time must be after start time');
      return;
    }

    const notes = editNotesInput.value.trim();
    const normTitle = title.toLowerCase();
    const currentEntries = getEntries();
    const prevItem = currentEntries.find(x => x.id === id);
    const prevNotes = prevItem ? (prevItem.notes || '').trim() : '';
    const entries = currentEntries.map(item => {
      if (item.id === id) return { ...item, title, start, end, category: editingCategory, notes, images: [...pendingEditImages] };
      if (item.title.trim().toLowerCase() === normTitle && (!(item.notes || '').trim() || (item.notes || '').trim() === prevNotes)) {
        return { ...item, notes };
      }
      return item;
    });
    setEntries(entries);
    closeEditModal();
    renderAll();
    syncSmartDefaultTimes();
    showToast('Entry updated');
  });

  document.getElementById('deleteEntryBtn').addEventListener('click', () => {
    saveUndoSnapshot();
    const id = editIdInput.value;
    const entries = getEntries().filter(item => item.id !== id);
    setEntries(entries);
    closeEditModal();
    renderAll();
    syncSmartDefaultTimes();
    showToast('Entry deleted', true);
  });

  document.getElementById('splitEntryBtn').addEventListener('click', () => {
    const id = editIdInput.value;
    const entries = getEntries();
    const idx = entries.findIndex(x => x.id === id);
    if (idx === -1) return;
    const item = entries[idx];
    const sMin = timeToMinutes(item.start);
    const eMin = timeToMinutes(item.end);
    if (eMin - sMin < 10) {
      showToast('Need at least 10m to split');
      return;
    }
    saveUndoSnapshot();
    const mid = Math.floor((sMin + eMin) / 2);
    const first = { ...item, end: minutesToTime(mid) };
    const second = {
      ...item,
      id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      start: minutesToTime(mid)
    };
    entries.splice(idx, 1, first, second);
    setEntries(entries);
    closeEditModal();
    renderAll();
    syncSmartDefaultTimes();
    showToast('Entry split in two', true);
  });

  document.getElementById('duplicateEntryBtn').addEventListener('click', () => {
    const id = editIdInput.value;
    const entries = getEntries();
    const item = entries.find(x => x.id === id);
    if (!item) return;
    const dur = timeToMinutes(item.end) - timeToMinutes(item.start);
    const newStart = timeToMinutes(item.end);
    const newEnd = Math.min(23 * 60 + 59, newStart + dur);
    if (newEnd <= newStart) {
      showToast('No room left in day');
      return;
    }
    const copy = {
      ...item,
      id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      start: minutesToTime(newStart),
      end: minutesToTime(newEnd)
    };
    entries.push(copy);
    setEntries(entries);
    closeEditModal();
    renderAll();
    syncSmartDefaultTimes();
    showToast('Entry duplicated');
  });

  // Date Navigation
  document.getElementById('prevDayBtn').addEventListener('click', () => {
    const d = parseDateKey(selectedDate);
    if (viewMode === 'month') d.setMonth(d.getMonth() - 1);
    else d.setDate(d.getDate() - (viewMode === 'week' ? 7 : 1));
    selectedDate = toDateKey(d);
    syncSmartDefaultTimes();
    renderAll();
  });

  document.getElementById('nextDayBtn').addEventListener('click', () => {
    const d = parseDateKey(selectedDate);
    if (viewMode === 'month') d.setMonth(d.getMonth() + 1);
    else d.setDate(d.getDate() + (viewMode === 'week' ? 7 : 1));
    selectedDate = toDateKey(d);
    syncSmartDefaultTimes();
    renderAll();
  });

  document.getElementById('todayBtn').addEventListener('click', () => {
    selectedDate = toDateKey(new Date());
    syncSmartDefaultTimes();
    renderAll();
    scrollToHour(Math.max(0, new Date().getHours() - 2), true);
  });

  scrollToNowBtn.addEventListener('click', () => {
    const h = new Date().getHours();
    scrollToHour(Math.max(0, h - 2), true);
  });

  // Load Sample Day
  document.getElementById('sampleDayBtn').addEventListener('click', () => {
    const sample = [
      { id: 's1', title: 'Inbox triage & daily planning', start: '09:00', end: '09:30', category: 'admin' },
      { id: 's2', title: 'Morning standup', start: '09:30', end: '09:50', category: 'meeting' },
      { id: 's3', title: 'Backend API refactor #billing', start: '10:00', end: '11:45', category: 'focus' },
      { id: 's4', title: 'Design review sync #portal', start: '11:45', end: '12:30', category: 'meeting' },
      { id: 's5', title: 'Lunch break', start: '12:30', end: '13:15', category: 'break' },
      { id: 's6', title: 'Backend API refactor #billing', start: '13:15', end: '15:00', category: 'focus' },
      { id: 's7', title: 'PR reviews & documentation #portal', start: '15:15', end: '16:30', category: 'focus' }
    ];
    setEntries(sample);
    officeHoursData[selectedDate] = { entry: '09:00', exit: '17:00' };
    saveJSON(OFFICE_HOURS_KEY, officeHoursData);
    syncSmartDefaultTimes();
    setViewMode('day');
    scrollToHour(8, true);
    showToast('Sample workday loaded');
  });

  // Clear Day
  document.getElementById('clearDayBtn').addEventListener('click', () => {
    if (getEntries().length === 0) {
      showToast('Nothing to clear');
      return;
    }
    clearDateLabel.textContent = formatDateDisplay(selectedDate);
    clearModal.classList.remove('hidden');
  });

  document.getElementById('cancelClearBtn').addEventListener('click', () => {
    clearModal.classList.add('hidden');
  });

  document.getElementById('confirmClearBtn').addEventListener('click', () => {
    saveUndoSnapshot();
    setEntries([]);
    clearModal.classList.add('hidden');
    syncSmartDefaultTimes();
    renderAll();
    showToast('Day cleared', true);
  });

  // Copy Summary
  document.getElementById('copySummaryBtn').addEventListener('click', () => {
    const entries = getEntries();
    if (entries.length === 0) {
      showToast('Log at least one entry first');
      return;
    }
    let total = 0;
    const lines = entries.map(e => {
      const dur = timeToMinutes(e.end) - timeToMinutes(e.start);
      total += dur;
      return `${e.start}–${e.end} (${formatDuration(dur)}) — ${e.title}`;
    });
    const text = `DayLog (${formatDateDisplay(selectedDate)}) · Total: ${formatDurationClock(total)}\n` + lines.join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast('Summary copied to clipboard')).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  });

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Summary copied to clipboard');
    } catch (e) {
      showToast('Could not copy summary');
    }
    document.body.removeChild(ta);
  }

  // Export & Backup Dropdown
  exportMenuBtn.addEventListener('click', e => {
    e.stopPropagation();
    exportDropdown.classList.toggle('hidden');
  });
  document.addEventListener('click', () => {
    exportDropdown.classList.add('hidden');
  });

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    const dates = viewMode === 'week' ? getWeekDates(selectedDate) : [selectedDate];
    const rows = [['Date', 'Start', 'End', 'Duration (min)', 'Category', 'Task', 'Office In', 'Office Out']];
    let count = 0;
    for (const dk of dates) {
      const list = getEntries(dk);
      const oh = getOfficeHours(dk);
      for (const e of list) {
        const dur = timeToMinutes(e.end) - timeToMinutes(e.start);
        const cat = (CATEGORIES[e.category] || CATEGORIES.focus).label;
        const safeTitle = `"${String(e.title).replace(/"/g, '""')}"`;
        rows.push([dk, e.start, e.end, dur, cat, safeTitle, oh.entry || '', oh.exit || '']);
        count++;
      }
    }
    if (count === 0) {
      showToast('No entries to export');
      return;
    }
    const csv = rows.map(r => r.join(',')).join('\n');
    downloadFile(`daylog-${viewMode}-${selectedDate}.csv`, csv, 'text/csv;charset=utf-8');
    showToast('CSV exported');
  });

  document.getElementById('backupJsonBtn').addEventListener('click', () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: allData,
      officeHours: officeHoursData,
      todos,
      clipboard: clipboardItems,
      paused: pausedTasks,
      templates,
      catLabels: customLabels
    };
    downloadFile(`daylog-backup-${toDateKey(new Date())}.json`, JSON.stringify(payload, null, 2), 'application/json');
    saveJSON(BACKUP_KEY, Date.now());
    showToast('Backup JSON downloaded');
  });

  document.getElementById('restoreJsonBtn').addEventListener('click', () => {
    restoreFileInput.click();
  });

  const restoreModeModal = document.getElementById('restoreModeModal');
  const restoreModeInfo = document.getElementById('restoreModeInfo');
  let pendingRestoreData = null;

  function validateBackup(parsed) {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
    const knownKeys = ['entries', 'officeHours', 'todos', 'clipboard', 'paused', 'templates', 'catLabels'];
    if (!knownKeys.some(k => k in parsed)) return false;
    if (parsed.entries !== undefined) {
      if (!parsed.entries || typeof parsed.entries !== 'object' || Array.isArray(parsed.entries)) return false;
      for (const list of Object.values(parsed.entries)) {
        if (!Array.isArray(list)) return false;
        if (!list.every(e => e && typeof e.title === 'string' && typeof e.start === 'string' && typeof e.end === 'string')) return false;
      }
    }
    if (parsed.todos !== undefined && !Array.isArray(parsed.todos)) return false;
    if (parsed.officeHours !== undefined && (!parsed.officeHours || typeof parsed.officeHours !== 'object')) return false;
    return true;
  }

  function openRestoreModeModal(parsed) {
    pendingRestoreData = parsed;
    const dayCount = parsed.entries ? Object.keys(parsed.entries).length : 0;
    const todoCount = Array.isArray(parsed.todos) ? parsed.todos.length : 0;
    restoreModeInfo.textContent = `Valid backup found: ${dayCount} day(s), ${todoCount} to-do(s). Merge keeps your current data and fills in missing days; Replace clears current data first.`;
    restoreModeModal.classList.remove('hidden');
  }

  function applyRestore(mode) {
    const parsed = pendingRestoreData;
    pendingRestoreData = null;
    restoreModeModal.classList.add('hidden');
    if (!parsed) return;
    if (mode === 'replace') {
      allData = {};
      officeHoursData = {};
      todos = [];
      clipboardItems = [];
      pausedTasks = [];
      templates = [];
    }
    if (parsed.entries) { allData = { ...allData, ...parsed.entries }; saveJSON(STORAGE_KEY, allData); }
    if (parsed.officeHours) { officeHoursData = { ...officeHoursData, ...parsed.officeHours }; saveJSON(OFFICE_HOURS_KEY, officeHoursData); }
    if (Array.isArray(parsed.todos)) { todos = parsed.todos; saveJSON(TODO_KEY, todos); }
    if (Array.isArray(parsed.clipboard)) { clipboardItems = parsed.clipboard; saveJSON(CLIPBOARD_KEY, clipboardItems); }
    if (Array.isArray(parsed.paused)) { pausedTasks = parsed.paused; saveJSON(PAUSED_KEY, pausedTasks); }
    if (Array.isArray(parsed.templates)) { templates = parsed.templates; saveJSON(TEMPLATES_KEY, templates); }
    if (parsed.catLabels && typeof parsed.catLabels === 'object') {
      customLabels = parsed.catLabels;
      saveJSON(CAT_LABELS_KEY, customLabels);
      rebuildCategoriesMap();
      renderCategoryControls();
    }
    renderAll();
    syncSmartDefaultTimes();
    showToast(mode === 'merge' ? 'Backup merged' : 'Backup restored (replaced)');
  }

  document.getElementById('restoreMergeBtn').addEventListener('click', () => applyRestore('merge'));
  document.getElementById('restoreReplaceBtn').addEventListener('click', () => applyRestore('replace'));
  document.getElementById('restoreCancelBtn').addEventListener('click', () => {
    pendingRestoreData = null;
    restoreModeModal.classList.add('hidden');
  });

  restoreFileInput.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!validateBackup(parsed)) {
          showToast('Invalid backup file: unrecognized or malformed data');
          return;
        }
        openRestoreModeModal(parsed);
      } catch (err) {
        showToast('Invalid backup file: could not parse JSON');
      }
    };
    reader.readAsText(file);
    restoreFileInput.value = '';
  });

  // Theme (Retro Terminal / Dark / Sepia / Light)
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeTermIcon = document.getElementById('themeTermIcon');
  const themeMoonIcon = document.getElementById('themeMoonIcon');
  const themeSepiaIcon = document.getElementById('themeSepiaIcon');
  const themeSunIcon = document.getElementById('themeSunIcon');
  const themeLabel = document.getElementById('themeLabel');
  const THEME_ORDER = ['terminal', 'dark', 'sepia', 'light'];

  function applyTheme(theme) {
    const t = THEME_ORDER.includes(theme) ? theme : 'terminal';
    document.documentElement.classList.toggle('terminal', t === 'terminal');
    document.documentElement.classList.toggle('dark', t === 'dark');
    document.documentElement.classList.toggle('sepia', t === 'sepia');
    themeTermIcon.classList.toggle('hidden', t !== 'terminal');
    themeMoonIcon.classList.toggle('hidden', t !== 'dark');
    themeSepiaIcon.classList.toggle('hidden', t !== 'sepia');
    themeSunIcon.classList.toggle('hidden', t !== 'light');
    themeLabel.textContent = t === 'terminal' ? 'Term' : (t === 'dark' ? 'Dark' : (t === 'sepia' ? 'Sepia' : 'Light'));
    themeToggleBtn.title = `Theme: ${t === 'terminal' ? 'Retro Terminal' : themeLabel.textContent} (click or press D to cycle)`;
  }

  let currentTheme = loadJSON(THEME_KEY, 'terminal');

  applyTheme(currentTheme);

  themeToggleBtn.addEventListener('click', () => {
    const idx = THEME_ORDER.indexOf(currentTheme);
    currentTheme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    saveJSON(THEME_KEY, currentTheme);
    applyTheme(currentTheme);
    rebuildCategoriesMap();
    renderCategoryControls();
    renderAll();
  });

  // Sidebar Tabs & To-Do List Listeners
  const sidebarTabStatsBtn = document.getElementById('sidebarTabStatsBtn');
  const sidebarStatsPanel = document.getElementById('sidebarStatsPanel');

  function setSidebarTab(tab) {
    sidebarTab = tab;
    const isTasks = tab === 'tasks';
    const isTodo = tab === 'todo';
    const isClip = tab === 'clip';
    const isStats = tab === 'stats';
    sidebarTasksPanel.classList.toggle('hidden', !isTasks);
    sidebarTodoPanel.classList.toggle('hidden', !isTodo);
    sidebarClipPanel.classList.toggle('hidden', !isClip);
    sidebarStatsPanel.classList.toggle('hidden', !isStats);
    const tasksPanelEl = document.getElementById('tasksPanel');
    if (tasksPanelEl) tasksPanelEl.classList.toggle('tab-tasks', isTasks);
    sidebarTabTasksBtn.className = isTasks
      ? 'px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider bg-[#141413] text-[#F4F3EE]'
      : 'px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#575652] hover:text-[#141413]';
    sidebarTabTodoBtn.className = isTodo
      ? 'px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider bg-[#141413] text-[#F4F3EE] flex items-center gap-1'
      : 'px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#575652] hover:text-[#141413] flex items-center gap-1';
    sidebarTabClipBtn.className = isClip
      ? 'px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider bg-[#141413] text-[#F4F3EE] flex items-center gap-1'
      : 'px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#575652] hover:text-[#141413] flex items-center gap-1';
    sidebarTabStatsBtn.className = isStats
      ? 'px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider bg-[#141413] text-[#F4F3EE] flex items-center gap-1'
      : 'px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#575652] hover:text-[#141413] flex items-center gap-1';
    if (isStats) renderAsciiStats();
  }

  sidebarTabTasksBtn.addEventListener('click', () => setSidebarTab('tasks'));
  sidebarTabTodoBtn.addEventListener('click', () => {
    setSidebarTab('todo');
    todoInput.focus();
  });
  sidebarTabClipBtn.addEventListener('click', () => {
    setSidebarTab('clip');
    renderClipboard();
    clipInput.focus();
  });

  function addClipboardItem(rawText) {
    const text = (rawText || '').trim();
    if (!text) return false;
    clipboardItems.unshift({
      id: 'clip_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      text,
      pinned: false,
      createdAt: formatClockTime(new Date(), false)
    });
    saveJSON(CLIPBOARD_KEY, clipboardItems);
    renderClipboard();
    return true;
  }

  function renderClipboard() {
    clipCountBadge.textContent = String(clipboardItems.length);
    const hasUnpinned = clipboardItems.some(c => !c.pinned);
    clearUnpinnedClipsBtn.classList.toggle('hidden', !hasUnpinned);

    const q = (clipSearchInput.value || '').trim().toLowerCase();
    const sorted = [...clipboardItems].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    const filtered = q ? sorted.filter(c => c.text.toLowerCase().includes(q)) : sorted;

    clipListContainer.innerHTML = '';
    if (filtered.length === 0) {
      clipListContainer.innerHTML = `<div class="text-xs text-[#6B6963] text-center py-6">${clipboardItems.length ? 'No matching clips.' : 'Save snippets, links, or commands here for quick copy & paste.'}</div>`;
      return;
    }

    filtered.forEach(item => {
      const card = document.createElement('div');
      card.className = `border rounded-sm p-2 transition-colors ${item.pinned ? 'border-[#141413] bg-[#EAE8E1]' : 'border-[#D6D4CC] bg-[#F4F3EE]'}`;
      card.innerHTML = `
        ${item.image ? `<img src="${item.image}" alt="Clip image" data-lightbox-src="${item.image}" class="w-full max-h-28 object-cover rounded-sm border border-[#D6D4CC] mb-1.5 cursor-zoom-in" />` : ''}
        ${item.text ? `<div class="text-xs font-mono-num text-[#141413] whitespace-pre-wrap break-words max-h-20 overflow-y-auto timeline-scroll select-text">${escapeHtml(item.text)}</div>` : ''}
        <div class="flex items-center justify-between gap-2 mt-1.5 pt-1 border-t border-[#D6D4CC]/70">
          <span class="text-[10px] font-mono-num text-[#6B6963]">${escapeHtml(item.createdAt || '')}</span>
          <div class="flex items-center gap-1">
            <button type="button" class="clip-pin-btn px-1.5 py-0.5 text-[10px] font-mono-num rounded-sm border ${item.pinned ? 'border-[#141413] bg-[#141413] text-[#F4F3EE]' : 'border-[#D6D4CC] text-[#575652] hover:border-[#141413] hover:text-[#141413]'}">${item.pinned ? 'Pinned' : 'Pin'}</button>
            <button type="button" class="clip-copy-btn px-2 py-0.5 text-[10px] font-mono-num font-semibold rounded-sm border border-[#141413] bg-[#FAF9F5] text-[#141413] hover:bg-[#141413] hover:text-[#F4F3EE] transition-colors">Copy</button>
            <button type="button" title="Delete clip" class="clip-del-btn px-1 py-0.5 text-[11px] text-[#6B6963] hover:text-[#141413]">×</button>
          </div>
        </div>
      `;
      card.querySelector('.clip-pin-btn').addEventListener('click', () => {
        item.pinned = !item.pinned;
        saveJSON(CLIPBOARD_KEY, clipboardItems);
        renderClipboard();
      });
      const copyBtn = card.querySelector('.clip-copy-btn');
      const imgThumb = card.querySelector('[data-lightbox-src]');
      if (imgThumb) imgThumb.addEventListener('click', () => openLightbox(imgThumb.dataset.lightboxSrc));
      copyBtn.addEventListener('click', () => {
        if (!item.text && item.image) { openLightbox(item.image); return; }
        copyText(item.text || '', 'Copied to clipboard!');
        copyBtn.textContent = 'Copied ✓';
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1200);
      });
      card.querySelector('.clip-del-btn').addEventListener('click', () => {
        clipboardItems = clipboardItems.filter(c => c.id !== item.id);
        saveJSON(CLIPBOARD_KEY, clipboardItems);
        renderClipboard();
      });
      clipListContainer.appendChild(card);
    });
  }

  clipAddForm.addEventListener('submit', e => {
    e.preventDefault();
    if (addClipboardItem(clipInput.value)) {
      clipInput.value = '';
      showToast('Saved to clipboard');
    }
  });

  clipInput.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (addClipboardItem(clipInput.value)) {
        clipInput.value = '';
        showToast('Saved to clipboard');
      }
    }
  });

  clipPasteBtn.addEventListener('click', async () => {
    if (navigator.clipboard && navigator.clipboard.readText) {
      try {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          addClipboardItem(text);
          showToast('Pasted & saved!');
        } else {
          clipInput.focus();
          showToast('Clipboard is empty');
        }
      } catch (err) {
        clipInput.focus();
        showToast('Press Ctrl+V / Cmd+V in the box to paste');
      }
    } else {
      clipInput.focus();
      showToast('Press Ctrl+V / Cmd+V in the box to paste');
    }
  });

  clipSearchInput.addEventListener('input', renderClipboard);
  clearUnpinnedClipsBtn.addEventListener('click', () => {
    clipboardItems = clipboardItems.filter(c => c.pinned);
    saveJSON(CLIPBOARD_KEY, clipboardItems);
    renderClipboard();
    showToast('Cleared unpinned clips');
  });

  todoCatCycleBtn.addEventListener('click', () => {
    const keys = categoriesList.map(c => c.id);
    const idx = keys.indexOf(todoCategory);
    todoCategory = keys[(idx + 1) % keys.length];
    todoCatDot.style.backgroundColor = getCategory(todoCategory).hex;
  });

  todoAddForm.addEventListener('submit', e => {
    e.preventDefault();
    const title = todoInput.value.trim();
    if (!title) return;
    todos.unshift({
      id: 'td_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      title,
      category: todoCategory,
      done: false
    });
    saveJSON(TODO_KEY, todos);
    todoInput.value = '';
    renderTodos();
    showToast('Added to To-Do list');
  });

  function startTodoEdit(id) {
    const row = todoListContainer.querySelector(`[data-todo-row="${CSS.escape(id)}"]`);
    if (!row) return;
    const titleBtn = row.querySelector(`button[data-todo-edit="${CSS.escape(id)}"]`);
    const inputEl = row.querySelector(`[data-todo-edit-input="${CSS.escape(id)}"]`);
    if (!inputEl) return;
    if (titleBtn) titleBtn.classList.add('hidden');
    inputEl.classList.remove('hidden');
    inputEl.focus();
    inputEl.select();
  }

  function finishTodoEdit(id, inputEl, save) {
    if (inputEl.dataset.editingDone === '1') return;
    inputEl.dataset.editingDone = '1';
    if (save) {
      const nextTitle = inputEl.value.trim();
      if (nextTitle) {
        todos = todos.map(t => t.id === id ? { ...t, title: nextTitle } : t);
        saveJSON(TODO_KEY, todos);
        showToast('To-Do updated');
      }
    }
    renderTodos();
  }

  todoListContainer.addEventListener('keydown', e => {
    const inputEl = e.target.closest('[data-todo-edit-input]');
    if (!inputEl) return;
    const id = inputEl.dataset.todoEditInput;
    if (e.key === 'Enter') {
      e.preventDefault();
      finishTodoEdit(id, inputEl, true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      finishTodoEdit(id, inputEl, false);
    }
  });

  todoListContainer.addEventListener('focusout', e => {
    const inputEl = e.target.closest('[data-todo-edit-input]');
    if (!inputEl) return;
    finishTodoEdit(inputEl.dataset.todoEditInput, inputEl, true);
  });

  todoListContainer.addEventListener('click', e => {
    const toggleBtn = e.target.closest('[data-todo-toggle]');
    if (toggleBtn) {
      const id = toggleBtn.dataset.todoToggle;
      const prevT = todos.find(t => t.id === id);
      const shouldAward = Boolean(prevT && !prevT.done && !prevT.xpAwarded);
      todos = todos.map(t => t.id === id ? { ...t, done: !t.done, xpAwarded: shouldAward ? true : t.xpAwarded } : t);
      if (shouldAward && typeof awardPokeXp === 'function') awardPokeXp(15);
      saveJSON(TODO_KEY, todos);
      renderTodos();
      return;
    }

    const catBtn = e.target.closest('[data-todo-cat]');
    if (catBtn) {
      const id = catBtn.dataset.todoCat;
      const ids = categoriesList.map(c => c.id);
      if (ids.length > 0) {
        todos = todos.map(t => {
          if (t.id !== id) return t;
          const curIdx = ids.indexOf(t.category);
          return { ...t, category: ids[(curIdx + 1) % ids.length] };
        });
        saveJSON(TODO_KEY, todos);
        renderTodos();
      }
      return;
    }

    const notesBtn = e.target.closest('[data-todo-notes]');
    if (notesBtn) {
      if (typeof openTodoDetails === 'function') openTodoDetails(notesBtn.dataset.todoNotes);
      return;
    }

    const editBtn = e.target.closest('[data-todo-edit]');
    if (editBtn) {
      startTodoEdit(editBtn.dataset.todoEdit);
      return;
    }

    const delBtn = e.target.closest('[data-todo-del]');
    if (delBtn) {
      const id = delBtn.dataset.todoDel;
      todos = todos.filter(t => t.id !== id);
      saveJSON(TODO_KEY, todos);
      renderTodos();
      return;
    }

    const schedBtn = e.target.closest('[data-todo-schedule]');
    if (schedBtn) {
      const id = schedBtn.dataset.todoSchedule;
      const item = todos.find(t => t.id === id);
      if (!item) return;
      taskInput.value = item.title;
      if (item.notes && taskNotesInput) taskNotesInput.value = item.notes;
      setSelectedCategory(item.category || 'focus');
      if (viewMode === 'week') setViewMode('day');
      taskInput.focus();
      showToast('Ready in quick-add — adjust time & press Add');
      return;
    }

    const startBtn = e.target.closest('[data-todo-start]');
    if (startBtn) {
      const id = startBtn.dataset.todoStart;
      const item = todos.find(t => t.id === id);
      if (!item) return;
      taskInput.value = item.title;
      if (item.notes && taskNotesInput) taskNotesInput.value = item.notes;
      setSelectedCategory(item.category || 'focus');
      startLiveTimer();
    }
  });

  // Zoom Toggle
  function updateZoomLabel() {
    zoomToggleBtn.textContent = zoomMode === 'compact' ? 'Zoom: 0.6×' : (zoomMode === 'expanded' ? 'Zoom: 1.5×' : 'Zoom: 1×');
  }
  updateZoomLabel();
  // Zen / Focus Mode and Capture/Inspector collapse are wired in the Workspace Layout section below.

  zoomToggleBtn.addEventListener('click', () => {
    zoomMode = zoomMode === 'normal' ? 'compact' : (zoomMode === 'compact' ? 'expanded' : 'normal');
    HOUR_WIDTH = ZOOM_LEVELS[zoomMode];
    saveJSON(ZOOM_KEY, zoomMode);
    updateZoomLabel();
    renderHourGrid();
    renderAll();
    updateNowIndicator();
    renderOfficeHours();
  });

  // Formatted Standup Copy (Markdown & Grouped by #Tag)
  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(label)).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  }

  document.getElementById('copyMarkdownBtn').addEventListener('click', () => {
    const entries = getEntries();
    if (entries.length === 0) { showToast('Log at least one entry first'); return; }
    let total = 0;
    const lines = entries.map(e => {
      const dur = timeToMinutes(e.end) - timeToMinutes(e.start);
      total += dur;
      const cat = (CATEGORIES[e.category] || CATEGORIES.focus).label;
      return `- **${e.start}–${e.end}** (${formatDuration(dur)}, ${cat}): ${e.title}${e.notes ? ' — ' + e.notes : ''}`;
    });
    copyText(`### DayLog · ${formatDateDisplay(selectedDate)} (${formatDurationClock(total)})\n` + lines.join('\n'), 'Markdown summary copied');
  });

  document.getElementById('copyByTagBtn').addEventListener('click', () => {
    const entries = getEntries();
    if (entries.length === 0) { showToast('Log at least one entry first'); return; }
    const tagGroups = new Map();
    for (const e of entries) {
      const dur = timeToMinutes(e.end) - timeToMinutes(e.start);
      const tags = extractTags(e.title);
      const keys = tags.length > 0 ? tags : ['#untagged'];
      for (const k of keys) {
        if (!tagGroups.has(k)) tagGroups.set(k, { mins: 0, items: [] });
        const g = tagGroups.get(k);
        g.mins += dur;
        g.items.push(`${e.title} (${formatDuration(dur)})`);
      }
    }
    const blocks = Array.from(tagGroups.entries()).map(([tg, g]) => `${tg} · ${formatDuration(g.mins)}\n  - ${g.items.join('\n  - ')}`);
    copyText(`DayLog (${formatDateDisplay(selectedDate)})\n` + blocks.join('\n'), '#Tag summary copied');
  });

  // Daily Routines / Templates
  function renderTemplatesList() {
    if (templates.length === 0) {
      templatesList.innerHTML = '<p class="text-xs text-[#8A8882] py-4 text-center">No routines saved yet. Save today\'s entries above.</p>';
      return;
    }
    templatesList.innerHTML = templates.map(tpl => `
      <div class="p-2.5 rounded-sm border border-[#D6D4CC] bg-[#F4F3EE] flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-xs font-semibold text-[#141413] truncate">${escapeHtml(tpl.name)}</div>
          <div class="text-[10px] font-mono-num text-[#6B6963]">${tpl.entries.length} blocks</div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-tpl-apply="${escapeHtml(tpl.id)}" class="text-[11px] font-medium border border-[#141413] bg-[#FAF9F5] hover:bg-[#141413] hover:text-[#F4F3EE] px-2 py-0.5 rounded-sm transition-colors">Apply</button>
          <button type="button" data-tpl-del="${escapeHtml(tpl.id)}" class="text-xs text-[#6B6963] hover:text-[#141413] px-1">×</button>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('openTemplatesBtn').addEventListener('click', () => {
    renderTemplatesList();
    templatesModal.classList.remove('hidden');
  });
  document.getElementById('closeTemplatesBtn').addEventListener('click', () => templatesModal.classList.add('hidden'));
  templatesModal.addEventListener('click', e => { if (e.target === templatesModal) templatesModal.classList.add('hidden'); });

  document.getElementById('saveTemplateForm').addEventListener('submit', e => {
    e.preventDefault();
    const entries = getEntries();
    if (entries.length === 0) { showToast('Log at least one entry first'); return; }
    const name = templateNameInput.value.trim();
    if (!name) return;
    templates.unshift({
      id: 'tpl_' + Date.now(),
      name,
      entries: entries.map(({ title, start, end, category, notes }) => ({ title, start, end, category, notes: notes || '' }))
    });
    saveJSON(TEMPLATES_KEY, templates);
    templateNameInput.value = '';
    renderTemplatesList();
    showToast(`Saved routine "${name}"`);
  });

  templatesList.addEventListener('click', e => {
    const applyBtn = e.target.closest('[data-tpl-apply]');
    if (applyBtn) {
      const tpl = templates.find(t => t.id === applyBtn.dataset.tplApply);
      if (!tpl) return;
      saveUndoSnapshot();
      const cur = getEntries();
      const added = tpl.entries.map((item, i) => ({
        ...item,
        id: 't_' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 5)
      }));
      setEntries(cur.concat(added));
      templatesModal.classList.add('hidden');
      setViewMode('day');
      syncSmartDefaultTimes();
      showToast(`Applied "${tpl.name}"`, true);
      return;
    }
    const delBtn = e.target.closest('[data-tpl-del]');
    if (delBtn) {
      templates = templates.filter(t => t.id !== delBtn.dataset.tplDel);
      saveJSON(TEMPLATES_KEY, templates);
      renderTemplatesList();
    }
  });

  // Manage Categories (Add, Rename, Delete)
  function renderNewCatSwatches() {
    const isDark = document.documentElement.classList.contains('dark') || document.documentElement.classList.contains('sepia');
    newCatSwatchPicker.innerHTML = CAT_SWATCHES.slice(0, 6).map((sw, idx) => {
      const hex = isDark ? sw.dark : sw.light;
      const active = idx === selectedNewSwatchIdx;
      return `<button type="button" data-swatch-idx="${idx}" class="w-4 h-4 rounded-full ${active ? 'ring-2 ring-[#141413] ring-offset-1' : ''}" style="background-color: ${hex};"></button>`;
    }).join('');
  }

  function renderManageCatsList() {
    const isDark = document.documentElement.classList.contains('dark') || document.documentElement.classList.contains('sepia');
    manageCatsList.innerHTML = categoriesList.map(c => {
      const hex = isDark ? (c.dark || c.light) : c.light;
      const canDel = categoriesList.length > 1;
      return `
        <div class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-full shrink-0" style="background-color: ${hex};"></span>
          <input type="text" data-cat-rename="${escapeHtml(c.id)}" value="${escapeHtml(c.label)}" maxlength="18" required class="flex-1 bg-[#F4F3EE] border border-[#141413] rounded-sm px-2.5 py-1 text-xs text-[#141413] focus:outline-none" />
          ${canDel ? `<button type="button" data-cat-del="${escapeHtml(c.id)}" title="Remove category" class="text-xs text-[#6B6963] hover:text-[#141413] px-1.5 py-1">×</button>` : ''}
        </div>
      `;
    }).join('');
  }

  function openManageCategories() {
    renderNewCatSwatches();
    renderManageCatsList();
    labelsModal.classList.remove('hidden');
  }

  document.getElementById('openLabelsBtn').addEventListener('click', openManageCategories);
  document.getElementById('manageCatsQuickBtn').addEventListener('click', openManageCategories);
  document.getElementById('closeLabelsBtn').addEventListener('click', () => labelsModal.classList.add('hidden'));
  document.getElementById('cancelLabelsBtn').addEventListener('click', () => labelsModal.classList.add('hidden'));
  labelsModal.addEventListener('click', e => { if (e.target === labelsModal) labelsModal.classList.add('hidden'); });

  newCatSwatchPicker.addEventListener('click', e => {
    const btn = e.target.closest('[data-swatch-idx]');

    if (!btn) return;
    selectedNewSwatchIdx = Number(btn.dataset.swatchIdx);
    renderNewCatSwatches();
  });

  document.getElementById('addCategoryForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = newCatNameInput.value.trim();
    if (!name) return;
    const sw = CAT_SWATCHES[selectedNewSwatchIdx] || CAT_SWATCHES[4];
    const id = 'cat_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
    categoriesList.push({ id, label: name, light: sw.light, dark: sw.dark, dashed: false });
    saveJSON(CATEGORIES_KEY, categoriesList);
    newCatNameInput.value = '';
    selectedNewSwatchIdx = (selectedNewSwatchIdx + 1) % 6;
    rebuildCategoriesMap();
    renderCategoryControls();
    renderNewCatSwatches();
    renderManageCatsList();
    renderAll();
    showToast(`Added category "${name}"`);
  });

  manageCatsList.addEventListener('click', e => {
    const delBtn = e.target.closest('[data-cat-del]');
    if (!delBtn || categoriesList.length <= 1) return;
    const id = delBtn.dataset.catDel;
    categoriesList = categoriesList.filter(c => c.id !== id);
    saveJSON(CATEGORIES_KEY, categoriesList);
    rebuildCategoriesMap();
    renderCategoryControls();
    renderManageCatsList();
    renderAll();
    showToast('Category removed');
  });

  document.getElementById('labelsForm').addEventListener('submit', e => {
    e.preventDefault();
    manageCatsList.querySelectorAll('[data-cat-rename]').forEach(inp => {
      const id = inp.dataset.catRename;
      const val = inp.value.trim();
      const target = categoriesList.find(c => c.id === id);
      if (target && val) target.label = val;
    });
    saveJSON(CATEGORIES_KEY, categoriesList);
    rebuildCategoriesMap();
    renderCategoryControls();
    renderAll();
    labelsModal.classList.add('hidden');
    showToast('Categories saved');
  });
