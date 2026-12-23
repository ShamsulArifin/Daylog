/* DayLog — Collapsible windows, Tools, Zen, CRT, audio, stats & command palette */

  // === Collapsible Window Tiles, Drawers, Tools Popover, Zen mode ===
  const LAYOUT_KEY = 'daylog_layout_v1';
  const layoutState = {
    panels: { capture: false, timeline: false, glance: false, workbench: false },
    captureMore: false,
    workbenchFilters: false,
    ...(loadJSON(LAYOUT_KEY, {}) || {})
  };
  if (!layoutState.panels || typeof layoutState.panels !== 'object') layoutState.panels = {};
  const panelEls = {
    capture: quickAddWrapper,
    timeline: mainTimelineSection,
    glance: document.getElementById('summaryPanel'),
    workbench: document.getElementById('tasksPanel')
  };
  const panelBtns = {
    capture: document.getElementById('captureCollapseBtn'),
    timeline: document.getElementById('timelineCollapseBtn'),
    glance: document.getElementById('glanceCollapseBtn'),
    workbench: document.getElementById('workbenchCollapseBtn')
  };
  const captureMore = document.getElementById('captureMore');
  const captureMoreBtn = document.getElementById('captureMoreBtn');
  const workbenchFilters = document.getElementById('workbenchFilters');
  const workbenchFilterBtn = document.getElementById('workbenchFilterBtn');
  const toolsMenuBtn = document.getElementById('toolsMenuBtn');
  const toolsPopover = document.getElementById('toolsPopover');
  let maximizedPanel = null;
  let preMaximizePanels = null;
  let lastFocusedWindow = 'timeline';
  const panelNames = { capture: 'Capture', timeline: 'Timeline', glance: 'At a Glance', workbench: 'Workbench' };

  function saveLayout() {
    saveJSON(LAYOUT_KEY, layoutState);
  }

  function updateWindowStatuses() {
    const entries = getEntries();
    const total = entries.reduce((s, e) => s + Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start)), 0);
    const dur = formatDuration(total);
    const captureStatus = document.getElementById('captureStatus');
    if (captureStatus) captureStatus.textContent = entries.length ? `${dur} · ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}` : 'Ready to log';
    const timelineStatus = document.getElementById('timelineStatus');
    if (timelineStatus) timelineStatus.textContent = entries.length ? `${dur} logged` : '';
    const glanceStatus = document.getElementById('glanceStatus');
    if (glanceStatus) glanceStatus.textContent = `${totalTimeDisplay.textContent} · ${goalProgressText.textContent}`;
    const workbenchStatus = document.getElementById('workbenchStatus');
    if (workbenchStatus) workbenchStatus.textContent = `${todos.length} to-dos · ${clipboardItems.length} clips`;
  }

  function applyWindowStates() {
    Object.keys(panelEls).forEach(key => {
      const collapsed = Boolean(layoutState.panels[key]);
      panelEls[key].classList.toggle('win-collapsed', collapsed);
      const btn = panelBtns[key];
      if (btn) {
        btn.textContent = collapsed ? '+' : '−';
        btn.setAttribute('aria-expanded', String(!collapsed));
        btn.setAttribute('aria-label', `${collapsed ? 'Expand' : 'Collapse'} ${panelNames[key]}`);
        btn.title = `${collapsed ? 'Expand' : 'Collapse'} ${panelNames[key]}`;
      }
    });
    captureMore.classList.toggle('hidden', !layoutState.captureMore);
    captureMoreBtn.textContent = layoutState.captureMore ? 'More ▴' : 'More ▾';
    captureMoreBtn.setAttribute('aria-expanded', String(layoutState.captureMore));
    workbenchFilters.classList.toggle('hidden', !layoutState.workbenchFilters);
    workbenchFilterBtn.textContent = layoutState.workbenchFilters ? 'Filter ▴' : 'Filter ▾';
    workbenchFilterBtn.setAttribute('aria-expanded', String(layoutState.workbenchFilters));
    document.body.setAttribute('data-maximize', maximizedPanel || '');
    document.querySelectorAll('.daylog-win-max').forEach(btn => {
      const active = maximizedPanel === btn.dataset.maximize;
      btn.textContent = active ? '❐' : '□';
      const name = panelNames[btn.dataset.maximize] || btn.dataset.maximize;
      btn.setAttribute('aria-label', active ? 'Restore windows' : `Maximize ${name}`);
      btn.title = active ? 'Restore windows' : `Maximize ${name}`;
    });
    updateWindowStatuses();
  }

  function toggleWindow(key) {
    if (maximizedPanel) {
      maximizedPanel = null;
      if (preMaximizePanels) layoutState.panels = preMaximizePanels;
      preMaximizePanels = null;
    }
    layoutState.panels[key] = !layoutState.panels[key];
    applyWindowStates();
    saveLayout();
  }

  function toggleMaximize(key) {
    if (maximizedPanel === key) {
      maximizedPanel = null;
      if (preMaximizePanels) layoutState.panels = preMaximizePanels;
      preMaximizePanels = null;
    } else {
      if (!maximizedPanel) preMaximizePanels = { ...layoutState.panels };
      else layoutState.panels = { ...preMaximizePanels };
      maximizedPanel = key;
      Object.keys(layoutState.panels).forEach(k => { layoutState.panels[k] = k !== key; });
    }
    applyWindowStates();
    saveLayout();
  }

  function resetLayout() {
    maximizedPanel = null;
    preMaximizePanels = null;
    layoutState.panels = { capture: false, timeline: false, glance: false, workbench: false };
    layoutState.captureMore = false;
    layoutState.workbenchFilters = false;
    applyWindowStates();
    saveLayout();
    showToast('Window layout reset');
  }

  const windowByPanelId = {
    quickAddWrapper: 'capture',
    mainTimelineSection: 'timeline',
    summaryPanel: 'glance',
    tasksPanel: 'workbench'
  };
  document.addEventListener('pointerdown', e => {
    const panel = e.target.closest('.daylog-panel');
    if (!panel) return;
    const key = windowByPanelId[panel.id];
    if (!key) return;
    lastFocusedWindow = key;
    document.querySelectorAll('.daylog-panel.win-focused').forEach(el => el.classList.remove('win-focused'));
    panel.classList.add('win-focused');
  });

  Object.keys(panelBtns).forEach(key => {
    if (panelBtns[key]) panelBtns[key].addEventListener('click', () => toggleWindow(key));
  });
  document.querySelectorAll('.daylog-win-max').forEach(btn => {
    btn.addEventListener('click', () => toggleMaximize(btn.dataset.maximize));
  });

  function syncDisplayControls() {
    document.querySelectorAll('#toolsPopover .preset-btn').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.preset === termPreset);
    });
    document.querySelectorAll('#toolsPopover .font-btn').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.font === fontScale);
    });
  }
  document.querySelectorAll('#toolsPopover .preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyTermPreset(btn.dataset.preset);
      syncDisplayControls();
      showToast(`Terminal palette: ${btn.dataset.preset}`);
    });
  });
  document.querySelectorAll('#toolsPopover .font-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyFontScale(btn.dataset.font);
      syncDisplayControls();
      showToast(`Text size: ${btn.dataset.font}`);
    });
  });
  const toolsStickyBtn = document.getElementById('toolsStickyBtn');
  if (toolsStickyBtn) toolsStickyBtn.addEventListener('click', () => createStickyNote('Quick note...'));
  captureMoreBtn.addEventListener('click', () => {
    layoutState.captureMore = !layoutState.captureMore;
    applyWindowStates();
    saveLayout();
  });
  workbenchFilterBtn.addEventListener('click', () => {
    layoutState.workbenchFilters = !layoutState.workbenchFilters;
    applyWindowStates();
    saveLayout();
  });

  function closeToolsPopover() {
    toolsPopover.classList.add('hidden');
    toolsMenuBtn.setAttribute('aria-expanded', 'false');
    exportDropdown.classList.add('hidden');
  }

  toolsMenuBtn.addEventListener('click', e => {
    e.stopPropagation();
    const willOpen = toolsPopover.classList.contains('hidden');
    toolsPopover.classList.toggle('hidden', !willOpen);
    toolsMenuBtn.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) syncDisplayControls();
    if (!willOpen) exportDropdown.classList.add('hidden');
  });
  toolsPopover.addEventListener('click', e => {
    if (e.target.closest('#exportMenuBtn') || e.target.closest('#exportDropdown')) return;
    closeToolsPopover();
  });
  exportDropdown.addEventListener('click', e => {
    if (e.target.closest('button')) closeToolsPopover();
  });
  document.addEventListener('click', e => {
    if (!toolsPopover.classList.contains('hidden') && !e.target.closest('#toolsPopover') && !e.target.closest('#toolsMenuBtn')) {
      closeToolsPopover();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !toolsPopover.classList.contains('hidden')) closeToolsPopover();
  });

  zenModeBtn.addEventListener('click', () => {
    zenMode = !zenMode;
    if (zenMode) {
      if (!maximizedPanel) preMaximizePanels = { ...layoutState.panels };
      maximizedPanel = null;
      layoutState.panels.timeline = false;
      applyWindowStates();
      saveLayout();
    }
    document.body.classList.toggle('zen-active', zenMode);
    zenModeBtn.textContent = zenMode ? 'Exit Zen' : 'Zen';
    zenModeBtn.className = zenMode
      ? 'text-[11px] font-mono-num bg-[#141413] text-[#F4F3EE] border border-[#141413] px-1.5 py-0.5 rounded-sm transition-colors'
      : 'text-[11px] font-mono-num text-[#575652] hover:text-[#141413] border border-[#D6D4CC] hover:border-[#141413] px-1.5 py-0.5 rounded-sm transition-colors';
    closeToolsPopover();
  });

  applyWindowStates();

  // === Feature 1: CRT Intensity Toggle ===
  const CRT_KEY = 'daylog_crt_v1';
  const CRT_MODES = ['classic', 'low', 'off'];
  const crtToggleBtn = document.getElementById('crtToggleBtn');
  const crtLabel = document.getElementById('crtLabel');
  let crtMode = loadJSON(CRT_KEY, 'classic');
  if (!CRT_MODES.includes(crtMode)) crtMode = 'classic';

  function applyCrtMode(mode) {
    crtMode = CRT_MODES.includes(mode) ? mode : 'classic';
    document.documentElement.setAttribute('data-crt', crtMode);
    if (crtLabel) crtLabel.textContent = crtMode === 'classic' ? 'CRT' : (crtMode === 'low' ? 'CRT:Low' : 'CRT:Off');
    if (crtToggleBtn) crtToggleBtn.title = `CRT screen effect: ${crtMode} (click to cycle)`;
  }
  applyCrtMode(crtMode);
  if (crtToggleBtn) {
    crtToggleBtn.addEventListener('click', () => {
      const next = CRT_MODES[(CRT_MODES.indexOf(crtMode) + 1) % CRT_MODES.length];
      saveJSON(CRT_KEY, next);
      applyCrtMode(next);
      showToast(`CRT effect: ${next}`);
    });
  }

  // === Feature 2: Ambient Focus Audio (Web Audio API synthesizer) ===
  const audioToggleBtn = document.getElementById('audioToggleBtn');
  const audioOffIcon = document.getElementById('audioOffIcon');
  const audioOnIcon = document.getElementById('audioOnIcon');
  const audioLabel = document.getElementById('audioLabel');
  const AUDIO_MODES = ['off', 'lofi', 'rain'];
  let audioMode = 'off';
  let audioCtx = null;
  let audioNodes = [];
  let audioGain = null;

  function stopAmbientAudio() {
    audioNodes.forEach(n => {
      try { if (n.stop) n.stop(); } catch (e) {}
      try { if (n.disconnect) n.disconnect(); } catch (e) {}
    });
    audioNodes = [];
  }

  function setAmbientAudio(mode) {
    audioMode = AUDIO_MODES.includes(mode) ? mode : 'off';
    stopAmbientAudio();
    const active = audioMode !== 'off';
    if (audioOffIcon) audioOffIcon.classList.toggle('hidden', active);
    if (audioOnIcon) audioOnIcon.classList.toggle('hidden', !active);
    if (audioLabel) audioLabel.textContent = active ? (audioMode === 'lofi' ? 'Lo-Fi' : 'Rain') : 'Audio';
    if (audioToggleBtn) {
      audioToggleBtn.className = active
        ? 'px-2 py-1 text-[#F4F3EE] bg-[#141413] border border-[#141413] rounded-sm transition-colors flex items-center gap-1 text-[11px] font-mono-num'
        : 'px-2 py-1 text-[#575652] bg-[#FAF9F5] border border-[#D6D4CC] hover:border-[#141413] hover:text-[#141413] rounded-sm transition-colors flex items-center gap-1 text-[11px] font-mono-num';
    }
    if (!active) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { showToast('Audio not supported in this browser'); return; }
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (!audioGain) {
        audioGain = audioCtx.createGain();
        audioGain.gain.value = 0.2;
        audioGain.connect(audioCtx.destination);
      }
      if (audioMode === 'lofi') {
        // Warm soft ambient chord pad (C major 9 drone)
        const freqs = [130.81, 196.0, 246.94, 293.66];
        const lp = audioCtx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 540;
        lp.Q.value = 0.8;
        lp.connect(audioGain);
        audioNodes.push(lp);
        freqs.forEach((f, idx) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          osc.detune.value = (idx - 1.5) * 4;
          g.gain.value = 0.14;
          osc.connect(g);
          g.connect(lp);
          osc.start();
          audioNodes.push(osc, g);
        });
        // Gentle slow breathing filter LFO
        const lfo = audioCtx.createOscillator();
        const lfoGain = audioCtx.createGain();
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 180;
        lfo.connect(lfoGain);
        lfoGain.connect(lp.frequency);
        lfo.start();
        audioNodes.push(lfo, lfoGain);
      } else {
        // Calming distant rain: soft pink noise + dual warm low-pass filters + gentle swell
        const sr = audioCtx.sampleRate;
        const buf = audioCtx.createBuffer(1, sr * 5, sr);
        const data = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < data.length; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + w * 0.099046;
          b1 = 0.96300 * b1 + w * 0.2965164;
          b2 = 0.57000 * b2 + w * 1.0526913;
          data[i] = (b0 + b1 + b2 + w * 0.1848) * 0.055;
        }
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const lp1 = audioCtx.createBiquadFilter();
        lp1.type = 'lowpass';
        lp1.frequency.value = 680;
        lp1.Q.value = 0.5;
        const lp2 = audioCtx.createBiquadFilter();
        lp2.type = 'lowpass';
        lp2.frequency.value = 460;
        lp2.Q.value = 0.45;
        const rainVol = audioCtx.createGain();
        rainVol.gain.value = 0.72;
        const swellLfo = audioCtx.createOscillator();
        const swellDepth = audioCtx.createGain();
        swellLfo.frequency.value = 0.08;
        swellDepth.gain.value = 0.12;
        swellLfo.connect(swellDepth);
        swellDepth.connect(rainVol.gain);
        src.connect(lp1);
        lp1.connect(lp2);
        lp2.connect(rainVol);
        rainVol.connect(audioGain);
        src.start();
        swellLfo.start();
        audioNodes.push(src, lp1, lp2, rainVol, swellLfo, swellDepth);
      }
    } catch (err) {
      showToast('Could not start audio');
    }
  }

  if (audioToggleBtn) {
    audioToggleBtn.addEventListener('click', () => {
      const next = AUDIO_MODES[(AUDIO_MODES.indexOf(audioMode) + 1) % AUDIO_MODES.length];
      setAmbientAudio(next);
      showToast(next === 'off' ? 'Ambient audio: Off' : `Ambient audio: ${next === 'lofi' ? 'Warm Lo-Fi Pad' : 'Soft Rain'}`);
    });
  }

  // === Feature 3: ASCII Analytics Tab ===
  function asciiBar(ratio, width = 14) {
    const clamped = Math.max(0, Math.min(1, ratio || 0));
    const filled = Math.round(clamped * width);
    return '█'.repeat(filled) + '░'.repeat(Math.max(0, width - filled));
  }

  function renderAsciiStats() {
    const days = [];
    const base = new Date();
    let weekTotal = 0;
    let activeDays = 0;
    let maxDay = 1;
    const catMins = {};
    let inSum = 0, inCnt = 0, outSum = 0, outCnt = 0;

    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const dk = toDateKey(d);
      const list = allData[dk] || [];
      let mins = 0;
      for (const e of list) {
        const dur = Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start));
        mins += dur;
        const cid = getCategory(e.category).id;
        catMins[cid] = (catMins[cid] || 0) + dur;
      }
      const oh = officeHoursData[dk];
      if (oh && oh.entry) { inSum += timeToMinutes(oh.entry); inCnt++; }
      if (oh && oh.exit) { outSum += timeToMinutes(oh.exit); outCnt++; }
      weekTotal += mins;
      if (mins > 0) activeDays++;
      if (mins > maxDay) maxDay = mins;
      days.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), mins });
    }

    const avgDaily = activeDays ? Math.round(weekTotal / activeDays) : 0;
    let streak = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const list = allData[toDateKey(d)] || [];
      if (list.length > 0) streak++;
      else if (i > 0) break;
    }
    const avgIn = inCnt ? formatHHMMDisplay(minutesToTime(Math.round(inSum / inCnt))) : '--:--';
    const avgOut = outCnt ? formatHHMMDisplay(minutesToTime(Math.round(outSum / outCnt))) : '--:--';

    const dayRows = days.map(d => `
      <div class="flex items-center justify-between gap-2">
        <span class="w-8 text-[#6B6963]">${escapeHtml(d.label)}</span>
        <span class="tracking-tight text-[#141413] flex-1 overflow-hidden">${asciiBar(d.mins / maxDay, 16)}</span>
        <span class="w-14 text-right text-[#575652]">${formatDuration(d.mins)}</span>
      </div>
    `).join('');

    const catEntries = Object.entries(catMins).sort((a, b) => b[1] - a[1]);
    const catRows = catEntries.length
      ? catEntries.map(([cid, mins]) => {
          const cat = getCategory(cid);
          const pct = weekTotal ? Math.round((mins / weekTotal) * 100) : 0;
          return `
            <div class="flex items-center justify-between gap-2">
              <span class="w-16 truncate" style="color: ${cat.hex};">${escapeHtml(cat.label)}</span>
              <span class="tracking-tight flex-1 overflow-hidden" style="color: ${cat.hex};">${asciiBar(mins / Math.max(1, weekTotal), 12)}</span>
              <span class="w-10 text-right text-[#575652]">${pct}%</span>
            </div>
          `;
        }).join('')
      : '<div class="text-[#8A8882]">No entries in the last 7 days.</div>';

    sidebarStatsPanel.innerHTML = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <div class="border border-[#D6D4CC] bg-[#F4F3EE] p-2 rounded-sm">
          <div class="text-[10px] text-[#6B6963] uppercase">7D Total</div>
          <div class="text-sm font-semibold text-[#141413]">${formatDurationClock(weekTotal)}</div>
        </div>
        <div class="border border-[#D6D4CC] bg-[#F4F3EE] p-2 rounded-sm">
          <div class="text-[10px] text-[#6B6963] uppercase">Avg / Day</div>
          <div class="text-sm font-semibold text-[#141413]">${formatDurationClock(avgDaily)}</div>
        </div>
        <div class="border border-[#D6D4CC] bg-[#F4F3EE] p-2 rounded-sm">
          <div class="text-[10px] text-[#6B6963] uppercase">Streak</div>
          <div class="text-sm font-semibold text-[#141413]">${streak}d</div>
        </div>
        <div class="border border-[#D6D4CC] bg-[#F4F3EE] p-2 rounded-sm">
          <div class="text-[10px] text-[#6B6963] uppercase">Avg In/Out</div>
          <div class="text-[11px] font-semibold text-[#141413] truncate">${avgIn} · ${avgOut}</div>
        </div>
      </div>
      <div class="border border-[#D6D4CC] bg-[#F4F3EE] p-2.5 rounded-sm space-y-1">
        <div class="text-[10px] uppercase tracking-wider text-[#6B6963] mb-1">[ LAST 7 DAYS ]</div>
        ${dayRows}
      </div>
      <div class="border border-[#D6D4CC] bg-[#F4F3EE] p-2.5 rounded-sm space-y-1">
        <div class="text-[10px] uppercase tracking-wider text-[#6B6963] mb-1">[ CATEGORIES ]</div>
        ${catRows}
      </div>
      <div class="border border-[#D6D4CC] bg-[#F4F3EE] p-2.5 rounded-sm space-y-1.5">
        <div class="flex items-center justify-between">
          <span class="text-[10px] uppercase tracking-wider text-[#6B6963]">[ 52-WEEK HEATMAP ]</span>
          <span class="text-[10px] text-[#6B6963]">Less ░▒▓█ More</span>
        </div>
        <div id="yearHeatmapBox" class="overflow-x-auto timeline-scroll pb-1"></div>
      </div>
      <div class="flex flex-wrap gap-1.5 pt-1">
        <button type="button" id="statsOpenSnakeBtn" class="px-2 py-1 text-[10px] font-mono-num border border-[#141413] bg-[#F4F3EE] hover:bg-[#141413] hover:text-[#F4F3EE] rounded-sm">Play Snake</button>
        <button type="button" id="statsOpenTypingBtn" class="px-2 py-1 text-[10px] font-mono-num border border-[#141413] bg-[#F4F3EE] hover:bg-[#141413] hover:text-[#F4F3EE] rounded-sm">Typing Test</button>
        <button type="button" id="statsAddStickyBtn" class="px-2 py-1 text-[10px] font-mono-num border border-[#141413] bg-[#F4F3EE] hover:bg-[#141413] hover:text-[#F4F3EE] rounded-sm">+ Sticky Note</button>
        <button type="button" id="statsSnapshotBtn" class="px-2 py-1 text-[10px] font-mono-num border border-[#141413] bg-[#F4F3EE] hover:bg-[#141413] hover:text-[#F4F3EE] rounded-sm">Snapshot PNG</button>
      </div>
    `;
    renderYearHeatmap(document.getElementById('yearHeatmapBox'));
    document.getElementById('statsOpenSnakeBtn').addEventListener('click', () => openGamesModal('snake'));
    document.getElementById('statsOpenTypingBtn').addEventListener('click', () => openGamesModal('typing'));
    document.getElementById('statsAddStickyBtn').addEventListener('click', () => createStickyNote('Quick note...'));
    document.getElementById('statsSnapshotBtn').addEventListener('click', exportSnapshotPng);
  }

  sidebarTabStatsBtn.addEventListener('click', () => setSidebarTab('stats'));

  // === Feature 4: Built-in Command Palette (Ctrl+K) ===
  const cmdPaletteBtn = document.getElementById('cmdPaletteBtn');
  const cmdPaletteModal = document.getElementById('cmdPaletteModal');
  const closeCmdPaletteBtn = document.getElementById('closeCmdPaletteBtn');
  const cmdPaletteForm = document.getElementById('cmdPaletteForm');
  const cmdPaletteInput = document.getElementById('cmdPaletteInput');
  const cmdPaletteOutput = document.getElementById('cmdPaletteOutput');

  function writeCmdOut(msg) {
    const line = document.createElement('div');
    line.textContent = msg;
    cmdPaletteOutput.prepend(line);
  }

  function openCmdPalette() {
    cmdPaletteModal.classList.remove('hidden');
    if (!cmdPaletteOutput.children.length) {
      writeCmdOut('Type "help" for available commands.');
    }
    cmdPaletteInput.value = '';
    cmdPaletteInput.focus();
  }

  function closeCmdPalette() {
    cmdPaletteModal.classList.add('hidden');
  }

  function parseDurMins(tok) {
    const m = String(tok).match(/^(\d+)([mh])$/i);
    if (!m) return null;
    return m[2].toLowerCase() === 'h' ? parseInt(m[1], 10) * 60 : parseInt(m[1], 10);
  }

  function runShellCommand(raw) {
    const line = (raw || '').trim();
    if (!line) return;
    writeCmdOut(`$ ${line}`);
    const parts = line.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ');

    if (cmd === 'help') {
      writeCmdOut('log <task> <dur>  |  in <HH:MM|now>  |  out <HH:MM|now>  |  todo <task>');
      writeCmdOut('clip <text>  |  theme <term|dark|sepia|light>  |  crt <classic|low|off>');
      writeCmdOut('audio <off|lofi|rain>  |  tab <tasks|todo|clip|stats>  |  zen  |  pets <on|off>');
    } else if (cmd === 'log' && parts.length >= 2) {
      const lastDur = parseDurMins(parts[parts.length - 1]);
      const dur = lastDur || 30;
      const title = (lastDur ? parts.slice(1, -1) : parts.slice(1)).join(' ').trim();
      if (!title) { writeCmdOut('! Usage: log <task> <30m|1h>'); return; }
      const endM = Math.min(23 * 60 + 59, timeToMinutes(getCurrentHHMM()));
      const startM = Math.max(0, endM - dur);
      saveUndoSnapshot();
      const list = getEntries().slice();
      list.push({
        id: 'e_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        title,
        category: selectedCategory || categoriesList[0].id,
        start: minutesToTime(startM),
        end: minutesToTime(endM),
        notes: ''
      });
      setEntries(list);
      if (typeof awardPokeXp === 'function') awardPokeXp(25);
      syncSmartDefaultTimes();
      renderAll();
      if (sidebarTab === 'stats') renderAsciiStats();
      writeCmdOut(`✓ Logged "${title}" (${formatDuration(dur)})`);
    } else if ((cmd === 'in' || cmd === 'out')) {
      const val = (!arg || arg === 'now') ? getCurrentHHMM() : (/^\d{2}:\d{2}$/.test(arg) ? arg : null);
      if (!val) { writeCmdOut(`! Usage: ${cmd} now OR ${cmd} HH:MM`); return; }
      const cur = getOfficeHours();
      officeHoursData[selectedDate] = { ...cur, [cmd === 'in' ? 'entry' : 'exit']: val };
      saveJSON(OFFICE_HOURS_KEY, officeHoursData);
      renderOfficeHours();
      if (sidebarTab === 'stats') renderAsciiStats();
      writeCmdOut(`✓ Office ${cmd} set to ${formatHHMMDisplay(val)}`);
    } else if (cmd === 'todo' && arg) {
      todos.push({ id: 'todo_' + Date.now(), title: arg, category: selectedCategory || 'focus', done: false });
      saveJSON(TODO_KEY, todos);
      renderTodos();
      writeCmdOut(`✓ Added To-Do: "${arg}"`);
    } else if (cmd === 'clip' && arg) {
      addClipboardItem(arg);
      writeCmdOut(`✓ Saved to Clipboard`);
    } else if (cmd === 'theme' && ['terminal', 'term', 'dark', 'sepia', 'light'].includes(arg.toLowerCase())) {
      const t = arg.toLowerCase() === 'term' ? 'terminal' : arg.toLowerCase();
      currentTheme = t;
      saveJSON(THEME_KEY, currentTheme);
      applyTheme(currentTheme);
      rebuildCategoriesMap();
      renderCategoryControls();
      renderAll();
      writeCmdOut(`✓ Theme switched to ${t}`);
    } else if (cmd === 'crt' && CRT_MODES.includes(arg.toLowerCase())) {
      saveJSON(CRT_KEY, arg.toLowerCase());
      applyCrtMode(arg.toLowerCase());
      writeCmdOut(`✓ CRT effect: ${arg.toLowerCase()}`);
    } else if (cmd === 'audio' && AUDIO_MODES.includes(arg.toLowerCase())) {
      setAmbientAudio(arg.toLowerCase());
      writeCmdOut(`✓ Ambient audio: ${arg.toLowerCase()}`);
    } else if (cmd === 'tab' && ['tasks', 'todo', 'clip', 'stats'].includes(arg.toLowerCase())) {
      setSidebarTab(arg.toLowerCase());
      writeCmdOut(`✓ Opened tab: ${arg.toLowerCase()}`);
      closeCmdPalette();
    } else if (cmd === 'zen') {
      zenModeBtn.click();
      writeCmdOut(`✓ Zen mode toggled`);
      closeCmdPalette();
    } else if (cmd === 'pets' && ['on', 'off'].includes(arg.toLowerCase())) {
      const target = arg.toLowerCase() === 'on';
      if (petsEnabled !== target) petsToggleBtn.click();
      writeCmdOut(`✓ Pets: ${arg.toLowerCase()}`);
    } else if (cmd === 'now') {
      scrollToNowBtn.click();
      writeCmdOut(`✓ Jumped to current time`);
      closeCmdPalette();
    } else if (cmd === 'play' && ['snake', 'typing'].includes(arg.toLowerCase())) {
      openGamesModal(arg.toLowerCase());
      writeCmdOut(`✓ Launched ${arg.toLowerCase()}`);
      closeCmdPalette();
    } else if (cmd === 'sticky') {
      createStickyNote(arg || 'Pinned note...');
      writeCmdOut(`✓ Added floating sticky note`);
      closeCmdPalette();
    } else if (cmd === 'preset' && ['default', 'gruvbox', 'dracula', 'cyber'].includes(arg.toLowerCase())) {
      applyTermPreset(arg.toLowerCase());
      writeCmdOut(`✓ Preset: ${arg.toLowerCase()}`);
    } else if (cmd === 'font' && ['sm', 'md', 'lg'].includes(arg.toLowerCase())) {
      applyFontScale(arg.toLowerCase());
      writeCmdOut(`✓ Font size: ${arg.toLowerCase()}`);
    } else if (cmd === 'snapshot') {
      exportSnapshotPng();
      writeCmdOut(`✓ Downloaded Snapshot PNG`);
    } else {
      writeCmdOut(`! Unknown command: "${cmd}". Try "help".`);
    }
  }

  if (cmdPaletteBtn) cmdPaletteBtn.addEventListener('click', openCmdPalette);
  if (closeCmdPaletteBtn) closeCmdPaletteBtn.addEventListener('click', closeCmdPalette);
  if (cmdPaletteModal) {
    cmdPaletteModal.addEventListener('click', e => { if (e.target === cmdPaletteModal) closeCmdPalette(); });
    cmdPaletteModal.querySelectorAll('[data-cmd-fill]').forEach(btn => {
      btn.addEventListener('click', () => {
        cmdPaletteInput.value = btn.dataset.cmdFill;
        cmdPaletteInput.focus();
      });
    });
  }
  if (cmdPaletteForm) {
    cmdPaletteForm.addEventListener('submit', e => {
      e.preventDefault();
      const val = cmdPaletteInput.value;
      cmdPaletteInput.value = '';
      runShellCommand(val);
    });
  }
