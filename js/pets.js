/* DayLog — Roaming desk pets */

  // ==========================================
  // Pixel-Art Roaming Desk Pets (Spawn & Roam on Boxes!)
  // ==========================================
  const PETS_KEY = 'daylog_pets_v1';
  const SELECTED_PETS_KEY = 'daylog_selected_pets_v1';
  const DEFAULT_PET_KEYS = ['pichu', 'eevee', 'bulbasaur'];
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
    zorua: { name: 'Zorua', dex: 570, facing: -1, quips: ['yip~', '*trickster*', 'sneaky!', 'nice!'] },
    // Evolved forms
    pichuEvo: undefined,
    raichu: { name: 'Raichu', dex: 26, facing: -1, quips: ['raichu!', '*bolt!*', 'charged up!', 'pika-pika!!'] },
    ivysaur: { name: 'Ivysaur', dex: 2, facing: -1, quips: ['ivy~', '*bud grow*', 'rooted focus!', 'steady!'] },
    venusaur: { name: 'Venusaur', dex: 3, facing: -1, quips: ['venu~', '*bloom*', 'in full bloom!', 'sunlight~'] },
    charmeleon: { name: 'Charmeleon', dex: 5, facing: -1, quips: ['char~!', '*blaze*', 'heating up!', 'ready!'] },
    charizard: { name: 'Charizard', dex: 6, facing: -1, quips: ['CHAR!', '*roar*', 'full power!', 'soar~!'] },
    wartortle: { name: 'Wartortle', dex: 8, facing: -1, quips: ['war~', '*shell guard*', 'cool head!', 'keep going!'] },
    blastoise: { name: 'Blastoise', dex: 9, facing: -1, quips: ['blastoise!', '*cannon*', 'steady flow!', 'splash!!'] },
    bayleef: { name: 'Bayleef', dex: 153, facing: -1, quips: ['bay~', '*leaf scent*', 'fresh energy!', 'nice!'] },
    meganium: { name: 'Meganium', dex: 154, facing: -1, quips: ['mega~', '*petal bloom*', 'gentle strength', 'bloom!'] },
    quilava: { name: 'Quilava', dex: 156, facing: -1, quips: ['quila~', '*flame ring*', 'warm focus!', 'go!'] },
    typhlosion: { name: 'Typhlosion', dex: 157, facing: -1, quips: ['typhlo!', '*inferno*', 'blazing pace!', 'woohoo!'] },
    croconaw: { name: 'Croconaw', dex: 159, facing: -1, quips: ['croco~', '*snap*', 'bite-sized tasks!', 'yay!'] },
    feraligatr: { name: 'Feraligatr', dex: 160, facing: -1, quips: ['feral!', '*hydro*', 'power surge!', 'roar~'] },
    combusken: { name: 'Combusken', dex: 256, facing: -1, quips: ['comb~', '*kick!*', 'sharp focus!', 'hi-ya!'] },
    blaziken: { name: 'Blaziken', dex: 257, facing: -1, quips: ['BLAZE!', '*flame kick*', 'on fire!!', 'yess!'] },
    marshtomp: { name: 'Marshtomp', dex: 259, facing: -1, quips: ['marsh~', '*mud splash*', 'grounded!', 'steady!'] },
    swampert: { name: 'Swampert', dex: 260, facing: -1, quips: ['swamp~', '*wave*', 'unstoppable!', 'splash!!'] },
    prinplup: { name: 'Prinplup', dex: 394, facing: -1, quips: ['prin~', '*waddle*', 'practice makes', 'perfect!'] },
    empoleon: { name: 'Empoleon', dex: 395, facing: -1, quips: ['empoleon!', '*aqua blade*', 'dignified focus', 'splendid!'] },
    wigglytuff: { name: 'Wigglytuff', dex: 40, facing: -1, quips: ['wiggly~', '♪ lullaby ♪', 'break time!', '*puff*'] },
    persian: { name: 'Persian', dex: 53, facing: -1, quips: ['meow~', '*purr*', 'smooth operator', 'cha-ching!'] },
    arcanine: { name: 'Arcanine', dex: 59, facing: -1, quips: ['ARF!', '*flame mane*', 'legendary pace!', 'go go!'] },
    slowbro: { name: 'Slowbro', dex: 80, facing: -1, quips: ['slow~', '*yawn*', 'deep focus', 'chill~'] },
    dragonair: { name: 'Dragonair', dex: 148, facing: -1, quips: ['dra~', '*glide*', 'mystic flow', 'soar~'] },
    dragonite: { name: 'Dragonite', dex: 149, facing: -1, quips: ['DRAGONITE!', '*wing gust*', 'heroic focus!', 'yay!!'] },
    togetic: { name: 'Togetic', dex: 180, facing: -1, quips: ['toge~', '✦ lucky ✦', 'joyful work!', '*float*'] },
    lucario: { name: 'Lucario', dex: 448, facing: -1, quips: ['aura!!', '*aura sphere*', 'sense the goal!', 'focus!'] },
    zoroark: { name: 'Zoroark', dex: 571, facing: -1, quips: ['zoro~', '*illusion*', 'clever focus!', 'nice!'] }
  };
  delete PET_SPECIES.pichuEvo;

  const PET_EVOLUTIONS = {
    pichu: [{ at: 8, to: 'pikachu' }],
    pikachu: [{ at: 16, to: 'raichu' }],
    bulbasaur: [{ at: 12, to: 'ivysaur' }],
    ivysaur: [{ at: 24, to: 'venusaur' }],
    charmander: [{ at: 12, to: 'charmeleon' }],
    charmeleon: [{ at: 24, to: 'charizard' }],
    squirtle: [{ at: 12, to: 'wartortle' }],
    wartortle: [{ at: 24, to: 'blastoise' }],
    eevee: [{ at: 16, choices: ['vaporeon', 'jolteon', 'flareon'] }],
    chikorita: [{ at: 12, to: 'bayleef' }],
    bayleef: [{ at: 24, to: 'meganium' }],
    cyndaquil: [{ at: 12, to: 'quilava' }],
    quilava: [{ at: 24, to: 'typhlosion' }],
    totodile: [{ at: 12, to: 'croconaw' }],
    croconaw: [{ at: 24, to: 'feraligatr' }],
    torchic: [{ at: 16, to: 'combusken' }],
    combusken: [{ at: 30, to: 'blaziken' }],
    mudkip: [{ at: 16, to: 'marshtomp' }],
    marshtomp: [{ at: 30, to: 'swampert' }],
    piplup: [{ at: 16, to: 'prinplup' }],
    prinplup: [{ at: 30, to: 'empoleon' }],
    jigglypuff: [{ at: 18, to: 'wigglytuff' }],
    meowth: [{ at: 18, to: 'persian' }],
    growlithe: [{ at: 20, to: 'arcanine' }],
    slowpoke: [{ at: 18, to: 'slowbro' }],
    dratini: [{ at: 18, to: 'dragonair' }],
    dragonair: [{ at: 30, to: 'dragonite' }],
    togepi: [{ at: 14, to: 'togetic' }],
    riolu: [{ at: 20, to: 'lucario' }],
    zorua: [{ at: 20, to: 'zoroark' }]
  };

  // Shiny is earned only from rare wild encounters (~8%), stored per pet in petRoster.
  function isPokeShiny(speciesKey, forceShiny = false) {
    if (forceShiny) return true;
    if (!speciesKey || typeof petRoster === 'undefined' || !petRoster) return false;
    return Boolean(petRoster[speciesKey] && petRoster[speciesKey].shiny);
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

  function createPetInstance(speciesKey, opts = {}) {
    const spec = PET_SPECIES[speciesKey];
    const surface = pickSurface(true);
    const startX = Math.floor(surface.minX + Math.random() * Math.max(10, surface.maxX - surface.minX));
    const showShiny = opts.shiny !== undefined ? Boolean(opts.shiny) : isPokeShiny(speciesKey, false);
    const el = document.createElement('button');
    el.type = 'button';
    el.title = `${showShiny ? '✦ ' : ''}${spec.name}${opts.wild ? ' (Wild!)' : ''} — click to boop, drag to move!`;
    el.className = 'fixed top-0 left-0 pointer-events-auto cursor-grab active:cursor-grabbing focus:outline-none select-none';
    el.innerHTML = `
      <div class="relative flex flex-col items-center">
        <div class="pet-bubble ${showShiny ? '' : 'hidden'} mb-1 px-2 py-0.5 rounded-sm bg-[#FAF9F5] border border-[#141413] text-[#141413] text-[10px] font-mono-num font-semibold whitespace-nowrap">${showShiny ? '✦ Wild shiny!' : ''}</div>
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
      particlesEl: el.querySelector('.pet-particles'),
      isWild: Boolean(opts.wild)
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
    return selectedPetKeys.filter(k => PET_SPECIES[k] && (typeof unlockedPetKeys === 'undefined' || unlockedPetKeys.includes(k)));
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
    if (typeof window.renderPetRosterGrid === 'function') {
      window.renderPetRosterGrid();
      return;
    }
    // Fallback before pet-rpg.js loads: show starters only
    petsPickerGrid.innerHTML = '';
    getValidSelectedPets().forEach(key => {
      const spec = PET_SPECIES[key];
      if (!spec) return;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'pet-roster-card rounded-sm border-2 border-[#141413] bg-[#EAE8E1] text-[#141413]';
      card.innerHTML = `<img src="${getPokeSpriteUrl(spec, false, key)}" alt="${spec.name}" class="w-10 h-10 object-contain" style="image-rendering:pixelated;" /><span class="text-[11px] font-mono-num">${spec.name}</span>`;
      petsPickerGrid.appendChild(card);
    });
  }

  function openPetsModal() {
    petSearchInput.value = '';
    syncPetsUI();
    if (typeof syncRpgUI === 'function') syncRpgUI();
    setPetsTab('box');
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
    if (petsEnabled && getValidSelectedPets().length === 0 && typeof unlockedPetKeys !== 'undefined') {
      selectedPetKeys = unlockedPetKeys.slice(0, DESK_LIMIT);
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

  // Pets spawn after pet-rpg.js initializes and reconciles the unlocked roster.
