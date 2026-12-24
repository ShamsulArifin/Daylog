/* DayLog — Pet RPG: capture, wild encounters, player level, Pokébox, Pokédex, evolution & auto-battle */

  const PET_ROSTER_KEY = 'daylog_pet_roster_v1';
  const PET_UNLOCKED_KEY = 'daylog_pet_unlocked_v1';
  const PET_SEEN_KEY = 'daylog_pet_seen_v1';
  const PET_BALLS_KEY = 'daylog_pet_balls_v1';
  const PET_TRAINEE_KEY = 'daylog_pet_trainee_v1';
  const PET_ENCOUNTERS_KEY = 'daylog_pet_encounters_v1';
  const PET_CAPTURES_KEY = 'daylog_pet_captures_v1';
  const PET_BALL_XP_KEY = 'daylog_pet_ball_xp_v1';
  const PET_AUTO_BATTLE_KEY = 'daylog_pet_autobattle_v1';
  const PET_LAST_ENCOUNTER_KEY = 'daylog_pet_last_encounter_v1';
  const BOX_BASE = 6;
  const BOX_PER_LEVEL = 2;
  const DESK_LIMIT = 3;
  const ENCOUNTER_INTERVAL_MS = 15 * 60 * 1000;
  const AUTO_BATTLE_INTERVAL_MS = 25 * 1000;
  const SHINY_CHANCE = 0.08;

  let petRoster = loadJSON(PET_ROSTER_KEY, {}) || {};
  let unlockedPetKeys = loadJSON(PET_UNLOCKED_KEY, null);
  if (!Array.isArray(unlockedPetKeys) || !unlockedPetKeys.length) unlockedPetKeys = [...DEFAULT_PET_KEYS];
  let seenPetKeys = new Set(Array.isArray(loadJSON(PET_SEEN_KEY, [])) ? loadJSON(PET_SEEN_KEY, []) : []);
  let pokeballs = { poke: 3, great: 0, ultra: 0, ...(loadJSON(PET_BALLS_KEY, {}) || {}) };
  let trainingKey = loadJSON(PET_TRAINEE_KEY, null);
  let encounterCount = Number(loadJSON(PET_ENCOUNTERS_KEY, 0)) || 0;
  let captureCount = Number(loadJSON(PET_CAPTURES_KEY, 0)) || 0;
  let ballXpProgress = Number(loadJSON(PET_BALL_XP_KEY, 0)) || 0;
  let autoBattleEnabled = Boolean(loadJSON(PET_AUTO_BATTLE_KEY, false));
  let lastEncounterAt = Number(loadJSON(PET_LAST_ENCOUNTER_KEY, 0)) || 0;
  let currentWild = null;
  let wildDismissTimer = null;
  let battleActive = false;
  let battleTimer = null;
  let autoBattleLoop = null;
  let petFilter = 'all';
  let pendingEvolveKey = null;
  let captureBusy = false;

  // Ensure starters exist in the roster
  unlockedPetKeys.forEach(k => {
    if (!petRoster[k]) petRoster[k] = { xp: 0, shiny: false, caughtAt: Date.now(), battlesWon: 0 };
    seenPetKeys.add(k);
  });
  if (trainingKey && !petRoster[trainingKey]) trainingKey = null;

  const wildEncounterCard = document.getElementById('wildEncounterCard');
  const wildSprite = document.getElementById('wildSprite');
  const wildName = document.getElementById('wildName');
  const wildLevel = document.getElementById('wildLevel');
  const wildHpFill = document.getElementById('wildHpFill');
  const wildHint = document.getElementById('wildHint');
  const battlePanel = document.getElementById('petBattlePanel');
  const battleLogEl = document.getElementById('battleLog');
  const petEvolveModal = document.getElementById('petEvolveModal');
  const petEvolveChoices = document.getElementById('petEvolveChoices');
  const petAutoBattleChk = document.getElementById('petAutoBattleChk');
  const petsTabBox = document.getElementById('petsTabBox');
  const petsTabDex = document.getElementById('petsTabDex');
  const petDexGrid = document.getElementById('petDexGrid');
  const petDexSummary = document.getElementById('petDexSummary');
  const petDexSearchInput = document.getElementById('petDexSearchInput');

  function savePetRpgState() {
    saveJSON(PET_ROSTER_KEY, petRoster);
    saveJSON(PET_UNLOCKED_KEY, unlockedPetKeys);
    saveJSON(PET_SEEN_KEY, Array.from(seenPetKeys));
    saveJSON(PET_BALLS_KEY, pokeballs);
    saveJSON(PET_TRAINEE_KEY, trainingKey);
    saveJSON(PET_ENCOUNTERS_KEY, encounterCount);
    saveJSON(PET_CAPTURES_KEY, captureCount);
    saveJSON(PET_BALL_XP_KEY, ballXpProgress);
    saveJSON(PET_AUTO_BATTLE_KEY, autoBattleEnabled);
    saveJSON(PET_LAST_ENCOUNTER_KEY, lastEncounterAt);
  }

  function getPlayerLevel() {
    return typeof getPokeLevel === 'function' ? getPokeLevel() : Math.floor((Number(window._daylogPokeXp) || 0) / 100) + 1;
  }
  function getBoxCapacity() {
    return BOX_BASE + (getPlayerLevel() - 1) * BOX_PER_LEVEL;
  }
  function getBoxKeys() {
    return unlockedPetKeys.filter(k => !selectedPetKeys.includes(k));
  }
  function getPetLevel(key) {
    const rec = petRoster[key];
    return rec ? Math.floor((Number(rec.xp) || 0) / 100) + 1 : 1;
  }
  function getDeskLevelAvg() {
    const team = getValidSelectedPets();
    if (!team.length) return getPlayerLevel();
    return Math.round(team.reduce((s, k) => s + getPetLevel(k), 0) / team.length);
  }
  function asciiHp(cur, max) {
    const bars = 8;
    const filled = Math.max(0, Math.min(bars, Math.round((cur / Math.max(1, max)) * bars)));
    return '[' + '█'.repeat(filled) + '░'.repeat(bars - filled) + ']';
  }
  function markSeen(key) {
    if (!key || !PET_SPECIES[key]) return;
    seenPetKeys.add(key);
    saveJSON(PET_SEEN_KEY, Array.from(seenPetKeys));
  }

  function syncRpgUI() {
    const lv = getPlayerLevel();
    const xpInLv = (Number(window._daylogPokeXp) || 0) % 100;
    if (pokeXpBadge) pokeXpBadge.textContent = `Player Lv.${lv} · ${xpInLv}/100 XP`;
    if (pokeXpBarFill) pokeXpBarFill.style.width = `${xpInLv}%`;
    const boxUsed = getBoxKeys().length;
    const boxCap = getBoxCapacity();
    if (petBoxBadge) petBoxBadge.textContent = `Box: ${boxUsed}/${boxCap} (+${BOX_PER_LEVEL}/Lv)`;
    if (petOrbsBadge) petOrbsBadge.innerHTML = `${ballSpriteHtml('poke')} ${pokeballs.poke} · ${ballSpriteHtml('great')} ${pokeballs.great} · ${ballSpriteHtml('ultra')} ${pokeballs.ultra}`;
    if (petsEncounterBadge) petsEncounterBadge.textContent = `Encounters: ${encounterCount}`;
    if (petsModalCount) petsModalCount.textContent = `${unlockedPetKeys.length} captured`;
    if (petsRosterHint) {
      const shinyCount = unlockedPetKeys.filter(k => petRoster[k] && petRoster[k].shiny).length;
      const trainName = trainingKey && PET_SPECIES[trainingKey] ? PET_SPECIES[trainingKey].name : 'Shared';
      petsRosterHint.textContent = `★ Train: ${trainName} · Shiny: ${shinyCount} · Captures: ${captureCount}`;
    }
    if (petAutoBattleChk) petAutoBattleChk.checked = autoBattleEnabled;
    if (typeof syncPetsUI === 'function') syncPetsUI();
  }

  // === Per-Pet XP & Evolution ===
  function awardPetXp(amount, opts = {}) {
    const targets = opts.battle
      ? getValidSelectedPets()
      : (trainingKey && unlockedPetKeys.includes(trainingKey) ? [trainingKey] : getValidSelectedPets());
    targets.forEach(key => {
      if (!petRoster[key]) return;
      const oldLv = getPetLevel(key);
      petRoster[key].xp = (Number(petRoster[key].xp) || 0) + amount;
      const newLv = getPetLevel(key);
      if (newLv > oldLv) {
        const name = PET_SPECIES[key] ? PET_SPECIES[key].name : key;
        showToast(`✦ ${name} reached Lv.${newLv}!`);
        checkEvolution(key);
      }
    });
    ballXpProgress += amount;
    while (ballXpProgress >= 60) {
      ballXpProgress -= 60;
      const pl = getPlayerLevel();
      const kind = pl >= 6 && Math.random() < 0.35 ? 'ultra' : (pl >= 3 && Math.random() < 0.45 ? 'great' : 'poke');
      pokeballs[kind] = Math.min(99, (pokeballs[kind] || 0) + 1);
      const names = { poke: 'Poké Ball', great: 'Great Ball', ultra: 'Ultra Ball' };
      showToast(`◎ Work reward: +1 ${names[kind]}!`);
    }
    savePetRpgState();
    syncRpgUI();
    if (!petsModal.classList.contains('hidden')) renderPetsPickerGrid();
  }

  function checkEvolution(key) {
    const chain = PET_EVOLUTIONS[key];
    if (!chain || !chain.length) return;
    const step = chain.find(s => getPetLevel(key) >= s.at);
    if (!step) return;
    if (step.choices && step.choices.length) {
      openEvolveChoiceModal(key, step.choices);
    } else if (step.to && PET_SPECIES[step.to]) {
      evolvePet(key, step.to);
    }
  }

  function evolvePet(fromKey, toKey) {
    if (!petRoster[fromKey] || !PET_SPECIES[toKey]) return;
    petRoster[toKey] = { ...petRoster[fromKey] };
    delete petRoster[fromKey];
    unlockedPetKeys = unlockedPetKeys.filter(k => k !== fromKey);
    if (!unlockedPetKeys.includes(toKey)) unlockedPetKeys.push(toKey);
    selectedPetKeys = selectedPetKeys.map(k => k === fromKey ? toKey : k);
    if (trainingKey === fromKey) trainingKey = toKey;
    markSeen(toKey);
    saveJSON(SELECTED_PETS_KEY, selectedPetKeys);
    savePetRpgState();
    if (petsEnabled) startPets();
    const fromName = PET_SPECIES[fromKey].name;
    const toName = PET_SPECIES[toKey].name;
    showToast(`✦ ${fromName} evolved into ${toName}!`);
    spawnStageEffect(Math.max(60, window.innerWidth / 2 - 60), 120, `✦ ${toName}!`);
    syncRpgUI();
    if (!petsModal.classList.contains('hidden')) {
      renderPetsPickerGrid();
      renderPetDexGrid();
    }
  }

  function openEvolveChoiceModal(key, choices) {
    pendingEvolveKey = key;
    const name = PET_SPECIES[key] ? PET_SPECIES[key].name : key;
    const desc = document.getElementById('petEvolveDesc');
    if (desc) desc.textContent = `Your ${name} reached Lv.${getPetLevel(key)} and is ready to evolve. Choose a path:`;
    petEvolveChoices.innerHTML = choices.map(to => {
      const spec = PET_SPECIES[to];
      const url = `${POKE_SPRITE_BASE}${to}.gif`;
      return `<button type="button" data-evolve-to="${to}" class="flex flex-col items-center gap-1 p-2 rounded-sm border border-[#141413] bg-[#F4F3EE] hover:bg-[#EAE8E1] text-[#141413]">
        <img src="${url}" alt="${spec.name}" class="w-10 h-10 object-contain" style="image-rendering:pixelated;" />
        <span class="text-[10px] font-mono-num font-semibold">${spec.name}</span>
      </button>`;
    }).join('');
    petEvolveChoices.querySelectorAll('[data-evolve-to]').forEach(btn => {
      btn.addEventListener('click', () => {
        const to = btn.dataset.evolveTo;
        petEvolveModal.classList.add('hidden');
        if (pendingEvolveKey) evolvePet(pendingEvolveKey, to);
        pendingEvolveKey = null;
      });
    });
    petEvolveModal.classList.remove('hidden');
  }

  // === Wild Encounters & Capture ===
  function removeWildPet() {
    const idx = activePets.findIndex(p => p.isWild);
    if (idx >= 0) {
      const p = activePets.splice(idx, 1)[0];
      if (p && p.el) p.el.remove();
    }
  }
  function dismissWild(silent = false, force = false) {
    if (captureBusy && !force) return;
    removeWildPet();
    wildEncounterCard.classList.add('hidden');
    if (wildDismissTimer) clearTimeout(wildDismissTimer);
    currentWild = null;
    if (!silent) showToast('Wild encounter dismissed');
  }
  function renderWildCard() {
    document.querySelectorAll('.ball-btn').forEach(btn => {
      const kind = btn.dataset.ball;
      const count = pokeballs[kind] || 0;
      const label = { poke: 'Ball', great: 'Great', ultra: 'Ultra' }[kind];
      btn.innerHTML = `${ballSpriteHtml(kind)} <span>${label} ×${count}</span>`;
      btn.disabled = count <= 0 || captureBusy;
      btn.style.opacity = count <= 0 ? '0.45' : '1';
    });
    if (!currentWild) return;
    const spec = PET_SPECIES[currentWild.key];
    wildSprite.innerHTML = `<img src="${getPokeSpriteUrl(spec, currentWild.shiny, currentWild.key)}" alt="${spec.name}" class="w-12 h-12 object-contain" style="image-rendering:pixelated;" />`;
    const img = wildSprite.querySelector('img');
    if (img) img.addEventListener('error', () => { img.outerHTML = POKE_FALLBACK_SVG; });
    wildName.textContent = `${currentWild.shiny ? '✦ Shiny ' : ''}${spec.name}`;
    wildLevel.textContent = `Lv.${currentWild.level} · HP ${currentWild.hp}/${currentWild.maxHp}`;
    wildHpFill.style.width = `${Math.max(0, (currentWild.hp / currentWild.maxHp) * 100)}%`;
    wildHint.textContent = `Balls: Poké ${pokeballs.poke} · Great ${pokeballs.great} · Ultra ${pokeballs.ultra}  |  ${currentWild.shiny ? '✦ Rare shiny!' : 'Weaken first for better odds'}`;
    const wildCard = document.getElementById('wildEncounterCard');
    if (wildCard) wildCard.style.bottom = autoBattleEnabled && !battlePanel.classList.contains('hidden') ? '230px' : '40px';
    const msg = document.getElementById('wildCaptureMsg');
    if (msg && !captureBusy) {
      const pct = Math.round((currentWild.hp / currentWild.maxHp) * 100);
      msg.textContent = pct > 55
        ? `Wild ${PET_SPECIES[currentWild.key].name} is full strength (${pct}% HP) — battle to weaken it first!`
        : `Weakened (${pct}% HP) — good chance to catch!`;
    }
  }
  function focusWildEncounter() {
    if (!currentWild || battleActive) return;
    wildEncounterCard.classList.remove('hidden');
    if (wildDismissTimer) clearTimeout(wildDismissTimer);
    wildDismissTimer = setTimeout(() => dismissWild(true), 45000);
  }
  function spawnWildEncounter(opts = {}) {
    if (captureBusy) return;
    if (currentWild) dismissWild(true);
    const pool = Object.keys(PET_SPECIES).filter(k => !unlockedPetKeys.includes(k));
    const source = pool.length ? pool : Object.keys(PET_SPECIES);
    const key = opts.key || source[Math.floor(Math.random() * source.length)];
    const shiny = opts.shiny !== undefined ? opts.shiny : Math.random() < SHINY_CHANCE;
    const level = opts.level || Math.max(1, getDeskLevelAvg() + Math.floor(Math.random() * 3) - 1);
    const maxHp = 28 + level * 8;
    currentWild = { key, level, shiny, hp: maxHp, maxHp };
    encounterCount++;
    lastEncounterAt = Date.now();
    markSeen(key);
    savePetRpgState();
    if (petsEnabled) {
      const wildPet = createPetInstance(key, { wild: true, level, shiny });
      activePets.push(wildPet);
      currentWild.pet = wildPet;
    }
    renderWildCard();
    wildEncounterCard.classList.remove('hidden');
    if (wildDismissTimer) clearTimeout(wildDismissTimer);
    wildDismissTimer = setTimeout(() => dismissWild(true), 45000);
    syncRpgUI();
    if (!petsModal.classList.contains('hidden')) renderPetDexGrid();
    showToast(`✦ A wild ${shiny ? 'shiny ' : ''}${PET_SPECIES[key].name} Lv.${level} appeared!`);
  }
  const BALL_LABELS = { poke: 'Poké Ball', great: 'Great Ball', ultra: 'Ultra Ball' };
  const BALL_MULT = { poke: 1, great: 1.5, ultra: 2 };
  const ballSvgData = top =>
    'data:image/svg+xml,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">` +
      `<circle cx="8" cy="8" r="7" fill="#FAF9F5" stroke="#141413" stroke-width="1.5"/>` +
      `<path d="M1 8a7 7 0 0 1 14 0z" fill="${top}"/>` +
      `<rect x="1" y="7" width="14" height="2" fill="#141413"/>` +
      `<circle cx="8" cy="8" r="2.3" fill="#FAF9F5" stroke="#141413" stroke-width="1.2"/></svg>`
    );
  const BALL_SPRITES = {
    poke: ballSvgData('#E0534A'),
    great: ballSvgData('#6E95D1'),
    ultra: ballSvgData('#FBBF24')
  };
  const ballSpriteHtml = (kind, cls = 'w-4 h-4') =>
    `<img src="${BALL_SPRITES[kind] || BALL_SPRITES.poke}" alt="${BALL_LABELS[kind] || 'Poké Ball'}" class="${cls} object-contain" style="image-rendering:pixelated;" />`;
  const captureAnim = document.getElementById('captureAnim');
  const captureBall = document.getElementById('captureBall');
  const captureMsg = document.getElementById('captureMsg');
  const wildCaptureMsg = document.getElementById('wildCaptureMsg');

  function setCaptureMessage(text) {
    if (wildCaptureMsg) wildCaptureMsg.textContent = text;
  }
  function waitMs(ms) { return new Promise(r => setTimeout(r, ms)); }

  async function attemptCapture(kind = 'poke') {
    if (!currentWild || captureBusy) return;
    if ((pokeballs[kind] || 0) <= 0) {
      showToast(`No ${BALL_LABELS[kind]} left — log tasks to earn more`);
      return;
    }
    if (getBoxKeys().length >= getBoxCapacity()) {
      showToast(`Pokébox full (${getBoxKeys().length}/${getBoxCapacity()}) — level up by working or release a pet`);
      return;
    }
    const wild = currentWild;
    captureBusy = true;
    pokeballs[kind]--;
    savePetRpgState();
    renderWildCard();
    syncRpgUI();

    try {
      const hpRatio = wild.hp / wild.maxHp;
      const ballBonus = BALL_MULT[kind] || 1;
      const chance = Math.max(0.05, Math.min(0.96,
        ((1 - hpRatio) * 0.75 + 0.12 + (getDeskLevelAvg() - wild.level) * 0.015 - (wild.shiny ? 0.08 : 0)) * ballBonus
      ));
      const caught = Math.random() < chance;
      const shakes = caught ? 3 : Math.floor(Math.random() * 3);
      const name = PET_SPECIES[wild.key].name;
      const wasShiny = wild.shiny;

      // Classic throw & shake sequence — wild sprite disappears into the ball
      removeWildPet();
      captureAnim.classList.remove('hidden');
      captureBall.innerHTML = ballSpriteHtml(kind, 'w-10 h-10');
      captureBall.className = `capture-ball ball-${kind} is-thrown`;
      captureMsg.textContent = `You threw a ${BALL_LABELS[kind]}!`;
      setCaptureMessage(`You threw a ${BALL_LABELS[kind]}!`);
      await waitMs(560);
      if (currentWild !== wild) return;
      captureBall.className = `capture-ball ball-${kind} is-shaking`;
      for (let i = 1; i <= 3; i++) {
        captureMsg.textContent = '…';
        await waitMs(520);
        if (currentWild !== wild) return;
        if (i < shakes) captureBall.className = `capture-ball ball-${kind} is-shaking`;
        else break;
      }
      if (caught) {
        captureBall.className = `capture-ball ball-${kind} is-caught`;
        captureMsg.textContent = `Gotcha! ${wasShiny ? '✦ Shiny ' : ''}${name} was caught!`;
        await waitMs(900);
        if (currentWild !== wild) return;
        petRoster[wild.key] = {
          xp: (wild.level - 1) * 100,
          shiny: wasShiny,
          caughtAt: Date.now(),
          battlesWon: 0
        };
        if (!unlockedPetKeys.includes(wild.key)) unlockedPetKeys.push(wild.key);
        captureCount++;
        markSeen(wild.key);
        dismissWild(true, true);
        savePetRpgState();
        syncRpgUI();
        if (!petsModal.classList.contains('hidden')) {
          renderPetsPickerGrid();
          renderPetDexGrid();
        }
        showToast(`✦ Caught ${wasShiny ? 'shiny ' : ''}${name}! Stored in Pokébox — enable Desk to show`);
        spawnStageEffect(Math.max(60, window.innerWidth - 260), 140, wasShiny ? '✦ SHINY!' : '◎ Gotcha!');
      } else {
        captureMsg.textContent = `Oh no! The wild ${name} broke free!`;
        await waitMs(850);
        if (currentWild !== wild) return;
        setCaptureMessage(`${name} broke free! Weaken it more or try a better Ball.`);
        if (wild.pet) showPetBubble(wild.pet, 'broke free!', 1600);
        showToast(`The wild ${name} broke free!`);
      }
    } finally {
      captureAnim.classList.add('hidden');
      captureBusy = false;
      renderWildCard();
    }
  }

  // === Classic Auto-Battle Screen ===
  const BATTLE_MOVES = ['TACKLE', 'QUICK ATTACK', 'PSYCHIC', 'THUNDERBOLT', 'RAZOR LEAF', 'AQUA JET', 'EMBER', 'AURA SPHERE'];
  function hpColor(ratio) {
    return ratio > 0.5 ? '#66B38F' : (ratio > 0.2 ? '#D99B4E' : '#E0534A');
  }
  function renderBattlePanel(playerHp, enemyHp) {
    const team = getValidSelectedPets();
    const lead = team.find(k => playerHp[k] > 0) || team[0];
    const leadSpec = PET_SPECIES[lead];
    const enemy = battleEnemy;
    if (!enemy || !leadSpec) return;
    const enemySpec = PET_SPECIES[enemy.key];
    const pMax = 30 + getPetLevel(lead) * 10;
    const pHp = Math.max(0, playerHp[lead] || 0);
    document.getElementById('battleTitle').textContent = `⚔ Battle · ${autoBattleEnabled ? 'AUTO' : 'MANUAL'}`;
    const pSprite = document.getElementById('battlePlayerSprite');
    const eSprite = document.getElementById('battleEnemySprite');
    pSprite.innerHTML = `<img src="${getPokeSpriteUrl(leadSpec, Boolean(petRoster[lead] && petRoster[lead].shiny), lead)}" class="w-16 h-16 object-contain" style="image-rendering:pixelated;" />`;
    eSprite.innerHTML = `<img src="${getPokeSpriteUrl(enemySpec, enemy.shiny, enemy.key)}" class="w-16 h-16 object-contain" style="image-rendering:pixelated;" />`;
    const pImg = pSprite.querySelector('img');
    const eImg = eSprite.querySelector('img');
    if (pImg) pImg.addEventListener('error', () => { pImg.outerHTML = POKE_FALLBACK_SVG; });
    if (eImg) eImg.addEventListener('error', () => { eImg.outerHTML = POKE_FALLBACK_SVG; });
    document.getElementById('battlePlayerName').textContent = `${leadSpec.name}${petRoster[lead] && petRoster[lead].shiny ? '✦' : ''}`;
    document.getElementById('battlePlayerLv').textContent = `Lv.${getPetLevel(lead)}`;
    document.getElementById('battleEnemyName').textContent = `${enemySpec.name}${enemy.shiny ? '✦' : ''}`;
    document.getElementById('battleEnemyLv').textContent = `Lv.${enemy.level}`;
    const pBar = document.getElementById('battlePlayerHpBar');
    const eBar = document.getElementById('battleEnemyHpBar');
    pBar.style.width = `${Math.max(0, (pHp / pMax) * 100)}%`;
    pBar.style.backgroundColor = hpColor(pHp / pMax);
    eBar.style.width = `${Math.max(0, (enemyHp / enemy.maxHp) * 100)}%`;
    eBar.style.backgroundColor = hpColor(enemyHp / enemy.maxHp);
    document.getElementById('battlePlayerHpNum').textContent = `${pHp}/${pMax}`;
    document.getElementById('battleEnemyHpNum').textContent = `${Math.max(0, enemyHp)}/${enemy.maxHp}`;
    battlePanel.classList.remove('hidden');
    wildEncounterCard.classList.add('hidden');
  }
  let battleEnemy = null;
  let battleState = null;
  function appendBattleLog(line) {
    battleLogEl.textContent = line;
  }
  function startBattle(forceEnemy = null) {
    if (battleActive) return;
    const team = getValidSelectedPets();
    if (!team.length) {
      showToast('Keep at least one Pokémon on your desk to battle');
      return;
    }
    battleActive = true;
    battleEnemy = forceEnemy || (currentWild ? { ...currentWild } : (() => {
      const pool = Object.keys(PET_SPECIES).filter(k => !unlockedPetKeys.includes(k));
      const source = pool.length ? pool : Object.keys(PET_SPECIES);
      const key = source[Math.floor(Math.random() * source.length)];
      const level = Math.max(1, getDeskLevelAvg() + Math.floor(Math.random() * 3) - 1);
      return { key, level, shiny: Math.random() < SHINY_CHANCE, hp: 28 + level * 8, maxHp: 28 + level * 8 };
    })());
    markSeen(battleEnemy.key);
    const playerHp = {};
    team.forEach(k => { playerHp[k] = 30 + getPetLevel(k) * 10; });
    battleState = { team, playerHp, enemyHp: battleEnemy.hp, turn: 0 };
    appendBattleLog(`Go! ${PET_SPECIES[team[0]].name}!`);
    renderBattlePanel(playerHp, battleState.enemyHp);
    battleTimer = setInterval(battleTurn, 950);
  }
  function battleTurn() {
    if (!battleActive || !battleState) return;
    const { team, playerHp } = battleState;
    battleState.turn++;
    const attacker = team.find(k => playerHp[k] > 0);
    if (!attacker) { finishBattle(false); return; }
    const enemySpec = PET_SPECIES[battleEnemy.key];
    const dmg = Math.max(3, Math.round(5 + getPetLevel(attacker) * 2 + Math.random() * 5));
    battleState.enemyHp = Math.max(0, battleState.enemyHp - dmg);
    const move = BATTLE_MOVES[Math.floor(Math.random() * BATTLE_MOVES.length)];
    appendBattleLog(`${PET_SPECIES[attacker].name} used ${move}!`);
    renderBattlePanel(playerHp, battleState.enemyHp);
    if (battleState.enemyHp <= 0) { finishBattle(true); return; }

    const conscious = team.filter(k => playerHp[k] > 0);
    const target = conscious[Math.floor(Math.random() * conscious.length)];
    const retDmg = Math.max(2, Math.round(3 + battleEnemy.level + Math.random() * 4));
    playerHp[target] = Math.max(0, playerHp[target] - retDmg);
    appendBattleLog(`Foe ${enemySpec.name} used ${BATTLE_MOVES[Math.floor(Math.random() * BATTLE_MOVES.length)]}!`);
    renderBattlePanel(playerHp, battleState.enemyHp);
    if (team.every(k => playerHp[k] <= 0)) finishBattle(false);
    if (battleState.turn >= 16) finishBattle(true);
  }
  function finishBattle(won) {
    clearInterval(battleTimer);
    battleTimer = null;
    battleActive = false;
    const enemyName = battleEnemy ? PET_SPECIES[battleEnemy.key].name : 'Wild';
    if (won) {
      appendBattleLog(`Foe ${enemyName} fainted! +20 XP · +1 Poké Ball!`);
      const participants = [...battleState.team];
      awardPokeXp(20, { noPetXp: true });
      awardPetXp(20, { battle: true });
      participants.forEach(k => {
        if (petRoster[k]) petRoster[k].battlesWon = (petRoster[k].battlesWon || 0) + 1;
      });
      if (pokeballs.poke < 99) pokeballs.poke++;
      if (currentWild && battleEnemy && currentWild.key === battleEnemy.key) {
        currentWild.hp = Math.max(1, Math.round(currentWild.maxHp * 0.3));
        renderWildCard();
      }
      savePetRpgState();
      syncRpgUI();
      showToast(`Victory! +20 XP · +1 Poké Ball`);
    } else {
      appendBattleLog(`Your team retreated to rest!`);
      showToast('Your team needs a rest — try again!');
    }
    battleEnemy = null;
    battleState = null;
    setTimeout(() => {
      if (!battleActive) {
        battlePanel.classList.add('hidden');
        if (currentWild && !captureBusy) renderWildCard();
      }
    }, 3200);
    if (autoBattleEnabled) scheduleAutoBattle();
  }
  function scheduleAutoBattle() {
    if (autoBattleLoop) clearInterval(autoBattleLoop);
    autoBattleLoop = null;
    if (!autoBattleEnabled) return;
    autoBattleLoop = setInterval(() => {
      if (petsEnabled && !battleActive && getValidSelectedPets().length) startBattle();
    }, AUTO_BATTLE_INTERVAL_MS);
  }
  function setAutoBattle(enabled) {
    autoBattleEnabled = Boolean(enabled);
    savePetRpgState();
    syncRpgUI();
    if (autoBattleEnabled) {
      scheduleAutoBattle();
      showToast('Auto-battle enabled · rounds every 25s');
    } else {
      if (autoBattleLoop) clearInterval(autoBattleLoop);
      autoBattleLoop = null;
      battlePanel.classList.add('hidden');
      const wildCard = document.getElementById('wildEncounterCard');
      if (wildCard) wildCard.style.bottom = '40px';
      showToast('Auto-battle disabled');
    }
  }

  // === Roster (Desk & Pokébox) & Pokédex Rendering ===
  function setDeskMembers(keys) {
    const unique = [...new Set(keys)].filter(k => unlockedPetKeys.includes(k));
    selectedPetKeys = unique.slice(0, DESK_LIMIT);
    saveJSON(SELECTED_PETS_KEY, selectedPetKeys);
    if (petsEnabled) startPets();
    syncRpgUI();
    renderPetsPickerGrid();
  }
  function toggleDeskMember(key) {
    if (!unlockedPetKeys.includes(key)) return;
    if (selectedPetKeys.includes(key)) {
      setDeskMembers(selectedPetKeys.filter(k => k !== key));
    } else {
      if (selectedPetKeys.length >= DESK_LIMIT) {
        showToast(`Desk is full (${DESK_LIMIT}) — box a pet first`);
        return;
      }
      setDeskMembers([...selectedPetKeys, key]);
    }
  }
  function setTrainingPet(key) {
    if (!unlockedPetKeys.includes(key)) return;
    trainingKey = trainingKey === key ? null : key;
    savePetRpgState();
    syncRpgUI();
    renderPetsPickerGrid();
    showToast(trainingKey ? `★ ${PET_SPECIES[trainingKey].name} will receive task XP` : 'Task XP shared across desk team');
  }
  function releasePet(key) {
    if (!unlockedPetKeys.includes(key)) return;
    if (unlockedPetKeys.length <= 1) {
      showToast('Keep at least one Pokémon');
      return;
    }
    unlockedPetKeys = unlockedPetKeys.filter(k => k !== key);
    selectedPetKeys = selectedPetKeys.filter(k => k !== key);
    if (trainingKey === key) trainingKey = null;
    delete petRoster[key];
    saveJSON(SELECTED_PETS_KEY, selectedPetKeys);
    savePetRpgState();
    if (petsEnabled) startPets();
    syncRpgUI();
    renderPetsPickerGrid();
    renderPetDexGrid();
    showToast(`Released ${PET_SPECIES[key].name}`);
  }
  function renderPetsPickerGrid() {
    const query = (petSearchInput.value || '').trim().toLowerCase();
    let keys = unlockedPetKeys.filter(k => PET_SPECIES[k]);
    if (petFilter === 'desk') keys = keys.filter(k => selectedPetKeys.includes(k));
    if (petFilter === 'box') keys = keys.filter(k => !selectedPetKeys.includes(k));
    if (query) keys = keys.filter(k => PET_SPECIES[k].name.toLowerCase().includes(query));
    keys.sort((a, b) => (selectedPetKeys.includes(b) ? 1 : 0) - (selectedPetKeys.includes(a) ? 1 : 0) || getPetLevel(b) - getPetLevel(a));
    petsPickerGrid.innerHTML = '';
    if (!keys.length) {
      petsPickerGrid.innerHTML = '<div class="col-span-full text-center text-xs text-[#6B6963] py-6">No Pokémon here yet — wild encounters appear as you work.</div>';
      return;
    }
    keys.forEach(key => {
      const spec = PET_SPECIES[key];
      const rec = petRoster[key] || { xp: 0, shiny: false };
      const lv = getPetLevel(key);
      const xpInLv = (Number(rec.xp) || 0) % 100;
      const onDesk = selectedPetKeys.includes(key);
      const isTrainee = trainingKey === key;
      const shiny = Boolean(rec.shiny);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `pet-roster-card rounded-sm border transition-colors ${onDesk ? 'border-2 border-[#141413] bg-[#EAE8E1]' : 'border border-[#D6D4CC] bg-[#F4F3EE] hover:border-[#141413]'} ${shiny ? 'pet-shiny' : ''}`;
      card.innerHTML = `
        ${shiny ? '<span class="pet-train-star" title="Shiny from wild encounter">✦</span>' : ''}
        ${isTrainee ? '<span class="pet-train-star" style="left:auto;right:3px;" title="Training focus">★</span>' : ''}
        <span class="pet-lv-badge">Lv.${lv}</span>
        <img src="${getPokeSpriteUrl(spec, shiny, key)}" alt="${spec.name}" draggable="false" class="w-10 h-10 object-contain select-none pointer-events-none" style="image-rendering:pixelated;" />
        <span class="text-[11px] font-mono-num font-medium truncate w-full text-center">${shiny ? '✦ ' : ''}${spec.name}</span>
        <div class="pet-xp-mini"><div style="width:${xpInLv}%"></div></div>
        <div class="pet-card-actions">
          <button type="button" data-act="desk" title="${onDesk ? 'Move to Pokébox' : 'Keep on desk'}" class="${onDesk ? 'is-on' : ''}">${onDesk ? 'Desk' : 'Box'}</button>
          <button type="button" data-act="train" title="Choose who gets task XP" class="${isTrainee ? 'is-on' : ''}">★</button>
          <button type="button" data-act="release" title="Release Pokémon">×</button>
        </div>
      `;
      const imgEl = card.querySelector('img');
      if (imgEl) imgEl.addEventListener('error', () => { imgEl.outerHTML = POKE_FALLBACK_SVG; });
      card.querySelector('[data-act="desk"]').addEventListener('click', ev => { ev.stopPropagation(); toggleDeskMember(key); });
      card.querySelector('[data-act="train"]').addEventListener('click', ev => { ev.stopPropagation(); setTrainingPet(key); });
      card.querySelector('[data-act="release"]').addEventListener('click', ev => { ev.stopPropagation(); releasePet(key); });
      card.addEventListener('click', () => toggleDeskMember(key));
      petsPickerGrid.appendChild(card);
    });
  }
  function renderPetDexGrid() {
    const query = (petDexSearchInput.value || '').trim().toLowerCase();
    const allKeys = Object.keys(PET_SPECIES).sort((a, b) => PET_SPECIES[a].dex - PET_SPECIES[b].dex);
    const caught = allKeys.filter(k => unlockedPetKeys.includes(k)).length;
    const seen = allKeys.filter(k => seenPetKeys.has(k)).length;
    const shiny = allKeys.filter(k => petRoster[k] && petRoster[k].shiny).length;
    petDexSummary.textContent = `Caught ${caught}/${allKeys.length} · Seen ${seen}/${allKeys.length} · Shiny ${shiny} · Wild encounters ${encounterCount}`;
    const list = allKeys.filter(k => !query || PET_SPECIES[k].name.toLowerCase().includes(query) || String(PET_SPECIES[k].dex).includes(query) || (seenPetKeys.has(k) && unlockedPetKeys.includes(k) && PET_SPECIES[k].name.toLowerCase().includes(query)));
    petDexGrid.innerHTML = '';
    list.forEach(key => {
      const spec = PET_SPECIES[key];
      const isCaught = unlockedPetKeys.includes(key);
      const isSeen = seenPetKeys.has(key);
      const shiny = Boolean(petRoster[key] && petRoster[key].shiny);
      const evo = PET_EVOLUTIONS[key];
      const evoHint = evo ? (evo[0].choices ? `Evo Lv.${evo[0].at} (choice)` : `Evo Lv.${evo[0].at} → ${PET_SPECIES[evo[0].to].name}`) : 'Final / Wild';
      const card = document.createElement('div');
      card.className = `pet-roster-card rounded-sm border ${isCaught ? 'border-[#141413] bg-[#F4F3EE]' : 'border-[#D6D4CC] bg-[#FAF9F5]'} ${shiny ? 'pet-shiny' : ''}`;
      const visibleEvoHint = isSeen ? evoHint : 'Undiscovered';
      const sprite = isSeen
        ? `<img src="${getPokeSpriteUrl(spec, shiny, key)}" alt="${spec.name}" class="w-10 h-10 object-contain" style="image-rendering:pixelated;${isCaught ? '' : 'filter:grayscale(1) opacity(0.45);'}" />`
        : `<div class="w-10 h-10 flex items-center justify-center text-xl text-[#8A8882]">?</div>`;
      card.innerHTML = `
        <span class="pet-lv-badge">#${String(spec.dex).padStart(3, '0')}</span>
        ${shiny ? '<span class="pet-train-star">✦</span>' : ''}
        ${sprite}
        <span class="text-[10px] font-mono-num font-semibold truncate w-full text-center">${isSeen ? (shiny ? '✦ ' : '') + spec.name : '???'}</span>
        <span class="text-[9px] font-mono-num text-[#6B6963] text-center leading-tight">${isCaught ? `Lv.${getPetLevel(key)} · Caught` : (isSeen ? 'Seen · Wild' : 'Undiscovered')}</span>
        <span class="text-[8px] font-mono-num text-[#8A8882] text-center leading-tight">${visibleEvoHint}</span>
      `;
      const img = card.querySelector('img');
      if (img) img.addEventListener('error', () => { img.outerHTML = POKE_FALLBACK_SVG; });
      petDexGrid.appendChild(card);
    });
  }
  function setPetsTab(tab) {
    const isDex = tab === 'dex';
    petsTabBox.classList.toggle('hidden', isDex);
    petsTabDex.classList.toggle('hidden', !isDex);
    const boxBtn = document.getElementById('petsTabBoxBtn');
    const dexBtn = document.getElementById('petsTabDexBtn');
    if (boxBtn && dexBtn) {
      boxBtn.className = isDex
        ? 'px-2 py-0.5 text-[11px] font-semibold text-[#575652] hover:text-[#141413]'
        : 'px-2 py-0.5 text-[11px] font-semibold bg-[#141413] text-[#F4F3EE]';
      dexBtn.className = isDex
        ? 'px-2 py-0.5 text-[11px] font-semibold bg-[#141413] text-[#F4F3EE]'
        : 'px-2 py-0.5 text-[11px] font-semibold text-[#575652] hover:text-[#141413]';
    }
    if (isDex) renderPetDexGrid();
    else renderPetsPickerGrid();
  }

  window.renderPetRosterGrid = renderPetsPickerGrid;

  // === Wire up UI ===
  document.querySelectorAll('.ball-btn').forEach(btn => {
    btn.addEventListener('click', () => attemptCapture(btn.dataset.ball));
  });
  document.getElementById('wildBattleBtn').addEventListener('click', () => {
    if (currentWild) startBattle({ ...currentWild });
  });
  document.getElementById('wildDismissBtn').addEventListener('click', () => dismissWild());
  document.getElementById('wildDismissBtn2').addEventListener('click', () => dismissWild());
  document.getElementById('battleCloseBtn').addEventListener('click', () => battlePanel.classList.add('hidden'));
  if (petAutoBattleChk) petAutoBattleChk.addEventListener('change', () => setAutoBattle(petAutoBattleChk.checked));
  document.getElementById('petBattleNowBtn').addEventListener('click', () => startBattle());
  document.getElementById('petsTabBoxBtn').addEventListener('click', () => setPetsTab('box'));
  document.getElementById('petsTabDexBtn').addEventListener('click', () => setPetsTab('dex'));
  if (petSearchInput) petSearchInput.addEventListener('input', renderPetsPickerGrid);
  if (petDexSearchInput) petDexSearchInput.addEventListener('input', renderPetDexGrid);
  document.querySelectorAll('.pet-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      petFilter = btn.dataset.boxFilter;
      document.querySelectorAll('.pet-filter-btn').forEach(b => {
        const on = b.dataset.boxFilter === petFilter;
        b.className = `pet-filter-btn px-2 py-1 ${on ? 'bg-[#141413] text-[#F4F3EE]' : 'text-[#575652] hover:text-[#141413]'}`;
      });
      renderPetsPickerGrid();
    });
  });
  document.getElementById('petsDefaultBtn').addEventListener('click', () => setDeskMembers(unlockedPetKeys.slice(0, DESK_LIMIT)));
  document.getElementById('petsClearBtn').addEventListener('click', () => setDeskMembers([]));

  // Background timers
  setInterval(() => {
    if (petsEnabled && !currentWild && Date.now() - lastEncounterAt > ENCOUNTER_INTERVAL_MS) {
      spawnWildEncounter();
    }
  }, 30000);
  if (autoBattleEnabled) scheduleAutoBattle();

  // Reconcile saved desk selection with the unlocked roster (old localStorage may
  // contain pets that were never caught in the new RPG system).
  selectedPetKeys = selectedPetKeys.filter(k => unlockedPetKeys.includes(k) && PET_SPECIES[k]).slice(0, DESK_LIMIT);
  if (!selectedPetKeys.length) selectedPetKeys = unlockedPetKeys.slice(0, DESK_LIMIT);
  saveJSON(SELECTED_PETS_KEY, selectedPetKeys);
  syncRpgUI();
  renderWildCard();
  syncPetsUI();
  if (petsEnabled) startPets();
