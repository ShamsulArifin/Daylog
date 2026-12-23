/* DayLog — Roaming desk pets */

  // ==========================================
  // Pixel-Art Roaming Desk Pets (Spawn & Roam on Boxes!)
  // ==========================================
  const PETS_KEY = 'daylog_pets_v1';
  const SELECTED_PETS_KEY = 'daylog_selected_pets_v1';
  const DEFAULT_PET_KEYS = ['pikachu', 'eevee', 'bulbasaur'];
  let petsEnabled = loadJSON(PETS_KEY, true);
  let selectedPetKeys = loadJSON(SELECTED_PETS_KEY, DEFAULT_PET_KEYS);
  if (!Array.isArray(selectedPetKeys)) selectedPetKeys = [...DEFAULT_PET_KEYS];
  const petStage = document.getElementById('petStage');
  const petsToggleBtn = document.getElementById('petsToggleBtn');
  const petsToggleLabel = document.getElementById('petsToggleLabel');
  const selectPetsBtn = document.getElementById('selectPetsBtn');
  const selectedPetsCountBadge = document.getElementById('selectedPetsCountBadge');
  const petsModal = document.getElementById('petsModal');
  const closePetsModalBtn = document.getElementById('closePetsModalBtn');
  const donePetsModalBtn = document.getElementById('donePetsModalBtn');
  const petsPickerGrid = document.getElementById('petsPickerGrid');
  const petsModalCount = document.getElementById('petsModalCount');
  const petSearchInput = document.getElementById('petSearchInput');
  const petsDefaultBtn = document.getElementById('petsDefaultBtn');
  const petsRandomBtn = document.getElementById('petsRandomBtn');
  const petsClearBtn = document.getElementById('petsClearBtn');

  const POKE_SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/';
  const POKE_FALLBACK_SVG = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="w-8 h-8"><rect x="4" y="2" width="8" height="2" fill="#E0534A"/><rect x="2" y="4" width="12" height="4" fill="#E0534A"/><rect x="2" y="8" width="12" height="4" fill="#FAF9F5"/><rect x="4" y="12" width="8" height="2" fill="#FAF9F5"/><rect x="2" y="7" width="12" height="2" fill="#141413"/><rect x="6" y="6" width="4" height="4" fill="#FAF9F5"/><rect x="7" y="7" width="2" height="2" fill="#141413"/></svg>`;
  const PET_SPECIES = {
    pikachu: { name: 'Pikachu', dex: 25, facing: -1, quips: ['pika~!', 'pika pika!', '*spark*', 'keep going!', 'boop?'] },
    eevee: { name: 'Eevee', dex: 133, facing: -1, quips: ['vee~!', '*wiggle*', 'so cozy!', 'nice focus!', '*purr*'] },
    bulbasaur: { name: 'Bulbasaur', dex: 1, facing: -1, quips: ['bulba~', '*leaf wiggle*', 'hydrate!', 'stay steady!'] },
    charmander: { name: 'Charmander', dex: 4, facing: -1, quips: ['char~!', '*flame*', 'on fire!', 'you got this!'] },
    squirtle: { name: 'Squirtle', dex: 7, facing: -1, quips: ['squirtle~', '*splash*', 'cool pace!', 'hydrate!'] },
    jigglypuff: { name: 'Jigglypuff', dex: 39, facing: -1, quips: ['jiggly~', '♪ puff ♪', 'break time?', '*floats*'] },
    meowth: { name: 'Meowth', dex: 52, facing: -1, quips: ['meowth!', '*coin shine*', 'cha-ching!', '*stretch*'] },
    psyduck: { name: 'Psyduck', dex: 54, facing: -1, quips: ['psy...?', '*headache*', 'one task at a time!', 'quack?'] },
    growlithe: { name: 'Growlithe', dex: 58, facing: -1, quips: ['arf!', '*wag wag*', 'good work!', '*sniff*'] },
    slowpoke: { name: 'Slowpoke', dex: 79, facing: -1, quips: ['slooow...', '*yawn*', 'no rush~', 'chill mode'] },
    gengar: { name: 'Gengar', dex: 94, facing: -1, quips: ['hehehe~', '*spooky*', 'shadow focus!', 'boo!'] },
    ditto: { name: 'Ditto', dex: 132, facing: -1, quips: ['blob~', '*squish*', 'just vibing', ':)'] },
    vaporeon: { name: 'Vaporeon', dex: 134, facing: -1, quips: ['vapo~', '*splash*', 'hydrate!', 'smooth flow'] },
    jolteon: { name: 'Jolteon', dex: 135, facing: -1, quips: ['jolt!', '*zap*', 'fast pace!', 'go go go!'] },
    flareon: { name: 'Flareon', dex: 136, facing: -1, quips: ['flare~', '*fluffy*', 'warm & cozy', 'keep it up!'] },
    snorlax: { name: 'Snorlax', dex: 143, facing: -1, quips: ['snooor...', '*yawn*', 'nap soon?', 'comfy!'] },
    dratini: { name: 'Dratini', dex: 147, facing: -1, quips: ['tini~', '*wiggle*', 'rare focus!', 'glide~'] },
    mew: { name: 'Mew', dex: 151, facing: -1, quips: ['mew~!', '✦ sparkle ✦', '*float*', 'yay!'] },
    chikorita: { name: 'Chikorita', dex: 152, facing: -1, quips: ['chiko~', '*leaf spin*', 'fresh start!', 'nice!'] },
    cyndaquil: { name: 'Cyndaquil', dex: 155, facing: -1, quips: ['cynda~', '*cozy flame*', 'warm!', 'steady!'] },
    totodile: { name: 'Totodile', dex: 158, facing: -1, quips: ['toto!', '*chomp*', 'happy dance!', 'yay~'] },
    pichu: { name: 'Pichu', dex: 172, facing: -1, quips: ['pichu!', '*tiny spark*', 'cheering u on!', 'boop!'] },
    togepi: { name: 'Togepi', dex: 175, facing: -1, quips: ['toge-prii~', '*happy wiggle*', 'lucky day!', '✦ yay ✦'] },
    torchic: { name: 'Torchic', dex: 255, facing: -1, quips: ['chirp~', '*peep*', 'keep going!', 'warm!'] },
    mudkip: { name: 'Mudkip', dex: 258, facing: -1, quips: ['mudkip!', '*splash*', 'nice pace!', 'boop?'] },
    piplup: { name: 'Piplup', dex: 393, facing: -1, quips: ['pip-lup!', '*waddle*', 'stay sharp!', 'cool!'] },
    riolu: { name: 'Riolu', dex: 447, facing: -1, quips: ['aura!', '*focus*', 'you got this!', 'hi-ya!'] },
    zorua: { name: 'Zorua', dex: 570, facing: -1, quips: ['yip~', '*trickster*', 'sneaky!', 'nice!'] }
  };

  function isPokeShiny(speciesKey, forceShiny = false) {
    if (forceShiny) return true;
    const lv = Math.floor((Number(window._daylogPokeXp) || 0) / 100) + 1;
    if (lv < 2) return false;
    if (Boolean(window._daylogPokeShiny)) return true;
    return Boolean(speciesKey && window._daylogPokeShinySet && window._daylogPokeShinySet.has(speciesKey));
  }

  function getPokeSpriteUrl(spec, forceShiny = false, speciesKey = null) {
    const useShiny = isPokeShiny(speciesKey, forceShiny);
    return `${POKE_SPRITE_BASE}${useShiny ? 'shiny/' : ''}${spec.dex}.gif`;
  }

  function petSpriteHtml(spec, isShiny = false) {
    const url = `${POKE_SPRITE_BASE}${isShiny ? 'shiny/' : ''}${spec.dex}.gif`;
    return `<img src="${url}" alt="${spec.name}" draggable="false" class="w-12 h-12 object-contain select-none pointer-events-none" style="image-rendering: pixelated;" />`;
  }

  const activePets = [];
  let petLoopRaf = null;
  let lastPetFrame = 0;

  function getPerchSurfaces() {
    const surfaces = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const timeline = document.getElementById('mainTimelineSection');
    const strip = document.getElementById('mainSidebar');

    // Only use clear ledges — never walk across buttons, labels, or status bars.
    if (timeline && !timeline.classList.contains('win-collapsed')) {
      const r = timeline.getBoundingClientRect();
      if (r.height > 120 && r.bottom < vh - 40) {
        surfaces.push({
          y: Math.max(90, r.bottom - 40),
          minX: r.left + 140,
          maxX: Math.max(r.left + 180, r.right - 56)
        });
      }
    }
    if (strip && !strip.classList.contains('details-collapsed')) {
      const r = strip.getBoundingClientRect();
      if (r.top > 80 && r.top < vh - 40) {
        surfaces.push({
          y: Math.max(80, r.top - 36),
          minX: r.left + 24,
          maxX: Math.max(r.left + 120, r.right - 60)
        });
      }
    }
    // Safe floor just above the pinned terminal footer
    surfaces.push({ y: Math.max(90, vh - 46), minX: 16, maxX: Math.max(80, vw - 60) });
    return surfaces;
  }

  function pickSurface(preferBox = true) {
    const list = getPerchSurfaces();
    if (preferBox && list.length > 1) {
      return list[Math.floor(Math.random() * (list.length - 1))];
    }
    return list[Math.floor(Math.random() * list.length)];
  }

  function findNearestSurface(dropX, dropY) {
    const list = getPerchSurfaces();
    let best = list[list.length - 1];
    let bestScore = Infinity;
    for (const s of list) {
      const clampedX = Math.max(s.minX, Math.min(s.maxX, dropX));
      const distY = Math.abs(s.y - dropY);
      const distX = Math.abs(clampedX - dropX);
      const score = distY + distX * 0.35;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    return best;
  }

  function createPetInstance(speciesKey) {
    const spec = PET_SPECIES[speciesKey];
    const surface = pickSurface(true);
    const startX = Math.floor(surface.minX + Math.random() * Math.max(10, surface.maxX - surface.minX));
    const baseShiny = isPokeShiny(speciesKey, false);
    const isWildShiny = !baseShiny && Math.random() < 0.08;
    const showShiny = baseShiny || isWildShiny;
    const el = document.createElement('button');
    el.type = 'button';
    el.title = `${showShiny ? '✦ ' : ''}${spec.name}${isWildShiny ? ' (Wild shiny!)' : ''} — click to boop, drag to move!`;
    el.className = 'fixed top-0 left-0 pointer-events-auto cursor-grab active:cursor-grabbing focus:outline-none select-none';
    el.innerHTML = `
      <div class="relative flex flex-col items-center">
        <div class="pet-bubble ${isWildShiny ? '' : 'hidden'} mb-1 px-2 py-0.5 rounded-sm bg-[#FAF9F5] border border-[#141413] text-[#141413] text-[10px] font-mono-num font-semibold whitespace-nowrap">${isWildShiny ? '✦ Wild shiny!' : ''}</div>
        <div class="pet-particles absolute -top-3 left-1/2 -translate-x-1/2 pointer-events-none"></div>
        <div class="pet-sprite">${petSpriteHtml(spec, showShiny)}</div>
      </div>
    `;
    petStage.appendChild(el);
    const spriteImg = el.querySelector('.pet-sprite img');
    if (spriteImg) {
      spriteImg.addEventListener('error', () => {
        spriteImg.outerHTML = POKE_FALLBACK_SVG;
      });
    }

    const pet = {
      id: 'pet_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      species: speciesKey,
      surface,
      x: startX,
      y: surface.y,
      dir: Math.random() < 0.5 ? 1 : -1,
      speed: 24 + Math.random() * 24,
      state: 'spawn',
      isDragging: false,
      nextActionAt: performance.now() + 500,
      bubbleTimer: null,
      relocateTimer: null,
      el,
      spriteEl: el.querySelector('.pet-sprite'),
      bubbleEl: el.querySelector('.pet-bubble'),
      particlesEl: el.querySelector('.pet-particles')
    };

    let dragInfo = null;
    el.addEventListener('pointerdown', e => {
      if (pet.state === 'despawn') return;
      e.preventDefault();
      e.stopPropagation();
      dragInfo = {
        startX: e.clientX,
        startY: e.clientY,
        origX: pet.x,
        origY: pet.y,
        moved: false
      };
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', e => {
      if (!dragInfo) return;
      const dx = e.clientX - dragInfo.startX;
      const dy = e.clientY - dragInfo.startY;
      if (!dragInfo.moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        dragInfo.moved = true;
        pet.isDragging = true;
        pet.state = 'jump';
        updatePetVisual(pet);
        showPetBubble(pet, 'wheee!', 1200);
      }
      if (dragInfo.moved) {
        pet.x = Math.max(4, Math.min(window.innerWidth - 36, dragInfo.origX + dx));
        pet.y = Math.max(36, Math.min(window.innerHeight - 2, dragInfo.origY + dy));
        updatePetPosition(pet);
      }
    });

    el.addEventListener('pointerup', e => {
      if (!dragInfo) return;
      const wasMoved = dragInfo.moved;
      dragInfo = null;
      pet.isDragging = false;
      if (wasMoved) {
        const nearest = findNearestSurface(pet.x, pet.y);
        pet.surface = nearest;
        pet.x = Math.max(nearest.minX, Math.min(nearest.maxX, pet.x));
        pet.y = nearest.y;
        pet.state = 'spawn';
        pet.nextActionAt = performance.now() + 650;
        updatePetVisual(pet);
        spawnPetParticle(pet, '✦');
      } else {
        triggerPetReaction(pet, '♥', spec.quips[Math.floor(Math.random() * spec.quips.length)]);
      }
    });

    updatePetVisual(pet);
    spawnPetParticle(pet, '✦');
    return pet;
  }

  function spawnPetParticle(pet, text) {
    const p = document.createElement('span');
    p.className = 'pet-float-particle block text-[11px] font-bold text-[#C48B96]';
    p.textContent = text;
    pet.particlesEl.appendChild(p);
    setTimeout(() => p.remove(), 1350);
  }

  function showPetBubble(pet, text, ms = 2200) {
    pet.bubbleEl.textContent = text;
    pet.bubbleEl.classList.remove('hidden');
    if (pet.bubbleTimer) clearTimeout(pet.bubbleTimer);
    pet.bubbleTimer = setTimeout(() => {
      pet.bubbleEl.classList.add('hidden');
    }, ms);
  }

  function triggerPetReaction(pet, particle = '♥', quip = null) {
    pet.state = 'jump';
    pet.nextActionAt = performance.now() + 900;
    updatePetVisual(pet);
    spawnPetParticle(pet, particle);
    if (quip) showPetBubble(pet, quip, 2000);
  }

  function spawnStageEffect(x, y, text) {
    const fx = document.createElement('div');
    fx.className = 'fixed top-0 left-0 pointer-events-none pet-float-particle text-xs font-mono-num font-bold text-[#D99B4E]';
    fx.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y - 24)}px, 0)`;
    fx.textContent = text;
    petStage.appendChild(fx);
    setTimeout(() => fx.remove(), 1350);
  }

  function relocatePetWithEffect(pet) {
    if (pet.isDragging || pet.state === 'despawn') return;
    pet.state = 'despawn';
    pet.nextActionAt = performance.now() + 2600;
    pet.bubbleEl.classList.add('hidden');
    updatePetVisual(pet);
    spawnStageEffect(pet.x + 6, pet.y, '*poof*');
    if (pet.relocateTimer) clearTimeout(pet.relocateTimer);
    // Step 1: Despawn fade/shrink (360ms)
    pet.relocateTimer = setTimeout(() => {
      if (!petsEnabled || pet.isDragging) return;
      pet.el.style.visibility = 'hidden';
      // Step 2: Stay completely gone for 650ms before reappearing on a different box
      pet.relocateTimer = setTimeout(() => {
        if (!petsEnabled || pet.isDragging) return;
        const allSurfs = getPerchSurfaces();
        const diffSurfs = allSurfs.filter(sf => Math.abs(sf.y - pet.surface.y) > 24);
        const pool = diffSurfs.length > 0 ? diffSurfs : allSurfs;
        const nextSurf = pool[Math.floor(Math.random() * pool.length)];
        pet.surface = nextSurf;
        pet.x = Math.floor(nextSurf.minX + Math.random() * Math.max(10, nextSurf.maxX - nextSurf.minX));
        pet.y = nextSurf.y;
        pet.state = 'spawn';
        pet.nextActionAt = performance.now() + 700;
        updatePetVisual(pet);
        pet.el.style.visibility = 'visible';
        spawnStageEffect(pet.x + 6, pet.y, '✦');
      }, 650);
    }, 360);
  }

  function updatePetPosition(pet) {
    const h = pet.el.offsetHeight || 32;
    pet.el.style.transform = `translate3d(${Math.round(pet.x)}px, ${Math.round(pet.y - h)}px, 0)`;
  }

  function updatePetFacing(pet) {
    const spec = PET_SPECIES[pet.species];
    const flip = (pet.dir * (spec.facing || 1)) < 0 ? -1 : 1;
    pet.spriteEl.style.transform = `scaleX(${flip})`;
  }

  function updatePetVisual(pet) {
    const isSleep = pet.state === 'sleep';
    pet.spriteEl.style.opacity = isSleep ? '0.82' : '1';
    updatePetFacing(pet);
    const innerSvg = pet.spriteEl.firstElementChild;
    if (innerSvg) {
      innerSvg.classList.remove('pet-anim-walk', 'pet-anim-idle', 'pet-anim-jump', 'pet-anim-spawn', 'pet-anim-despawn');
      if (pet.state === 'walk') innerSvg.classList.add('pet-anim-walk');
      else if (pet.state === 'jump') innerSvg.classList.add('pet-anim-jump');
      else if (pet.state === 'spawn') innerSvg.classList.add('pet-anim-spawn');
      else if (pet.state === 'despawn') innerSvg.classList.add('pet-anim-despawn');
      else innerSvg.classList.add('pet-anim-idle');
    }
    updatePetPosition(pet);
  }

  function stepPets(now) {
    if (!petsEnabled) return;
    const dt = lastPetFrame ? Math.min(0.1, (now - lastPetFrame) / 1000) : 0.016;
    lastPetFrame = now;

    for (const pet of activePets) {
      if (pet.isDragging || pet.state === 'despawn') continue;

      if (pet.state === 'walk') {
        pet.x += pet.dir * pet.speed * dt;
        if (pet.x <= pet.surface.minX) {
          pet.x = pet.surface.minX;
          if (pet.dir !== 1) {
            pet.dir = 1;
            updatePetFacing(pet);
          }
        } else if (pet.x >= pet.surface.maxX) {
          pet.x = pet.surface.maxX;
          if (pet.dir !== -1) {
            pet.dir = -1;
            updatePetFacing(pet);
          }
        }
      }

      if (now >= pet.nextActionAt) {
        const roll = Math.random();
        if (roll < 0.42) {
          pet.state = 'walk';
          if (Math.random() < 0.4) pet.dir *= -1;
          pet.speed = 22 + Math.random() * 26;
          pet.nextActionAt = now + 2200 + Math.random() * 3400;
          updatePetVisual(pet);
        } else if (roll < 0.65) {
          pet.state = 'idle';
          pet.nextActionAt = now + 1500 + Math.random() * 2200;
          if (Math.random() < 0.45) {
            const spec = PET_SPECIES[pet.species];
            const extra = activeTimer ? ['go go go!', 'nice pace!', ...spec.quips] : spec.quips;
            showPetBubble(pet, extra[Math.floor(Math.random() * extra.length)], 2200);
          }
          updatePetVisual(pet);
        } else if (roll < 0.85) {
          if (Math.random() < 0.55) {
            relocatePetWithEffect(pet);
          } else {
            pet.state = 'jump';
            pet.nextActionAt = now + 650;
            if (Math.random() < 0.5) spawnPetParticle(pet, '♪');
            updatePetVisual(pet);
          }
        } else {
          pet.state = 'sleep';
          pet.nextActionAt = now + 2600 + Math.random() * 2400;
          spawnPetParticle(pet, 'zZz');
          updatePetVisual(pet);
        }
      } else if (pet.state === 'walk') {
        updatePetPosition(pet);
      }
    }

    petLoopRaf = requestAnimationFrame(stepPets);
  }

  function getValidSelectedPets() {
    return selectedPetKeys.filter(k => PET_SPECIES[k]);
  }

  function syncPetsUI() {
    const validCount = getValidSelectedPets().length;
    petsToggleLabel.textContent = petsEnabled ? 'Pets: On' : 'Pets: Off';
    if (selectedPetsCountBadge) selectedPetsCountBadge.textContent = String(validCount);
    if (petsModalCount) petsModalCount.textContent = `${validCount} selected`;
    if (petsEnabled) {
      petsToggleBtn.className = 'px-2 py-1 text-[#141413] bg-[#FAF9F5] border border-[#141413] hover:bg-[#141413] hover:text-[#F4F3EE] rounded-l-sm transition-colors flex items-center gap-1 text-[11px] font-mono-num';
      if (selectPetsBtn) selectPetsBtn.className = 'px-1.5 py-1 text-[#141413] bg-[#FAF9F5] border border-l-0 border-[#141413] hover:bg-[#141413] hover:text-[#F4F3EE] rounded-r-sm transition-colors flex items-center gap-1 text-[11px] font-mono-num';
    } else {
      petsToggleBtn.className = 'px-2 py-1 text-[#6B6963] bg-[#F4F3EE] border border-[#D6D4CC] hover:border-[#141413] rounded-l-sm transition-colors flex items-center gap-1 text-[11px] font-mono-num';
      if (selectPetsBtn) selectPetsBtn.className = 'px-1.5 py-1 text-[#6B6963] bg-[#F4F3EE] border border-l-0 border-[#D6D4CC] hover:border-[#141413] hover:text-[#141413] rounded-r-sm transition-colors flex items-center gap-1 text-[11px] font-mono-num';
    }
  }

  function renderPetsPickerGrid() {
    const query = (petSearchInput.value || '').trim().toLowerCase();
    const selectedSet = new Set(getValidSelectedPets());
    const entries = Object.entries(PET_SPECIES).filter(([, spec]) =>
      !query || spec.name.toLowerCase().includes(query)
    );
    petsPickerGrid.innerHTML = '';
    if (entries.length === 0) {
      petsPickerGrid.innerHTML = '<div class="col-span-full text-center text-xs text-[#6B6963] py-6">No matching Pokémon found.</div>';
      return;
    }
    entries.forEach(([key, spec]) => {
      const isSel = selectedSet.has(key);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = isSel
        ? 'relative flex flex-col items-center justify-center p-2 rounded-sm border-2 border-[#141413] bg-[#EAE8E1] text-[#141413] transition-colors'
        : 'relative flex flex-col items-center justify-center p-2 rounded-sm border border-[#D6D4CC] bg-[#F4F3EE] hover:border-[#141413] text-[#575652] hover:text-[#141413] transition-colors';
      const lvNow = Math.floor((Number(window._daylogPokeXp) || 0) / 100) + 1;
      const cardShiny = isPokeShiny(key, false);
      const indivOn = Boolean(window._daylogPokeShinySet && window._daylogPokeShinySet.has(key));
      const spriteUrl = getPokeSpriteUrl(spec, false, key);
      const shinyBadge = (lvNow >= 2 && isSel)
        ? `<span data-shiny-toggle="${key}" title="Toggle shiny for ${spec.name}" class="absolute top-0.5 left-1 text-[11px] px-1 rounded-sm cursor-pointer ${(cardShiny) ? 'text-[#D97706] font-bold' : 'text-[#8A8882] hover:text-[#141413]'}">${indivOn || window._daylogPokeShiny ? '✦' : '✧'}</span>`
        : (cardShiny ? `<span class="absolute top-1 left-1.5 text-[10px] text-[#D97706]">✦</span>` : '');
      card.innerHTML = `
        ${shinyBadge}
        <span class="absolute top-1 right-1.5 text-[10px] font-mono-num font-bold ${isSel ? 'text-[#141413]' : 'text-transparent'}">✓</span>
        <img src="${spriteUrl}" alt="${spec.name}" draggable="false" class="w-10 h-10 object-contain select-none pointer-events-none" style="image-rendering: pixelated;" />
        <span class="mt-1 text-[11px] font-mono-num font-medium truncate w-full text-center">${cardShiny ? '✦ ' : ''}${spec.name}</span>
      `;
      const shinySpan = card.querySelector('[data-shiny-toggle]');
      if (shinySpan) {
        shinySpan.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (typeof toggleIndividualShiny === 'function') toggleIndividualShiny(key);
        });
      }
      const imgEl = card.querySelector('img');
      if (imgEl) {
        imgEl.addEventListener('error', () => { imgEl.outerHTML = POKE_FALLBACK_SVG; });
      }
      card.addEventListener('click', () => {
        if (selectedSet.has(key)) {
          selectedPetKeys = selectedPetKeys.filter(k => k !== key);
        } else {
          selectedPetKeys = [...getValidSelectedPets(), key];
        }
        saveJSON(SELECTED_PETS_KEY, selectedPetKeys);
        syncPetsUI();
        renderPetsPickerGrid();
      });
      petsPickerGrid.appendChild(card);
    });
  }

  function openPetsModal() {
    petSearchInput.value = '';
    syncPetsUI();
    renderPetsPickerGrid();
    petsModal.classList.remove('hidden');
    petSearchInput.focus();
  }

  function closePetsModal() {
    petsModal.classList.add('hidden');
    if (petsEnabled) startPets();
  }

  function startPets() {
    stopPets();
    if (!petsEnabled) return;
    const pool = getValidSelectedPets();
    if (pool.length === 0) return;
    pool.forEach(sp => activePets.push(createPetInstance(sp)));
    lastPetFrame = performance.now();
    petLoopRaf = requestAnimationFrame(stepPets);
  }

  function stopPets() {
    if (petLoopRaf) {
      cancelAnimationFrame(petLoopRaf);
      petLoopRaf = null;
    }
    activePets.forEach(p => {
      if (p.bubbleTimer) clearTimeout(p.bubbleTimer);
      if (p.relocateTimer) clearTimeout(p.relocateTimer);
      p.el.remove();
    });
    activePets.length = 0;
  }

  petsToggleBtn.addEventListener('click', () => {
    petsEnabled = !petsEnabled;
    if (petsEnabled && getValidSelectedPets().length === 0) {
      selectedPetKeys = [...DEFAULT_PET_KEYS];
      saveJSON(SELECTED_PETS_KEY, selectedPetKeys);
    }
    saveJSON(PETS_KEY, petsEnabled);
    syncPetsUI();
    if (petsEnabled) {
      startPets();
      showToast('Desk pets spawned!');
    } else {
      stopPets();
      showToast('Desk pets hidden');
    }
  });

  selectPetsBtn.addEventListener('click', openPetsModal);
  closePetsModalBtn.addEventListener('click', closePetsModal);
  donePetsModalBtn.addEventListener('click', closePetsModal);
  petsModal.addEventListener('click', e => { if (e.target === petsModal) closePetsModal(); });
  petSearchInput.addEventListener('input', renderPetsPickerGrid);
  petsDefaultBtn.addEventListener('click', () => {
    selectedPetKeys = [...DEFAULT_PET_KEYS];
    saveJSON(SELECTED_PETS_KEY, selectedPetKeys);
    syncPetsUI();
    renderPetsPickerGrid();
  });
  petsRandomBtn.addEventListener('click', () => {
    const keys = Object.keys(PET_SPECIES);
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    selectedPetKeys = keys.slice(0, 3);
    saveJSON(SELECTED_PETS_KEY, selectedPetKeys);
    syncPetsUI();
    renderPetsPickerGrid();
  });
  petsClearBtn.addEventListener('click', () => {
    selectedPetKeys = [];
    saveJSON(SELECTED_PETS_KEY, selectedPetKeys);
    syncPetsUI();
    renderPetsPickerGrid();
  });

  syncPetsUI();
  if (petsEnabled) startPets();
