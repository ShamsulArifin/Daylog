/* DayLog — Initialization, global search, gap fill, weekly review & accessibility */

  applyCustomLabels();
  renderHourGrid();
  syncSmartDefaultTimes();
  renderTimerState();
  renderAll();
  liveClockBtn.addEventListener('click', () => {
    use24hClock = !use24hClock;
    saveJSON(CLOCK_FMT_KEY, use24hClock);
    updateLiveClock();
    renderHourGrid();
    updateNowIndicator();
    renderOfficeHours();
    showToast(use24hClock ? 'Clock: 24-hour' : 'Clock: 12-hour');
  });

  updateLiveClock();
  updateNowIndicator();
  scrollToHour(Math.max(0, new Date().getHours() - 2), false);
  setInterval(updateLiveClock, 1000);
  setInterval(updateNowIndicator, 15000);

  if (window.lucide) {
    window.lucide.createIcons();
  }

  // === To-Do Details & Notes Modal ===
  const todoDetailsModal = document.getElementById('todoDetailsModal');
  const todoDetailsForm = document.getElementById('todoDetailsForm');
  const todoDetailDoneChk = document.getElementById('todoDetailDoneChk');
  const todoDetailTitleInput = document.getElementById('todoDetailTitleInput');
  const todoDetailCatSelect = document.getElementById('todoDetailCatSelect');
  const todoDetailNotesInput = document.getElementById('todoDetailNotesInput');
  const todoDetailImageInput = document.getElementById('todoDetailImageInput');
  const todoDetailImagesPreview = document.getElementById('todoDetailImagesPreview');
  const todoDetailBulletBtn = document.getElementById('todoDetailBulletBtn');
  const todoDetailDeleteBtn = document.getElementById('todoDetailDeleteBtn');
  const todoDetailScheduleBtn = document.getElementById('todoDetailScheduleBtn');
  const todoDetailCancelBtn = document.getElementById('todoDetailCancelBtn');
  const closeTodoDetailsBtn = document.getElementById('closeTodoDetailsBtn');

  let activeTodoDetailId = null;
  let pendingTodoImages = [];

  function renderTodoDetailImages() {
    if (!todoDetailImagesPreview) return;
    if (!pendingTodoImages.length) {
      todoDetailImagesPreview.classList.add('hidden');
      todoDetailImagesPreview.innerHTML = '';
      return;
    }
    todoDetailImagesPreview.classList.remove('hidden');
    todoDetailImagesPreview.innerHTML = pendingTodoImages.map((src, i) => `
      <div class="relative group w-16 h-16 border border-[#D6D4CC] rounded-sm overflow-hidden bg-[#141413]">
        <img src="${src}" data-todo-img-idx="${i}" class="w-full h-full object-cover cursor-zoom-in" alt="Attachment" />
        <button type="button" data-todo-img-rm="${i}" title="Remove image" class="absolute top-0.5 right-0.5 w-4 h-4 rounded-sm bg-black/75 text-white text-[10px] leading-none flex items-center justify-center">×</button>
      </div>
    `).join('');
    todoDetailImagesPreview.querySelectorAll('[data-todo-img-idx]').forEach(img => {
      img.addEventListener('click', () => {
        if (typeof openLightbox === 'function') openLightbox(pendingTodoImages[Number(img.dataset.todoImgIdx)]);
      });
    });
    todoDetailImagesPreview.querySelectorAll('[data-todo-img-rm]').forEach(btn => {
      btn.addEventListener('click', () => {
        pendingTodoImages.splice(Number(btn.dataset.todoImgRm), 1);
        renderTodoDetailImages();
      });
    });
  }

  function openTodoDetails(id) {
    const item = todos.find(t => t.id === id);
    if (!item || !todoDetailsModal) return;
    activeTodoDetailId = id;
    todoDetailDoneChk.checked = Boolean(item.done);
    todoDetailTitleInput.value = item.title || '';
    todoDetailNotesInput.value = item.notes || '';
    pendingTodoImages = Array.isArray(item.images) ? item.images.slice() : [];
    todoDetailCatSelect.innerHTML = categoriesList.map(c =>
      `<option value="${escapeHtml(c.id)}" ${c.id === item.category ? 'selected' : ''}>${escapeHtml(c.label)}</option>`
    ).join('');
    renderTodoDetailImages();
    todoDetailsModal.classList.remove('hidden');
    todoDetailNotesInput.focus();
  }

  function closeTodoDetails() {
    activeTodoDetailId = null;
    pendingTodoImages = [];
    if (todoDetailsModal) todoDetailsModal.classList.add('hidden');
  }

  if (closeTodoDetailsBtn) closeTodoDetailsBtn.addEventListener('click', closeTodoDetails);
  if (todoDetailCancelBtn) todoDetailCancelBtn.addEventListener('click', closeTodoDetails);
  if (todoDetailsModal) {
    todoDetailsModal.addEventListener('click', e => {
      if (e.target === todoDetailsModal) closeTodoDetails();
    });
  }

  if (todoDetailBulletBtn) {
    todoDetailBulletBtn.addEventListener('click', () => {
      const el = todoDetailNotesInput;
      const start = el.selectionStart || 0;
      const val = el.value;
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;
      if (val.slice(lineStart, lineStart + 2) === '- ') {
        el.value = val.slice(0, lineStart) + val.slice(lineStart + 2);
        el.selectionStart = el.selectionEnd = Math.max(lineStart, start - 2);
      } else {
        el.value = val.slice(0, lineStart) + '- ' + val.slice(lineStart);
        el.selectionStart = el.selectionEnd = start + 2;
      }
      el.focus();
    });
  }

  async function handleTodoImageFiles(fileList) {
    if (typeof compressImageFile !== 'function') return;
    for (const f of Array.from(fileList || [])) {
      if (!f.type || !f.type.startsWith('image/')) continue;
      try {
        const dataUrl = await compressImageFile(f);
        pendingTodoImages.push(dataUrl);
      } catch (err) {
        showToast('Could not attach image');
      }
    }
    renderTodoDetailImages();
  }

  if (todoDetailImageInput) {
    todoDetailImageInput.addEventListener('change', async () => {
      await handleTodoImageFiles(todoDetailImageInput.files);
      todoDetailImageInput.value = '';
    });
  }

  if (todoDetailNotesInput) {
    todoDetailNotesInput.addEventListener('paste', async e => {
      const items = Array.from((e.clipboardData && e.clipboardData.items) || []);
      const imgItems = items.filter(it => it.type && it.type.startsWith('image/'));
      if (!imgItems.length) return;
      e.preventDefault();
      const files = imgItems.map(it => it.getAsFile()).filter(Boolean);
      await handleTodoImageFiles(files);
      showToast('Image attached to To-Do note');
    });
  }

  if (todoDetailsForm) {
    todoDetailsForm.addEventListener('submit', e => {
      e.preventDefault();
      if (!activeTodoDetailId) return;
      const title = todoDetailTitleInput.value.trim();
      if (!title) return;
      const prevT = todos.find(t => t.id === activeTodoDetailId);
      const nowDone = todoDetailDoneChk.checked;
      const shouldAward = Boolean(prevT && !prevT.done && nowDone && !prevT.xpAwarded);
      todos = todos.map(t => t.id === activeTodoDetailId ? {
        ...t,
        title,
        category: todoDetailCatSelect.value || t.category,
        done: nowDone,
        xpAwarded: shouldAward ? true : t.xpAwarded,
        notes: todoDetailNotesInput.value.trim(),
        images: pendingTodoImages.slice()
      } : t);
      if (shouldAward && typeof awardPokeXp === 'function') awardPokeXp(15);
      saveJSON(TODO_KEY, todos);
      renderTodos();
      closeTodoDetails();
      showToast('To-Do details saved');
    });
  }

  if (todoDetailDeleteBtn) {
    todoDetailDeleteBtn.addEventListener('click', () => {
      if (!activeTodoDetailId) return;
      todos = todos.filter(t => t.id !== activeTodoDetailId);
      saveJSON(TODO_KEY, todos);
      renderTodos();
      closeTodoDetails();
      showToast('To-Do deleted');
    });
  }

  if (todoDetailScheduleBtn) {
    todoDetailScheduleBtn.addEventListener('click', () => {
      const title = todoDetailTitleInput.value.trim();
      if (!title) return;
      taskInput.value = title;
      if (taskNotesInput) taskNotesInput.value = todoDetailNotesInput.value.trim();
      setSelectedCategory(todoDetailCatSelect.value || 'focus');
      closeTodoDetails();
      if (viewMode === 'week') setViewMode('day');
      taskInput.focus();
      showToast('Ready in quick-add — adjust time & press Add');
    });
  }
  // Escape closes To-Do Details modal
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && todoDetailsModal && !todoDetailsModal.classList.contains('hidden')) {
      closeTodoDetails();
    }
  });

  // === Global Search (all dates, tasks, notes, to-dos, clips) ===
  const globalSearchModal = document.getElementById('globalSearchModal');
  const globalSearchInput = document.getElementById('globalSearchInput');
  const globalSearchResults = document.getElementById('globalSearchResults');

  function openGlobalSearch() {
    if (!globalSearchModal) return;
    closeToolsPopover();
    globalSearchModal.classList.remove('hidden');
    globalSearchInput.value = '';
    renderGlobalSearchResults('');
    globalSearchInput.focus();
  }
  function closeGlobalSearch() {
    if (globalSearchModal) globalSearchModal.classList.add('hidden');
  }
  function renderGlobalSearchResults(q) {
    const needle = (q || '').trim().toLowerCase();
    if (!needle) {
      globalSearchResults.innerHTML = '<div class="text-[#8A8882]">Type to search all dates, tasks, notes, to-dos, and clipboard items…</div>';
      return;
    }
    const parts = [];
    const entryMatches = [];
    Object.keys(allData).sort().reverse().forEach(dateKey => {
      (allData[dateKey] || []).forEach(e => {
        const hay = `${e.title} ${e.notes || ''} ${e.start} ${e.end} ${getCategory(e.category).label}`.toLowerCase();
        if (hay.includes(needle)) entryMatches.push({ dateKey, e });
      });
    });
    if (entryMatches.length) {
      parts.push('<div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B6963] pt-1">Entries</div>');
      entryMatches.slice(0, 40).forEach(({ dateKey, e }) => {
        const dur = Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start));
        parts.push(`<button type="button" data-jump="entry" data-date="${escapeHtml(dateKey)}" data-start="${escapeHtml(e.start)}" class="w-full text-left px-2.5 py-1.5 border border-[#D6D4CC] hover:border-[#141413] bg-[#F4F3EE] rounded-sm flex items-center gap-2">
          <span class="text-[10px] font-mono-num text-[#6B6963] shrink-0">${escapeHtml(formatDateDisplay(dateKey))} · ${escapeHtml(e.start)}–${escapeHtml(e.end)}</span>
          <span class="truncate text-[#141413]">${escapeHtml(e.title)}</span>
          <span class="ml-auto text-[10px] font-mono-num text-[#6B6963] shrink-0">${formatDuration(dur)}</span>
        </button>`);
      });
    }
    const todoMatches = todos.filter(t => `${t.title} ${t.notes || ''}`.toLowerCase().includes(needle));
    if (todoMatches.length) {
      parts.push('<div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B6963] pt-1">To-Dos</div>');
      todoMatches.slice(0, 20).forEach(t => {
        parts.push(`<button type="button" data-jump="todo" data-id="${escapeHtml(t.id)}" class="w-full text-left px-2.5 py-1.5 border border-[#D6D4CC] hover:border-[#141413] bg-[#F4F3EE] rounded-sm flex items-center gap-2">
          <span class="text-[10px] font-mono-num text-[#6B6963]">${t.done ? '✓' : '○'}</span>
          <span class="truncate text-[#141413]">${escapeHtml(t.title)}</span>
        </button>`);
      });
    }
    const clipMatches = clipboardItems.filter(c => String(c.text || '').toLowerCase().includes(needle));
    if (clipMatches.length) {
      parts.push('<div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B6963] pt-1">Clipboard</div>');
      clipMatches.slice(0, 20).forEach(c => {
        parts.push(`<button type="button" data-jump="clip" class="w-full text-left px-2.5 py-1.5 border border-[#D6D4CC] hover:border-[#141413] bg-[#F4F3EE] rounded-sm truncate text-[#141413]">${escapeHtml(String(c.text).slice(0, 160))}</button>`);
      });
    }
    globalSearchResults.innerHTML = parts.length ? parts.join('') : '<div class="text-[#8A8882]">No matches found.</div>';
  }
  globalSearchInput.addEventListener('input', () => renderGlobalSearchResults(globalSearchInput.value));
  globalSearchResults.addEventListener('click', e => {
    const btn = e.target.closest('[data-jump]');
    if (!btn) return;
    const type = btn.dataset.jump;
    closeGlobalSearch();
    if (type === 'entry') {
      selectedDate = btn.dataset.date;
      setViewMode('day');
      setDaySubView('timeline');
      renderAll();
      const hour = Math.max(0, Math.floor(timeToMinutes(btn.dataset.start) / 60) - 1);
      scrollToHour(hour, true);
    } else if (type === 'todo') {
      setSidebarTab('todo');
      layoutState.panels.workbench = false;
      applyWindowStates();
      saveLayout();
      if (typeof openTodoDetails === 'function') openTodoDetails(btn.dataset.id);
    } else if (type === 'clip') {
      setSidebarTab('clip');
      layoutState.panels.workbench = false;
      applyWindowStates();
      saveLayout();
    }
  });
  document.getElementById('globalSearchBtn').addEventListener('click', openGlobalSearch);
  document.getElementById('closeGlobalSearchBtn').addEventListener('click', closeGlobalSearch);
  globalSearchModal.addEventListener('click', e => { if (e.target === globalSearchModal) closeGlobalSearch(); });

  // === One-Click Gap Fill ===
  function findUnloggedGaps(dateKey) {
    const office = getOfficeHours(dateKey);
    const winStart = office.entry ? timeToMinutes(office.entry) : 8 * 60;
    let winEnd = office.exit ? timeToMinutes(office.exit) : 18 * 60;
    if (winEnd <= winStart) winEnd += 24 * 60;
    winEnd = Math.min(1439, winEnd);
    const entries = (getEntries(dateKey) || []).slice()
      .map(e => ({ s: timeToMinutes(e.start), e: timeToMinutes(e.end) }))
      .filter(x => x.e > x.s)
      .sort((a, b) => a.s - b.s);
    const gaps = [];
    let cursor = winStart;
    entries.forEach(x => {
      if (x.s > cursor) gaps.push({ start: cursor, end: Math.min(x.s, winEnd) });
      cursor = Math.max(cursor, x.e);
    });
    if (cursor < winEnd) gaps.push({ start: cursor, end: winEnd });
    return gaps
      .map(g => ({ ...g, dur: g.end - g.start }))
      .filter(g => g.dur >= 15 && g.start < winEnd)
      .sort((a, b) => b.dur - a.dur);
  }
  document.getElementById('fillGapBtn').addEventListener('click', () => {
    const gaps = findUnloggedGaps(selectedDate);
    if (!gaps.length) {
      showToast('No unlogged gaps of 15m or more');
      return;
    }
    const g = gaps[0];
    startTimeInput.value = minutesToTime(g.start);
    endTimeInput.value = minutesToTime(g.end);
    updateDurationPreview();
    if (layoutState.panels.capture) {
      layoutState.panels.capture = false;
      applyWindowStates();
      saveLayout();
    }
    taskInput.focus();
    showToast(`Gap ${minutesToTime(g.start)}–${minutesToTime(g.end)} ready · type a task`);
  });

  // === Weekly Review Digest ===
  const weeklyReviewModal = document.getElementById('weeklyReviewModal');
  const weeklyReviewText = document.getElementById('weeklyReviewText');
  function buildWeeklyReview() {
    const days = typeof getWeekDates === 'function' ? getWeekDates(selectedDate) : [selectedDate];
    const catTotals = {};
    const lines = [];
    let totalMins = 0;
    let totalEntries = 0;
    lines.push(`# DayLog Weekly Review · ${days[0]} → ${days[days.length - 1]}\n`);
    lines.push('| Day | Logged | Entries | Goal |');
    lines.push('| --- | ---: | ---: | ---: |');
    days.forEach(d => {
      const list = getEntries(d);
      const mins = list.reduce((s, e) => s + Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start)), 0);
      totalMins += mins;
      totalEntries += list.length;
      list.forEach(e => {
        const cat = getCategory(e.category).label;
        catTotals[cat] = (catTotals[cat] || 0) + Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start));
      });
      const pct = Math.round((mins / (dailyGoalHours * 60)) * 100);
      lines.push(`| ${formatDateDisplay(d)} | ${formatDurationClock(mins)} | ${list.length} | ${pct}% |`);
    });
    lines.push(`\n**Total:** ${formatDurationClock(totalMins)} across ${totalEntries} entries (${Math.round(totalMins / (days.length * dailyGoalHours * 60) * 100)}% of weekly goal)\n`);
    lines.push('## By Category');
    Object.entries(catTotals).sort((a, b) => b[1] - a[1]).forEach(([label, mins]) => {
      lines.push(`- ${label}: ${formatDuration(mins)}`);
    });
    return lines.join('\n');
  }
  document.getElementById('weeklyReviewBtn').addEventListener('click', () => {
    weeklyReviewText.value = buildWeeklyReview();
    weeklyReviewModal.classList.remove('hidden');
  });
  document.getElementById('closeWeeklyReviewBtn').addEventListener('click', () => weeklyReviewModal.classList.add('hidden'));
  weeklyReviewModal.addEventListener('click', e => { if (e.target === weeklyReviewModal) weeklyReviewModal.classList.add('hidden'); });
  document.getElementById('copyWeeklyReviewBtn').addEventListener('click', () => copyText(weeklyReviewText.value, 'Weekly review'));
  document.getElementById('downloadWeeklyReviewBtn').addEventListener('click', () => {
    downloadFile(`daylog-week-${selectedDate}.md`, weeklyReviewText.value, 'text/markdown');
    showToast('Weekly review downloaded');
  });

  // === Backup Reminder (7 days) ===
  const lastBackupAt = Number(loadJSON(BACKUP_KEY, 0)) || 0;
  const hasSavedEntries = Object.values(allData).some(list => Array.isArray(list) && list.length > 0);
  if (hasSavedEntries && Date.now() - lastBackupAt > 7 * 86400000) {
    setTimeout(() => showToastAction('No backup in 7+ days — back up your data?', 'Backup now', () => {
      document.getElementById('backupJsonBtn').click();
    }, 7000), 1500);
  }

  // === Dialog Accessibility, Focus Trap & Escape ===
  document.querySelectorAll('.fixed.inset-0.z-50').forEach(modal => {
    if (!modal.hasAttribute('role')) {
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
    }
  });
  let lastModalFocus = null;
  const modalObserver = new MutationObserver(mutations => {
    for (const m of mutations) {
      const el = m.target;
      if (!el.matches || !el.matches('[role="dialog"]')) continue;
      if (!el.classList.contains('hidden')) {
        if (!lastModalFocus) lastModalFocus = document.activeElement;
        const first = el.querySelector('input:not([type="hidden"]), textarea, button');
        if (first && !el.contains(document.activeElement)) first.focus();
      } else if (!document.querySelector('[role="dialog"]:not(.hidden)')) {
        const prev = lastModalFocus;
        lastModalFocus = null;
        if (prev && typeof prev.focus === 'function') prev.focus();
      }
    }
  });
  modalObserver.observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
  document.addEventListener('keydown', e => {
    const openDialog = document.querySelector('[role="dialog"]:not(.hidden)');
    if (!openDialog) return;
    if (e.key === 'Escape') {
      const closable = ['petsModal', 'gamesModal', 'imgLightboxModal', 'restoreModeModal', 'globalSearchModal', 'weeklyReviewModal'];
      closable.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
      return;
    }
    if (e.key === 'Tab') {
      const focusables = [...openDialog.querySelectorAll('button, input, textarea, select, a[href]')]
        .filter(el => !el.disabled && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  const winToggles = [...document.querySelectorAll('.daylog-win-toggle')];
  winToggles.forEach((btn, i) => {
    btn.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); winToggles[(i + 1) % winToggles.length].focus(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); winToggles[(i - 1 + winToggles.length) % winToggles.length].focus(); }
    });
  });
