/* DayLog — Presets, lightbox, images, heatmap, stickies, XP & games */

  // === Mega Features: Presets, Font Scale, Lightbox, Images, Heatmap, Stickies, XP/Shiny, Games, Snapshot ===
  const PRESET_KEY = 'daylog_term_preset_v1';
  const FONT_KEY = 'daylog_font_scale_v1';
  const STICKY_KEY = 'daylog_stickies_v1';
  const POKE_XP_KEY = 'daylog_poke_xp_v1';
  const POKE_SHINY_KEY = 'daylog_poke_shiny_v1';
  const POKE_SHINY_LIST_KEY = 'daylog_poke_shiny_list_v1';

  let termPreset = loadJSON(PRESET_KEY, 'default');
  let fontScale = loadJSON(FONT_KEY, 'md');
  let stickies = loadJSON(STICKY_KEY, []);
  if (!Array.isArray(stickies)) stickies = [];
  let pokeXp = Number(loadJSON(POKE_XP_KEY, 0)) || 0;
  let pokeShinyOn = Boolean(loadJSON(POKE_SHINY_KEY, false));
  const savedShinyList = loadJSON(POKE_SHINY_LIST_KEY, []);
  const pokeShinySet = new Set(Array.isArray(savedShinyList) ? savedShinyList : []);
  window._daylogPokeXp = pokeXp;
  window._daylogPokeShiny = pokeShinyOn;
  window._daylogPokeShinySet = pokeShinySet;
  let pendingEditImages = [];

  function applyTermPreset(p) {
    termPreset = ['default', 'gruvbox', 'dracula', 'cyber'].includes(p) ? p : 'default';
    saveJSON(PRESET_KEY, termPreset);
    if (termPreset === 'default') document.documentElement.removeAttribute('data-preset');
    else document.documentElement.setAttribute('data-preset', termPreset);
    if (typeof syncDisplayControls === 'function') syncDisplayControls();
  }
  function applyFontScale(sz) {
    fontScale = ['sm', 'md', 'lg'].includes(sz) ? sz : 'md';
    saveJSON(FONT_KEY, fontScale);
    document.documentElement.setAttribute('data-font', fontScale);
    if (typeof syncDisplayControls === 'function') syncDisplayControls();
  }
  applyTermPreset(termPreset);
  applyFontScale(fontScale);

  // Pokémon XP & Shiny
  const pokeXpBadge = document.getElementById('pokeXpBadge');
  const pokeXpBarFill = document.getElementById('pokeXpBarFill');
  const shinyToggleBtn = document.getElementById('shinyToggleBtn');
  function getPokeLevel() { return Math.floor(pokeXp / 100) + 1; }
  function syncPokeXpUI() {
    const lv = getPokeLevel();
    const xpInLv = pokeXp % 100;
    window._daylogPokeXp = pokeXp;
    if (pokeXpBadge) pokeXpBadge.textContent = `Team Lv.${lv} · ${xpInLv}/100 XP`;
    if (pokeXpBarFill) pokeXpBarFill.style.width = `${xpInLv}%`;
    if (shinyToggleBtn) {
      shinyToggleBtn.textContent = lv >= 2
        ? (pokeShinyOn ? '✦ All Shiny: On' : '✦ All Shiny: Off')
        : `🔒 Shiny (${100 - xpInLv} XP to Lv.2)`;
      shinyToggleBtn.disabled = lv < 2;
    }
  }
  function toggleIndividualShiny(speciesKey) {
    if (getPokeLevel() < 2) return;
    if (pokeShinyOn) {
      // Switching from All Shiny to individual customization
      pokeShinyOn = false;
      window._daylogPokeShiny = false;
      saveJSON(POKE_SHINY_KEY, false);
      getValidSelectedPets().forEach(k => { if (k !== speciesKey) pokeShinySet.add(k); });
    } else if (pokeShinySet.has(speciesKey)) {
      pokeShinySet.delete(speciesKey);
    } else {
      pokeShinySet.add(speciesKey);
    }
    saveJSON(POKE_SHINY_LIST_KEY, Array.from(pokeShinySet));
    syncPokeXpUI();
    if (petsEnabled) startPets();
    renderPetsPickerGrid();
  }
  function awardPokeXp(amount) {
    const oldLv = getPokeLevel();
    pokeXp += amount;
    window._daylogPokeXp = pokeXp;
    saveJSON(POKE_XP_KEY, pokeXp);
    syncPokeXpUI();
    const newLv = getPokeLevel();
    if (newLv > oldLv) {
      showToast(`🎉 Desk team reached Lv.${newLv}!${newLv === 2 ? ' Shiny mode unlocked!' : ''}`);
      if (typeof renderPetsPickerGrid === 'function' && !petsModal.classList.contains('hidden')) {
        renderPetsPickerGrid();
      }
    }
  }
  if (shinyToggleBtn) {
    shinyToggleBtn.addEventListener('click', () => {
      if (getPokeLevel() < 2) return;
      pokeShinyOn = !pokeShinyOn;
      window._daylogPokeShiny = pokeShinyOn;
      saveJSON(POKE_SHINY_KEY, pokeShinyOn);
      syncPokeXpUI();
      if (petsEnabled) startPets();
      renderPetsPickerGrid();
    });
  }
  syncPokeXpUI();

  // Image Compression & Lightbox
  const imgLightboxModal = document.getElementById('imgLightboxModal');
  const imgLightboxEl = document.getElementById('imgLightboxEl');
  const imgLightboxDownload = document.getElementById('imgLightboxDownload');
  const closeImgLightboxBtn = document.getElementById('closeImgLightboxBtn');

  function openLightbox(src) {
    if (!src) return;
    imgLightboxEl.src = src;
    imgLightboxDownload.href = src;
    imgLightboxModal.classList.remove('hidden');
  }
  closeImgLightboxBtn.addEventListener('click', () => imgLightboxModal.classList.add('hidden'));
  imgLightboxModal.addEventListener('click', e => { if (e.target === imgLightboxModal) imgLightboxModal.classList.add('hidden'); });

  function compressImageFile(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const maxW = 720;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = () => resolve(null);
        img.src = ev.target.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  // Images inside Task Details Modal
  const editNotesImgBtn = document.getElementById('editNotesImgBtn');
  const editNotesImgInput = document.getElementById('editNotesImgInput');
  const editImagesPreview = document.getElementById('editImagesPreview');

  function renderEditImagesPreview() {
    if (!editImagesPreview) return;
    editImagesPreview.classList.toggle('hidden', pendingEditImages.length === 0);
    editImagesPreview.innerHTML = pendingEditImages.map((src, idx) => `
      <div class="relative group">
        <img src="${src}" data-idx="${idx}" class="w-16 h-16 object-cover rounded-sm border border-[#141413] cursor-zoom-in" />
        <button type="button" data-del-img="${idx}" class="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#141413] text-[#F4F3EE] text-[10px] leading-none flex items-center justify-center">×</button>
      </div>
    `).join('');
    editImagesPreview.querySelectorAll('img').forEach(im => im.addEventListener('click', () => openLightbox(im.src)));
    editImagesPreview.querySelectorAll('[data-del-img]').forEach(btn => {
      btn.addEventListener('click', () => {
        pendingEditImages.splice(Number(btn.dataset.delImg), 1);
        renderEditImagesPreview();
      });
    });
  }

  if (editNotesImgBtn && editNotesImgInput) {
    editNotesImgBtn.addEventListener('click', () => editNotesImgInput.click());
    editNotesImgInput.addEventListener('change', async () => {
      for (const f of editNotesImgInput.files) {
        const url = await compressImageFile(f);
        if (url) pendingEditImages.push(url);
      }
      editNotesImgInput.value = '';
      renderEditImagesPreview();
    });
  }
  editNotesInput.addEventListener('paste', async e => {
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (const it of items) {
      if (it.type && it.type.startsWith('image/')) {
        e.preventDefault();
        const url = await compressImageFile(it.getAsFile());
        if (url) { pendingEditImages.push(url); renderEditImagesPreview(); showToast('Image attached to note'); }
      }
    }
  });

  // Images inside Clipboard tab
  const clipImgBtn = document.getElementById('clipImgBtn');
  const clipImgInput = document.getElementById('clipImgInput');
  function addClipboardImage(dataUrl) {
    clipboardItems.unshift({
      id: 'clip_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      text: '',
      image: dataUrl,
      pinned: false,
      createdAt: formatClockTime(new Date(), false)
    });
    saveJSON(CLIPBOARD_KEY, clipboardItems);
    renderClipboard();
    showToast('Image saved to clipboard');
  }
  if (clipImgBtn && clipImgInput) {
    clipImgBtn.addEventListener('click', () => clipImgInput.click());
    clipImgInput.addEventListener('change', async () => {
      for (const f of clipImgInput.files) {
        const url = await compressImageFile(f);
        if (url) addClipboardImage(url);
      }
      clipImgInput.value = '';
    });
  }
  clipInput.addEventListener('paste', async e => {
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (const it of items) {
      if (it.type && it.type.startsWith('image/')) {
        e.preventDefault();
        const url = await compressImageFile(it.getAsFile());
        if (url) addClipboardImage(url);
      }
    }
  });

  // 52-Week Year Heatmap inside Stats Tab
  function renderYearHeatmap(container) {
    if (!container) return;
    const today = new Date();
    const cols = [];
    for (let w = 51; w >= 0; w--) {
      let cells = '';
      for (let d = 6; d >= 0; d--) {
        const dt = new Date(today);
        dt.setDate(today.getDate() - (w * 7 + d));
        const dk = toDateKey(dt);
        const mins = (allData[dk] || []).reduce((sum, e) => sum + Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start)), 0);
        const ch = mins === 0 ? '░' : (mins < 120 ? '▒' : (mins < 300 ? '▓' : '█'));
        const col = mins === 0 ? 'var(--ink-faint)' : 'var(--cat-focus)';
        cells += `<span title="${dk}: ${formatDuration(mins)}" style="color:${col};" class="text-[10px] leading-[10px] select-none">${ch}</span>`;
      }
      cols.push(`<div class="flex flex-col gap-[1px]">${cells}</div>`);
    }
    container.innerHTML = `<div class="flex gap-[1px] font-mono-num">${cols.join('')}</div>`;
  }

  // Floating ASCII Sticky Notes
  const stickyStage = document.getElementById('stickyStage');
  function saveStickies() { saveJSON(STICKY_KEY, stickies); }
  function renderStickies() {
    stickyStage.innerHTML = '';
    stickies.forEach(st => {
      const el = document.createElement('div');
      el.className = 'sticky-note-card pointer-events-auto border border-[#141413] bg-[#FAF9F5] rounded-sm flex flex-col';
      el.style.left = `${st.x}px`;
      el.style.top = `${st.y}px`;
      el.innerHTML = `
        <div class="sticky-handle cursor-move px-2 py-1 border-b border-[#D6D4CC] bg-[#EAE8E1] flex items-center justify-between text-[10px] font-mono-num text-[#141413] select-none">
          <span>+ NOTE +</span>
          <button type="button" class="sticky-del hover:font-bold px-1">×</button>
        </div>
        <textarea class="sticky-body flex-1 w-full p-2 text-xs font-mono-num bg-transparent text-[#141413] focus:outline-none resize-none" placeholder="Write note...">${escapeHtml(st.text || '')}</textarea>
      `;
      const ta = el.querySelector('.sticky-body');
      ta.addEventListener('input', () => { st.text = ta.value; saveStickies(); });
      el.querySelector('.sticky-del').addEventListener('click', () => {
        stickies = stickies.filter(x => x.id !== st.id);
        saveStickies();
        renderStickies();
      });
      const handle = el.querySelector('.sticky-handle');
      handle.addEventListener('pointerdown', e => {
        if (e.target.closest('.sticky-del')) return;
        e.preventDefault();
        handle.setPointerCapture(e.pointerId);
        const ox = e.clientX - st.x;
        const oy = e.clientY - st.y;
        const mv = ev => {
          st.x = Math.max(8, Math.min(window.innerWidth - 230, ev.clientX - ox));
          st.y = Math.max(48, Math.min(window.innerHeight - 120, ev.clientY - oy));
          el.style.left = `${st.x}px`;
          el.style.top = `${st.y}px`;
        };
        const up = () => {
          saveStickies();
          handle.removeEventListener('pointermove', mv);
          handle.removeEventListener('pointerup', up);
        };
        handle.addEventListener('pointermove', mv);
        handle.addEventListener('pointerup', up);
      });
      stickyStage.appendChild(el);
    });
  }
  function createStickyNote(text = '') {
    stickies.push({
      id: 'st_' + Date.now() + '_' + Math.random().toString(36).slice(2, 4),
      text,
      x: Math.max(20, Math.min(window.innerWidth - 250, 80 + stickies.length * 24)),
      y: Math.max(70, Math.min(window.innerHeight - 160, 120 + stickies.length * 20))
    });
    saveStickies();
    renderStickies();
  }
  renderStickies();

  // Day Snapshot PNG Export
  function exportSnapshotPng() {
    const list = getEntries().slice().sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
    const totalMins = list.reduce((sum, e) => sum + Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start)), 0);
    const h = Math.max(300, 150 + list.length * 28);
    const c = document.createElement('canvas');
    c.width = 760;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0B0D12';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, c.width - 28, c.height - 28);
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = '#FBBF24';
    ctx.fillText(`$ DAYLOG SNAPSHOT  ·  ${selectedDate}`, 34, 52);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#4ADE80';
    ctx.fillText(`TOTAL: ${formatDurationClock(totalMins)}  ·  ENTRIES: ${list.length}`, 34, 80);
    ctx.strokeStyle = '#4A556E';
    ctx.beginPath();
    ctx.moveTo(34, 96);
    ctx.lineTo(c.width - 34, 96);
    ctx.stroke();
    ctx.font = '13px monospace';
    if (list.length === 0) {
      ctx.fillStyle = '#A1ACC0';
      ctx.fillText('No entries logged yet today.', 34, 130);
    } else {
      list.forEach((e, i) => {
        const y = 128 + i * 26;
        const dur = formatDuration(Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start)));
        ctx.fillStyle = '#67E8F9';
        ctx.fillText(`${e.start}–${e.end}`, 34, y);
        ctx.fillStyle = '#F2F5FA';
        ctx.fillText(e.title.slice(0, 44), 140, y);
        ctx.fillStyle = '#4ADE80';
        ctx.fillText(dur, c.width - 96, y);
      });
    }
    const a = document.createElement('a');
    a.download = `daylog-${selectedDate}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
    showToast('Snapshot PNG downloaded');
  }
  const snapshotPngBtn = document.getElementById('snapshotPngBtn');
  if (snapshotPngBtn) snapshotPngBtn.addEventListener('click', () => {
    exportDropdown.classList.add('hidden');
    exportSnapshotPng();
  });

  // Terminal Mini-Games (Snake & Typing Test)
  const gamesModal = document.getElementById('gamesModal');
  const closeGamesModalBtn = document.getElementById('closeGamesModalBtn');
  const gameTabSnakeBtn = document.getElementById('gameTabSnakeBtn');
  const gameTabTypingBtn = document.getElementById('gameTabTypingBtn');
  const gameSnakePanel = document.getElementById('gameSnakePanel');
  const gameTypingPanel = document.getElementById('gameTypingPanel');
  const snakeCanvas = document.getElementById('snakeCanvas');
  const snakeScoreEl = document.getElementById('snakeScore');
  const snakeBestEl = document.getElementById('snakeBest');
  const snakeRestartBtn = document.getElementById('snakeRestartBtn');
  let snakeTimer = null, snakeDir = { x: 1, y: 0 }, snakeBody = [], snakeFood = { x: 8, y: 8 }, snakeScore = 0;
  let snakeBest = Number(loadJSON('daylog_snake_best_v1', 0)) || 0;
  if (snakeBestEl) snakeBestEl.textContent = String(snakeBest);

  function stopSnake() { if (snakeTimer) { clearInterval(snakeTimer); snakeTimer = null; } }
  function drawSnake() {
    const ctx = snakeCanvas.getContext('2d');
    const gs = 20;
    ctx.fillStyle = '#0B0D12';
    ctx.fillRect(0, 0, 320, 320);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(snakeFood.x * gs + 2, snakeFood.y * gs + 2, gs - 4, gs - 4);
    snakeBody.forEach((seg, i) => {
      ctx.fillStyle = i === 0 ? '#67E8F9' : '#4ADE80';
      ctx.fillRect(seg.x * gs + 1, seg.y * gs + 1, gs - 2, gs - 2);
    });
  }
  function startSnake() {
    stopSnake();
    snakeBody = [{ x: 6, y: 8 }, { x: 5, y: 8 }, { x: 4, y: 8 }];
    snakeDir = { x: 1, y: 0 };
    snakeFood = { x: Math.floor(Math.random() * 16), y: Math.floor(Math.random() * 16) };
    snakeScore = 0;
    snakeScoreEl.textContent = '0';
    drawSnake();
    snakeTimer = setInterval(() => {
      if (gamesModal.classList.contains('hidden') || gameSnakePanel.classList.contains('hidden')) return;
      const head = { x: (snakeBody[0].x + snakeDir.x + 16) % 16, y: (snakeBody[0].y + snakeDir.y + 16) % 16 };
      if (snakeBody.some(seg => seg.x === head.x && seg.y === head.y)) { startSnake(); return; }
      snakeBody.unshift(head);
      if (head.x === snakeFood.x && head.y === snakeFood.y) {
        snakeScore += 10;
        snakeScoreEl.textContent = String(snakeScore);
        if (snakeScore > snakeBest) { snakeBest = snakeScore; saveJSON('daylog_snake_best_v1', snakeBest); snakeBestEl.textContent = String(snakeBest); }
        snakeFood = { x: Math.floor(Math.random() * 16), y: Math.floor(Math.random() * 16) };
      } else {
        snakeBody.pop();
      }
      drawSnake();
    }, 125);
  }
  snakeRestartBtn.addEventListener('click', startSnake);
  gamesModal.querySelectorAll('[data-snake-dir]').forEach(btn => {
    btn.addEventListener('click', () => {
      const d = btn.dataset.snakeDir;
      if (d === 'up' && snakeDir.y !== 1) snakeDir = { x: 0, y: -1 };
      if (d === 'down' && snakeDir.y !== -1) snakeDir = { x: 0, y: 1 };
      if (d === 'left' && snakeDir.x !== 1) snakeDir = { x: -1, y: 0 };
      if (d === 'right' && snakeDir.x !== -1) snakeDir = { x: 1, y: 0 };
    });
  });
  document.addEventListener('keydown', e => {
    if (gamesModal.classList.contains('hidden') || gameSnakePanel.classList.contains('hidden')) return;
    const k = e.key.toLowerCase();
    if ((k === 'arrowup' || k === 'w') && snakeDir.y !== 1) { snakeDir = { x: 0, y: -1 }; e.preventDefault(); }
    if ((k === 'arrowdown' || k === 's') && snakeDir.y !== -1) { snakeDir = { x: 0, y: 1 }; e.preventDefault(); }
    if ((k === 'arrowleft' || k === 'a') && snakeDir.x !== 1) { snakeDir = { x: -1, y: 0 }; e.preventDefault(); }
    if ((k === 'arrowright' || k === 'd') && snakeDir.x !== -1) { snakeDir = { x: 1, y: 0 }; e.preventDefault(); }
  });

  const TYPING_PROMPTS = [
    'clean code is simple and direct like well written prose',
    'ship small focused improvements every single workday',
    'focus deeply on one task until it is done right',
    'retro terminals make every keystroke feel crisp and fast'
  ];
  const typingQuoteDisplay = document.getElementById('typingQuoteDisplay');
  const typingInput = document.getElementById('typingInput');
  const typingWpm = document.getElementById('typingWpm');
  const typingAcc = document.getElementById('typingAcc');
  const typingNewBtn = document.getElementById('typingNewBtn');
  let typingTarget = TYPING_PROMPTS[0], typingStart = 0;

  function resetTyping() {
    typingTarget = TYPING_PROMPTS[Math.floor(Math.random() * TYPING_PROMPTS.length)];
    typingQuoteDisplay.textContent = typingTarget;
    typingInput.value = '';
    typingStart = 0;
    typingWpm.textContent = '0';
    typingAcc.textContent = '100%';
  }
  typingInput.addEventListener('input', () => {
    if (!typingStart && typingInput.value.length > 0) typingStart = Date.now();
    const val = typingInput.value;
    let correct = 0;
    for (let i = 0; i < val.length; i++) { if (val[i] === typingTarget[i]) correct++; }
    const acc = val.length ? Math.round((correct / val.length) * 100) : 100;
    const mins = Math.max(0.05, (Date.now() - typingStart) / 60000);
    typingWpm.textContent = String(Math.round((correct / 5) / mins));
    typingAcc.textContent = `${acc}%`;
  });
  typingNewBtn.addEventListener('click', () => { resetTyping(); typingInput.focus(); });

  function openGamesModal(tab = 'snake') {
    gamesModal.classList.remove('hidden');
    const isSnake = tab === 'snake';
    gameSnakePanel.classList.toggle('hidden', !isSnake);
    gameTypingPanel.classList.toggle('hidden', isSnake);
    gameTabSnakeBtn.className = isSnake ? 'px-2 py-0.5 text-[11px] font-mono-num font-semibold bg-[#141413] text-[#F4F3EE] rounded-sm' : 'px-2 py-0.5 text-[11px] font-mono-num text-[#575652] border border-[#D6D4CC] rounded-sm';
    gameTabTypingBtn.className = !isSnake ? 'px-2 py-0.5 text-[11px] font-mono-num font-semibold bg-[#141413] text-[#F4F3EE] rounded-sm' : 'px-2 py-0.5 text-[11px] font-mono-num text-[#575652] border border-[#D6D4CC] rounded-sm';
    if (isSnake) startSnake();
    else { stopSnake(); resetTyping(); typingInput.focus(); }
  }
  gameTabSnakeBtn.addEventListener('click', () => openGamesModal('snake'));
  gameTabTypingBtn.addEventListener('click', () => openGamesModal('typing'));
  closeGamesModalBtn.addEventListener('click', () => { stopSnake(); gamesModal.classList.add('hidden'); });
  gamesModal.addEventListener('click', e => { if (e.target === gamesModal) { stopSnake(); gamesModal.classList.add('hidden'); } });

  // Initialize
