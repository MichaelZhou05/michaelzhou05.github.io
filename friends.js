/**
 * The fun layer: a cat that follows your cursor, a pixel icon on every heading,
 * a moon that turns the stars on, a handheld hiding a second palette, and
 * nine secrets to stumble into.
 */
import { SPRITES, spriteSvg } from './sprites.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const STORE_KEY = 'mz.secrets';

/**
 * Icon colours are the console palette from `styles.css` — the plastic, the
 * print and the lights.
 */
const SECRETS = [
  { id: 'cat', icon: 'catSit', color: '#e8e4f4', label: 'THE CAT PURRS' },
  { id: 'moon', icon: 'moon', color: '#ffb000', label: 'LIGHTS OUT, STARS ON' },
  { id: 'star', icon: 'star', color: '#ffb000', label: 'WISH GRANTED' },
  { id: 'cursor', icon: 'crt', color: '#8a849f', label: 'SECRET BOOT LOG' },
  { id: 'konami', icon: 'dpad', color: '#e60012', label: 'ARCADE MODE', hint: '↑↑↓↓←→←→ B A' },
  { id: 'cart', icon: 'cartridge', color: '#b0a8c8', label: 'BLEW THE DUST OUT' },
  { id: 'sound', icon: 'note', color: '#7b68ee', label: 'SOUND TEST' },
  { id: 'espresso', icon: 'coffeeCup', color: '#e8e4f4', label: 'GOD SHOT' },
  { id: 'koi', icon: 'fish', color: '#7cc7f5', label: 'THE SCREEN HOLDS WATER' },
];

const found = new Set(JSON.parse(localStorage.getItem(STORE_KEY) || '[]'));

/* ---------------------------------------------------------------- secrets */

function renderSecrets() {
  const list = document.getElementById('secrets-list');
  if (!list) return;
  list.innerHTML = SECRETS.map((secret) => {
    const isFound = found.has(secret.id);
    // Unfound secrets all wear the same "?" block and "???" text, so the list
    // reads as a collection with gaps in it rather than a list of spoilers.
    // The konami entry is the one deliberate hint.
    const icon = isFound
      ? spriteSvg(secret.icon, { scale: 2, color: secret.color })
      : spriteSvg('mystery', { scale: 2, palette: { y: '#2e2a3a', d: '#14121b' } });
    return `<li class="${isFound ? 'is-found' : ''}">
      <i class="secret-icon">${icon}</i>
      <span>${isFound ? secret.label : (secret.hint || '???')}</span>
    </li>`;
  }).join('');

  const count = SECRETS.filter((secret) => found.has(secret.id)).length;
  document.getElementById('secrets-count').textContent = String(count);
  const total = document.getElementById('secrets-total');
  if (total) total.textContent = String(SECRETS.length);
  document.getElementById('secrets-bar').style.width = `${(count / SECRETS.length) * 100}%`;
  document.querySelector('.secrets-panel')?.classList.toggle('all-found', count === SECRETS.length);
}

function unlock(id) {
  if (found.has(id)) return;
  found.add(id);
  localStorage.setItem(STORE_KEY, JSON.stringify([...found]));
  renderSecrets();
  toast(SECRETS.find((secret) => secret.id === id));
  // First find per browser. analytics.js makes this a no-op under ?notrack.
  window.mzTrack?.('secret-found', {
    secret: id,
    found: SECRETS.filter((secret) => found.has(secret.id)).length,
    total: SECRETS.length,
  });
}

function toast(secret) {
  if (!secret) return;
  const node = document.createElement('div');
  node.className = 'secret-toast';
  node.innerHTML = `<span class="title-icon">${spriteSvg(secret.icon, { scale: 2, color: secret.color })}</span>
    <div><small>SECRET FOUND</small><strong>${secret.label}</strong></div>`;
  document.body.append(node);
  requestAnimationFrame(() => node.classList.add('is-in'));
  setTimeout(() => {
    node.classList.remove('is-in');
    setTimeout(() => node.remove(), 400);
  }, 2800);
}

/* ------------------------------------------------------------ icon slots */

/**
 * Every heading and index entry names its own sprite through `data-icon`, so
 * the rail stops being a column of identical stars: the d-pad is navigation,
 * the sword is the quest, the key is the secrets, and so on. `has-icon` retires
 * the CSS star fallback only once the real thing is in place.
 */
function paintIcons() {
  document.querySelectorAll('[data-icon]').forEach((host) => {
    const name = host.dataset.icon;
    if (!SPRITES[name]) return;
    const slot = document.createElement('span');
    slot.className = host.tagName === 'A' ? 'nav-icon' : 'title-icon';
    slot.innerHTML = spriteSvg(name, { scale: 2, color: host.dataset.iconColor });
    host.prepend(slot);
    host.classList.add('has-icon');
  });
}

/* -------------------------------------------------------------------- cat */

/**
 * The house cat. Not a cursor-chaser: it mostly lives its own life — sleeping
 * in quiet corners, waking to patrol, grooming — and only takes a real
 * interest in the pointer when you pet it (click), after which it follows for
 * a while, gets bored, and pads back to bed.
 *
 * Movement is a tiny steering model (velocity eased toward a target) and the
 * sprite comes off a classic oneko sheet (the "maria" skin — white coat, tan
 * saddles, little red collar): 32×32 cells, all eight compass directions drawn
 * natively, plus the sleep / groom / alert / yawn poses the states borrow.
 */
function spawnCat() {
  const cat = document.createElement('div');
  cat.className = 'oneko';
  cat.setAttribute('role', 'img');
  cat.setAttribute('aria-label', 'A pixel cat that lives on this page');
  cat.innerHTML = '<div class="oneko-bubble" hidden></div><div class="oneko-body"></div>';
  document.body.append(cat);

  const body = cat.querySelector('.oneko-body');
  const bubble = cat.querySelector('.oneko-bubble');
  const statusReadout = document.getElementById('cat-status');

  // The sheet is an 8×4 grid of 32px cells, scaled a notch under the site's
  // 2× pixel grid so the cat reads as a critter, not a mascot.
  const CELL = 32;
  const ZOOM = 1.8;
  const BOX_W = CELL * ZOOM;
  const BOX_H = CELL * ZOOM;
  body.style.width = `${BOX_W}px`;
  body.style.height = `${BOX_H}px`;
  body.style.backgroundImage = "url('./assets/oneko-maria.png')";
  body.style.backgroundSize = `${CELL * 8 * ZOOM}px ${CELL * 4 * ZOOM}px`;

  /** [col, row] cells on the sheet, per pose — the adryd oneko.js layout. */
  const POSE = {
    idle: [[3, 3]],
    alert: [[7, 3]],
    yawn: [[3, 2]],
    sleep: [[2, 0], [2, 1]],
    groom: [[5, 0], [6, 0], [7, 0]],
    N: [[1, 2], [1, 3]],
    NE: [[0, 2], [0, 3]],
    E: [[3, 0], [3, 1]],
    SE: [[5, 1], [5, 2]],
    S: [[6, 3], [7, 2]],
    SW: [[5, 3], [6, 1]],
    W: [[4, 2], [4, 3]],
    NW: [[1, 0], [1, 1]],
  };

  const rand = (lo, hi) => lo + Math.random() * (hi - lo);

  const state = {
    mode: 'sleep',
    x: 0, y: 0,
    tx: 0, ty: 0,
    pose: '', poseFrame: 0, gait: 0,
    heading: 'S',
    modeTime: 0, until: 0,
    awake: 0,           // seconds since it last slept — drives the pull back to bed
    squash: 0,          // seconds of arrival-squash left
    happyUntil: 0,      // while petting, CSS owns the body transform
    zTimer: 0, zNext: rand(2, 4),
    flickTimer: 0, flickNext: rand(1.6, 3.4), flicking: 0,
    plan: null,
    pointer: {
      x: window.scrollX + window.innerWidth / 2,
      y: window.scrollY + window.innerHeight / 2,
      seen: false,
    },
  };

  const setPose = (name, frame = 0) => {
    const cells = POSE[name];
    const index = frame % cells.length;
    if (state.pose === name && state.poseFrame === index) return;
    state.pose = name;
    state.poseFrame = index;
    const [col, row] = cells[index];
    body.style.backgroundPosition = `${-col * CELL * ZOOM}px ${-row * CELL * ZOOM}px`;
  };

  const setStatus = (text) => {
    if (statusReadout) statusReadout.textContent = text;
  };

  /**
   * Sleeping spots hug the edges of whatever part of the page is currently in
   * view (the cat lives in document coordinates now, so it stays put and
   * scrolls away with the cards). Each candidate is vetted with
   * elementsFromPoint so the cat never dozes off on top of a link or button.
   */
  function pickSleepSpot() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const m = 12;
    const spots = [
      { x: m, y: h - BOX_H - m },
      { x: w - BOX_W - m, y: h - BOX_H - m },
      { x: w * 0.5 - BOX_W / 2, y: h - BOX_H - m },
      { x: m, y: h * 0.55 },
      { x: w - BOX_W - m, y: h * 0.4 },
      { x: w - BOX_W - m, y: m + 48 },
      { x: m, y: m + 48 },
    ].sort(() => Math.random() - 0.5);
    for (const spot of spots) {
      // elementsFromPoint wants viewport coordinates, so vet before offsetting.
      const busy = document.elementsFromPoint(spot.x + BOX_W / 2, spot.y + BOX_H / 2)
        .some((el) => el !== cat && !cat.contains(el)
          && el.closest?.('a, button, input, select, textarea, summary, [role="button"], canvas, .secret-toast'));
      if (!busy) return { x: spot.x + window.scrollX, y: spot.y + window.scrollY };
    }
    return { x: window.scrollX + w - BOX_W - m, y: window.scrollY + h - BOX_H - m };
  }

  function wanderTarget() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const sx = window.scrollX;
    const sy = window.scrollY;
    for (let tries = 0; tries < 8; tries += 1) {
      const x = sx + rand(16, w - BOX_W - 16);
      const y = sy + rand(64, h - BOX_H - 16);
      const trip = Math.hypot(x - state.x, y - state.y);
      if (trip > 130 && trip < 520) return { x, y };
    }
    return { x: sx + rand(16, w - BOX_W - 16), y: sy + rand(64, h - BOX_H - 16) };
  }

  function enter(mode) {
    state.mode = mode;
    state.modeTime = 0;
    switch (mode) {
      case 'sleep':
        state.awake = 0;
        state.zTimer = 0;
        setStatus('sleeping');
        break;
      case 'wake':
        // Pet it awake and it skips the yawn — you have its full attention.
        state.until = state.plan === 'follow' ? 0.55 : 1.15;
        setStatus('waking up');
        break;
      case 'idle':
        state.until = rand(2, 5);
        setStatus('loafing');
        break;
      case 'groom':
        state.until = rand(2.2, 4);
        setStatus('grooming');
        break;
      case 'wander': {
        const spot = wanderTarget();
        state.tx = spot.x;
        state.ty = spot.y;
        state.until = 18;
        setStatus('on patrol');
        break;
      }
      case 'follow':
        state.until = rand(7, 13);
        setStatus('following you');
        break;
      case 'shy':
        state.until = rand(4, 8);
        setStatus('keeping an eye on you');
        break;
      case 'return': {
        const spot = pickSleepSpot();
        state.tx = spot.x;
        state.ty = spot.y;
        state.until = 25;
        setStatus('heading to bed');
        break;
      }
      case 'curl':
        state.until = 1.2;
        setStatus('getting comfy');
        break;
      default:
        break;
    }
  }

  /**
   * Movement is the classic oneko clock: on every 100ms tick the cat hops a
   * fixed step straight at its target and the gait advances one frame. No
   * velocity, no easing — direction changes land instantly, which is exactly
   * the shifty, mechanical charm of the original.
   */
  const STEP = {
    follow: 22, // flat out after the cursor
    trot: 12, // closing in
    shy: 11,
    wander: 7, // an amble
    return: 9,
  };

  const SECTOR = {
    0: 'E', 1: 'SE', 2: 'S', 3: 'SW', 4: 'W',
    '-1': 'NE', '-2': 'N', '-3': 'NW', '-4': 'W',
  };

  /** One tick of travel. Returns the distance still to cover (0 = arrived). */
  function moveTick(stepPx) {
    const dx = state.tx - state.x;
    const dy = state.ty - state.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return 0;
    state.heading = SECTOR[Math.round(Math.atan2(dy, dx) / (Math.PI / 4))];
    state.gait += 1;
    setPose(state.heading, state.gait);
    if (dist <= stepPx) {
      state.x = state.tx;
      state.y = state.ty;
      return 0;
    }
    state.x += (dx / dist) * stepPx;
    state.y += (dy / dist) * stepPx;
    return dist - stepPx;
  }

  /** A pixel "z" that drifts up off the sleeping loaf. */
  function floatZ() {
    const z = document.createElement('span');
    z.className = 'oneko-z';
    z.textContent = Math.random() < 0.25 ? 'Z' : 'z';
    z.style.left = `${state.x + 40}px`;
    z.style.top = `${state.y + 16}px`;
    document.body.append(z);
    setTimeout(() => z.remove(), 2100);
  }

  const arrive = () => {
    state.squash = 0.2;
  };

  /** The idle decider — the older the wake, the stronger the pull back to bed. */
  function decideNext() {
    if (state.plan) {
      const plan = state.plan;
      state.plan = null;
      enter(plan);
      return;
    }
    const sleepy = Math.min(0.72, state.awake / 50);
    const roll = Math.random();
    if (roll < sleepy) enter('return');
    else if (roll < sleepy + 0.2) enter('groom');
    else if (roll < sleepy + 0.32 && state.pointer.seen) enter('shy');
    else enter('wander');
  }

  window.addEventListener('pointermove', (event) => {
    state.pointer.x = event.pageX;
    state.pointer.y = event.pageY;
    state.pointer.seen = true;
  }, { passive: true });

  cat.addEventListener('click', () => {
    unlock('cat');
    cat.classList.add('is-happy');
    state.happyUntil = performance.now() + 620;
    body.style.transform = '';
    setTimeout(() => cat.classList.remove('is-happy'), 620);

    if (state.mode === 'sleep' || state.mode === 'curl') {
      say('mrrp?!');
      state.plan = 'follow';
      enter('wake');
    } else {
      say(['MEOW!', 'purrrr~', 'nyaa!', 'hi :3', '*headbutt*'][Math.floor(Math.random() * 5)]);
      state.plan = null;
      enter('follow');
    }
  });

  let bubbleTimer;
  function say(text) {
    bubble.textContent = text;
    bubble.hidden = false;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { bubble.hidden = true; }, 1600);
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      state.x = Math.min(state.x, document.documentElement.clientWidth - BOX_W - 6);
      state.y = Math.min(state.y, document.documentElement.scrollHeight - BOX_H - 6);
      if (state.mode === 'sleep' || state.mode === 'curl') enter('return');
    }, 250);
  });

  const TICK = 0.1; // the oneko heartbeat

  function tick() {
    state.modeTime += TICK;
    if (state.mode !== 'sleep') state.awake += TICK;
    if (state.squash > 0) state.squash -= TICK;

    switch (state.mode) {
      case 'sleep': {
        setPose('sleep', Math.floor(state.modeTime / 1.1));
        state.zTimer += TICK;
        if (state.zTimer > state.zNext) {
          state.zTimer = 0;
          state.zNext = rand(2.4, 4.2);
          floatZ();
        }
        // It wakes itself now and then — average of ~40s once it's settled in.
        if (state.modeTime > 14 && Math.random() < TICK / 40) {
          state.plan = Math.random() < 0.72 ? 'wander' : 'shy';
          enter('wake');
        }
        break;
      }

      case 'wake': {
        setPose(state.modeTime < 0.5 ? 'alert' : 'yawn');
        if (state.modeTime >= state.until) {
          if (state.plan) decideNext();
          else enter('idle');
        }
        break;
      }

      case 'idle': {
        state.flickTimer += TICK;
        if (state.flicking > 0) {
          // A single wash of the paw — three frames, then back to the loaf.
          state.flicking -= TICK;
          setPose('groom', Math.floor((0.9 - state.flicking) / 0.3));
        } else {
          setPose('idle');
          if (state.flickTimer > state.flickNext) {
            state.flickTimer = 0;
            state.flickNext = rand(2.2, 4.5);
            state.flicking = 0.9;
          }
        }
        if (state.modeTime >= state.until) decideNext();
        break;
      }

      case 'groom': {
        setPose('groom', Math.floor(state.modeTime / 0.3));
        if (state.modeTime >= state.until) enter('idle');
        break;
      }

      case 'wander': {
        const left = moveTick(STEP.wander);
        if (left === 0 || state.modeTime > state.until) {
          arrive();
          if (Math.random() < 0.3) state.plan = 'wander';
          enter('idle');
        }
        break;
      }

      case 'follow':
      case 'shy': {
        // Follow means "up close"; shy means "along at a polite distance".
        const keep = state.mode === 'follow' ? 34 : 150;
        const px = state.pointer.x - (state.x + BOX_W / 2);
        const py = state.pointer.y - (state.y + BOX_H / 2);
        const gap = Math.hypot(px, py);
        if (gap > keep + 14) {
          state.tx = state.x + px * ((gap - keep) / gap);
          state.ty = state.y + py * ((gap - keep) / gap);
          moveTick(state.mode !== 'follow' ? STEP.shy : gap > 200 ? STEP.follow : STEP.trot);
        } else {
          // Close enough: settle and watch, with the odd wash of a paw.
          state.flickTimer += TICK;
          if (state.flicking > 0) {
            state.flicking -= TICK;
            setPose('groom', Math.floor((0.9 - state.flicking) / 0.3));
          } else {
            setPose('idle');
            if (state.flickTimer > 1.8) {
              state.flickTimer = 0;
              state.flicking = 0.9;
            }
          }
        }
        if (state.modeTime >= state.until) {
          state.plan = Math.random() < 0.55 ? 'return' : null;
          enter('idle');
        }
        break;
      }

      case 'return': {
        const left = moveTick(STEP.return);
        if (left === 0 || state.modeTime > state.until) {
          arrive();
          enter('curl');
        }
        break;
      }

      case 'curl': {
        setPose('yawn');
        if (state.modeTime >= state.until) enter('sleep');
        break;
      }

      default:
        break;
    }

    // Keep it inside the page no matter what the document does.
    state.x = Math.max(4, Math.min(document.documentElement.clientWidth - BOX_W - 4, state.x));
    state.y = Math.max(4, Math.min(document.documentElement.scrollHeight - BOX_H - 4, state.y));
  }

  let previous = performance.now();
  let bank = 0;
  function step(now) {
    // Bank real time, spend it in fixed ticks; the cap stops a background
    // tab from fast-forwarding the cat across the screen on return.
    bank = Math.min(bank + (now - previous) / 1000, 0.4);
    previous = now;
    while (bank >= TICK) {
      bank -= TICK;
      tick();
    }

    // The frames carry the animation; the only transforms left are the
    // arrival squash and (via CSS) the pet-bounce, which owns the body
    // while it plays.
    if (performance.now() >= state.happyUntil) {
      body.style.transform = state.squash > 0 ? 'scaleY(0.9)' : '';
    }
    cat.style.transform = `translate3d(${Math.round(state.x)}px, ${Math.round(state.y)}px, 0)`;
    requestAnimationFrame(step);
  }

  // It starts the way it means to go on: asleep in a corner.
  const bed = pickSleepSpot();
  state.x = bed.x;
  state.y = bed.y;
  state.tx = bed.x;
  state.ty = bed.y;
  enter('sleep');
  cat.style.transform = `translate3d(${Math.round(state.x)}px, ${Math.round(state.y)}px, 0)`;

  if (!reduceMotion) {
    requestAnimationFrame(step);
  } else {
    setPose('idle');
    setStatus('loafing');
  }
}

/* ------------------------------------------------------------- decoration */

const DOODLES = [
  { sprite: 'star', color: '#ffb000', scale: 2 },
  { sprite: 'star', color: '#7b68ee', scale: 2 },
  { sprite: 'sparkle', color: '#b8a9ff', scale: 2 },
  { sprite: 'star', color: '#2ed573', scale: 2 },
  { sprite: 'sparkle', color: '#e85d04', scale: 2 },
];

function scatterDoodles() {
  document.querySelectorAll('[data-doodle]').forEach((slot, index) => {
    const preset = DOODLES[index % DOODLES.length];
    const custom = slot.dataset.doodle;
    const name = SPRITES[custom] ? custom : preset.sprite;
    slot.innerHTML = spriteSvg(name, {
      scale: Number(slot.dataset.scale) || preset.scale,
      color: slot.dataset.color || preset.color,
    });
    slot.style.animationDelay = `${(index % 7) * 0.42}s`;
  });
}

/** One doodle in the page is a wish — clicking it bursts into sparkles. */
function wireWishStar() {
  const star = document.querySelector('[data-secret="star"]');
  if (!star) return;
  star.addEventListener('click', () => {
    const rect = star.getBoundingClientRect();
    burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#ffb000', 14);
    unlock('star');
  });
}

/** `color` may be one colour or a few — an array deals itself around the ring. */
function burst(x, y, color, count = 10, shapes = ['heart', 'sparkle']) {
  if (reduceMotion) return;
  const colors = Array.isArray(color) ? color : [color];
  for (let index = 0; index < count; index += 1) {
    const bit = document.createElement('span');
    bit.className = 'confetti-bit';
    bit.innerHTML = spriteSvg(index % 3 === 0 ? shapes[0] : shapes[1], { scale: 2, color: colors[index % colors.length] });
    const angle = (Math.PI * 2 * index) / count + Math.random();
    const power = 40 + Math.random() * 90;
    bit.style.setProperty('--dx', `${Math.cos(angle) * power}px`);
    bit.style.setProperty('--dy', `${Math.sin(angle) * power - 40}px`);
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    document.body.append(bit);
    setTimeout(() => bit.remove(), 1100);
  }
}

/** Grey sparkles only — what comes out of a cartridge is dust, not confetti. */
const puff = (x, y) => burst(x, y, '#8a849f', 7, ['sparkle', 'sparkle']);

/* ------------------------------------------------------------- moon/stars */

function wireMoon() {
  const moon = document.querySelector('.moon-toggle');
  if (!moon) return;
  moon.innerHTML = spriteSvg('moon', { scale: 2, color: '#f4e7a8' });

  const field = document.createElement('div');
  field.className = 'starfield';
  field.setAttribute('aria-hidden', 'true');
  // The field covers the whole document now, so keep the per-screen density:
  // ~46 stars for every viewport of scroll, not 46 stretched over the page.
  const screens = Math.max(1, Math.round(document.body.scrollHeight / window.innerHeight));
  field.innerHTML = Array.from({ length: 46 * screens }, () => {
    const size = Math.random() < 0.22 ? 3 : Math.random() < 0.6 ? 2 : 1;
    return `<i style="left:${(Math.random() * 100).toFixed(2)}%;top:${(Math.random() * 100).toFixed(2)}%;
      width:${size}px;height:${size}px;animation-delay:${(Math.random() * 4).toFixed(2)}s;
      opacity:${(0.35 + Math.random() * 0.6).toFixed(2)}"></i>`;
  }).join('');
  document.body.prepend(field);

  const apply = (on) => {
    document.body.classList.toggle('stars-on', on);
    moon.setAttribute('aria-pressed', String(on));
    moon.title = on ? 'Turn the stars off' : 'Turn the stars on';
  };
  apply(localStorage.getItem('mz.stars') !== 'off');

  moon.addEventListener('click', () => {
    const on = !document.body.classList.contains('stars-on');
    apply(on);
    localStorage.setItem('mz.stars', on ? 'on' : 'off');
    const rect = moon.getBoundingClientRect();
    burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#ffb000', 8);
    unlock('moon');
  });
}

/**
 * Rare on purpose: a meteor every nine seconds is a schedule, not a wonder.
 * Each one rolls its own size, speed and trajectory, and the motion is driven
 * here via the Web Animations API — WAAPI outranks the CSS class animation, so
 * the old hardcoded (260px, 190px) keyframe never wins.
 */
function shootingStars() {
  if (reduceMotion) return;
  const spawn = () => {
    if (!document.hidden && document.body.classList.contains('stars-on')) {
      const star = document.createElement('span');
      star.className = 'shooting-star';
      const size = 1 + Math.floor(Math.random() * 3);
      star.style.width = `${size}px`;
      star.style.height = `${size}px`;
      star.style.left = `${20 + Math.random() * 60}vw`;
      star.style.top = `${Math.random() * 40}vh`;
      document.body.append(star);

      const angle = (20 + Math.random() * 20) * (Math.PI / 180); // below horizontal
      const length = 200 + Math.random() * 220;
      const duration = 1100 + Math.random() * 800;
      star.animate([
        { transform: 'translate(0, 0)', opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { transform: `translate(${Math.cos(angle) * length}px, ${Math.sin(angle) * length}px)`, opacity: 0 },
      ], { duration, easing: 'ease-out' }).onfinish = () => star.remove();
      setTimeout(() => star.remove(), duration + 500); // belt for the onfinish braces
    }
    setTimeout(spawn, 14000 + Math.random() * 10000);
  };
  setTimeout(spawn, 14000 + Math.random() * 10000);
}

/* ------------------------------------------------------------ do not press */

/**
 * The button asks to be left alone, which is the most reliable way ever found
 * to get a button pressed. It takes three presses to go off: each one swaps
 * the card's copy for a sterner warning and escalates the hazard dressing,
 * and the third opens the payoff in a new tab — the joke is only funny if it
 * does not take the page away from you, and a `window.open` from inside the
 * click keeps the destination out of the status bar on the way in. Afterwards
 * the button is simply broken — grey, dead, smoking. State lives here, not in
 * storage, so a refresh rearms it from the top.
 */
function wireDoNotPress() {
  const button = document.getElementById('dnp-button');
  if (!button) return;
  const block = button.closest('.dnp-block');
  const status = block?.querySelector('.dnp-status');
  const copy = block?.querySelector('.dnp-copy');
  const note = block?.querySelector('.dnp-note');

  const STAGES = [
    {
      status: 'system armed',
      copy: 'There is nothing good behind this button. Go and find one of the secrets instead.',
      label: 'DO NOT PRESS',
      note: 'authorized personnel only',
    },
    {
      status: 'breach detected',
      copy: 'Hey! Don’t press it again.',
      label: 'DO NOT PRESS AGAIN',
      note: 'this is your only warning',
    },
    {
      status: 'final warning',
      copy: 'I’m warning you. DO NOT PRESS ME AGAIN.',
      label: 'STOP. PRESSING. ME.',
      note: 'security has been notified',
    },
    {
      status: 'system offline',
      copy: 'I told you..... (¬_¬)',
      label: 'OUT OF ORDER',
      note: 'you broke it. well done',
    },
  ];

  const setStage = (stage) => {
    if (status) status.innerHTML = '<i aria-hidden="true"></i>' + stage.status;
    if (copy) copy.textContent = stage.copy;
    if (note) note.textContent = stage.note;
    button.textContent = stage.label;
  };

  const shake = () => {
    if (!block) return;
    block.classList.remove('is-shaking');
    void block.offsetWidth; // restart the shake if it is already running
    block.classList.add('is-shaking');
  };

  let presses = 0;

  button.addEventListener('click', () => {
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    presses += 1;
    shake();

    if (presses === 1) {
      setStage(STAGES[1]);
      block?.classList.add('is-warned');
      burst(x, rect.top, '#ffb000', 8);
      return;
    }

    if (presses === 2) {
      setStage(STAGES[2]);
      block?.classList.add('is-critical');
      burst(x, rect.top, ['#e60012', '#ffb000'], 10);
      return;
    }

    // Strike three: it blows on the spot. One frame of glitch and confetti,
    // and by the time the page steadies the button is already a grey brick —
    // cracked, cobwebbed, venting smoke. A refresh is the only repair.
    button.disabled = true;
    document.body.classList.add('is-glitching');
    setTimeout(() => document.body.classList.remove('is-glitching'), 460);
    burst(x, rect.top, ['#e60012', '#ffb000'], 14, ['note', 'note']);
    window.open('https://www.youtube.com/watch?v=dQw4w9WgXcQ', '_blank', 'noopener');

    block?.classList.remove('is-warned', 'is-critical');
    block?.classList.add('is-broken');
    setStage(STAGES[3]);
    wreckButton(block);
  });
}

/**
 * The wreck dressing: cracks across the button's face, cobwebs claiming the
 * housing's corners, two sparks that still short across the fissure, and a
 * chimney of sprite-frame smoke puffs. Each puff stacks the four smoke frames
 * and lets CSS flip through them while the whole thing rises — the classic
 * blob / cloud / ring / debris cycle every 8-bit explosion used.
 */
function wreckButton(block) {
  const housing = block?.querySelector('.dnp-housing');
  if (!housing || housing.querySelector('.dnp-wreck')) return;

  const web = () =>
    spriteSvg('cobweb', { scale: 3, color: '#6f6a86', outline: null, palette: { e: '#b0a8c8' } });
  const crack = () => spriteSvg('crack', { scale: 3, color: '#16141d', outline: null });

  const wreck = document.createElement('span');
  wreck.className = 'dnp-wreck';
  wreck.setAttribute('aria-hidden', 'true');
  wreck.innerHTML =
    `<i class="dnp-crack dnp-crack-a">${crack()}</i>` +
    `<i class="dnp-crack dnp-crack-b">${crack()}</i>` +
    `<i class="dnp-web dnp-web-l">${web()}</i>` +
    `<i class="dnp-web dnp-web-r">${web()}</i>` +
    '<i class="dnp-spark dnp-spark-a"></i>' +
    '<i class="dnp-spark dnp-spark-b"></i>' +
    '<span class="dnp-smoke"></span>';
  housing.appendChild(wreck);

  const smoke = wreck.querySelector('.dnp-smoke');
  const frames = ['smokePuffA', 'smokePuffB', 'smokePuffC', 'smokePuffD'];
  const spawnPuff = () => {
    if (!smoke.isConnected) return;
    const puff = document.createElement('span');
    puff.className = 'dnp-puff';
    // Puffs vent from the crack's mouth, wandering a little like a bad flue.
    puff.style.left = `${26 + Math.random() * 16}%`;
    puff.innerHTML = frames
      .map((name) => spriteSvg(name, { scale: 2, color: '#8a849f', palette: { s: '#55506a' } }))
      .join('');
    puff.addEventListener('animationend', (event) => {
      if (event.target === puff) puff.remove();
    });
    smoke.appendChild(puff);
  };

  spawnPuff();
  if (!reduceMotion) setInterval(spawnPuff, 1150);
}

/* -------------------------------------------------------- loose cartridge */

/** The 90s ritual, faithfully: it never works the first time. */
function wireCartridge() {
  const cart = document.querySelector('[data-secret="cart"]');
  if (!cart) return;
  cart.innerHTML = spriteSvg('cartridge', { scale: 2, color: '#b0a8c8' });

  let blows = 0;
  cart.addEventListener('click', () => {
    const rect = cart.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    puff(x, y);
    blows += 1;

    if (blows < 2) {
      cart.classList.remove('is-blown');
      void cart.offsetWidth; // restart the shake if it is already running
      cart.classList.add('is-blown');
      cart.title = 'still nothing. again, harder.';
      return;
    }
    if (blows > 2) return;

    cart.classList.remove('is-blown');
    cart.classList.add('is-seated');
    cart.title = 'seated. booting…';
    document.body.classList.add('is-glitching');
    setTimeout(() => document.body.classList.remove('is-glitching'), 460);
    setTimeout(() => burst(x, y, '#ffb000', 10), 300);
    // The payoff: a seated cartridge actually boots the game. If the console
    // section is missing the secret still unlocks and nothing errors.
    setTimeout(() => {
      const start = document.getElementById('start-race');
      if (!start) {
        document.dispatchEvent(new CustomEvent('portfolio:arcade'));
        return;
      }
      start.click();
      document.getElementById('race-canvas')?.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }, 600);
    unlock('cart');
  });
}

/* ------------------------------------------------------------ sound test */

let audioContext;

/** Four square-wave notes. Quiet, short, and never plays unless you ask. */
function playJingle() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  try {
    audioContext ??= new Ctx();
    if (audioContext.state === 'suspended') audioContext.resume();

    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const start = audioContext.currentTime + index * 0.12;

      oscillator.type = 'square';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.05, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.13);
    });
  } catch {
    /* No audio device, no problem — the secret still unlocks. */
  }
}

function wireSoundTest() {
  const button = document.getElementById('sound-test');
  if (!button) return;
  const slot = document.createElement('span');
  slot.className = 'title-icon';
  slot.innerHTML = spriteSvg('note', { scale: 2, color: '#7b68ee' });
  button.prepend(slot);

  button.addEventListener('click', () => {
    playJingle();
    button.classList.add('is-playing');
    setTimeout(() => button.classList.remove('is-playing'), 1400);
    unlock('sound');
  });
}

/* -------------------------------------------------------- cursor + konami */

/**
 * The boot log used to hang off a blinking amber cursor parked beside the
 * name. It blinked once a second forever, which is a lot of attention to spend
 * on a heading you have to read past, so the secret moved onto the full stop
 * at the end of the name — same three clicks, no flashing.
 */
function wireCursorBlock() {
  const block = document.querySelector('.hero-name .accent');
  const log = document.querySelector('.boot-log');
  if (!block || !log) return;

  const lines = [
    'boot: loading personality.dll ... ok',
    'boot: caffeine levels ....... critical',
    'boot: cat daemon ............ purring',
    'boot: thanks for clicking around :)',
  ];
  let clicks = 0;

  block.addEventListener('click', () => {
    clicks += 1;
    if (clicks < 3) {
      log.hidden = false;
      log.textContent = `boot: ${'.'.repeat(clicks + 1)} keep going`;
      return;
    }
    if (clicks > 3) return;
    log.hidden = false;
    let index = 0;
    const typeLine = () => {
      if (index >= lines.length) return;
      const line = lines[index];
      let char = 0;
      const tick = setInterval(() => {
        log.textContent = `${lines.slice(0, index).join('\n')}${index ? '\n' : ''}${line.slice(0, char += 1)}`;
        if (char >= line.length) {
          clearInterval(tick);
          index += 1;
          setTimeout(typeLine, 260);
        }
      }, 18);
    };
    typeLine();
    unlock('cursor');
  });
}

function wireKonami() {
  const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
  let index = 0;
  window.addEventListener('keydown', (event) => {
    index = event.code === code[index] ? index + 1 : event.code === code[0] ? 1 : 0;
    if (index < code.length) return;
    index = 0;
    document.body.classList.toggle('arcade-mode');
    unlock('konami');
    if (document.body.classList.contains('arcade-mode')) {
      for (let n = 0; n < 5; n += 1) {
        setTimeout(() => burst(Math.random() * window.innerWidth, 120 + Math.random() * 300,
          ['#ff9ecd', '#b79cff', '#5eead4', '#ff5f8d', '#ffe3fb'][n], 12), n * 130);
      }
    }
  });
}

/* ------------------------------------------------------------------ boot */

/**
 * Ambient treats on the three links in the intro list that opt in by hand —
 * hearts for the say-hi mail, blue birds for the say-hi Twitter, coffee cups
 * for the dream machine. Hooks only: every other mailto, twitter.com and
 * github.com link on the page (the bio's @MichaelZhou50, the contact buttons,
 * the footer) stays quiet on purpose. Fires every hover, as often as asked.
 */
function hoverDelights() {
  const wire = (selector, fire) => {
    document.querySelectorAll(selector).forEach((element) => {
      element.addEventListener('pointerenter', () => {
        const rect = element.getBoundingClientRect();
        fire(rect.left + rect.width / 2, rect.top + 6);
      });
    });
  };

  wire('[data-hearts]', (x, y) => burst(x, y, '#ff9ecd', 5));
  wire('[data-birds]', (x, y) => burst(x, y, ['#1DA1F2', '#7cc7f5'], 8, ['bird', 'bird']));
  wire('[data-coffee]', (x, y) => burst(x, y, ['#f2f0fa', '#f2c49b'], 8, ['coffeeCup', 'coffeeCup']));
}

/**
 * A real hit counter — the shared number comes from GoatCounter
 * (goatcounter.com), which sets no cookies and stores no personal data, so
 * the marquee's "no trackers" claim still holds. We ping its no-script pixel
 * rather than loading its JS, so no third-party code runs here.
 * Setup: register the site code below at goatcounter.com and enable
 * "Allow adding visitor counts on your website" in its settings.
 */
function hitCounter() {
  const readout = document.getElementById('hit-counter');
  if (!readout) return;
  const gc = 'https://michaelzhou05.goatcounter.com';
  const visits = Number(localStorage.getItem('mz.visits') || 0) + 1;
  localStorage.setItem('mz.visits', String(visits));

  // Shown until the network answers, and kept if the counter service is gone.
  let total = 4096 + visits;
  const show = () => {
    readout.textContent = String(total).padStart(7, '0');
    readout.title = `you are visitor ${total} — your visit #${visits} — click to reroll the digits`;
  };
  show();

  // Record once per session, so refreshing doesn't inflate the count, and
  // skip localhost so development doesn't either.
  if (!sessionStorage.getItem('mz.counted') && location.hostname.endsWith('github.io')) {
    sessionStorage.setItem('mz.counted', '1');
    new Image().src =
      `${gc}/count?p=${encodeURIComponent(location.pathname)}` +
      `&rnd=${Math.random().toString(36).slice(2)}`;
  }

  // Site-wide unique-visitor total. GoatCounter caches it for up to four
  // hours, so it trails reality a little — that's fine for a footer.
  fetch(`${gc}/counter/TOTAL.json`)
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
    .then((data) => {
      const n = Number(String(data.count_unique ?? data.count).replace(/[^0-9]/g, ''));
      if (!Number.isFinite(n) || n <= 0) return;
      total = n;
      show();
    })
    .catch(() => {});

  // Not a secret, just a mechanical counter that likes being touched.
  readout.addEventListener('click', () => {
    let ticks = 0;
    const roll = setInterval(() => {
      ticks += 1;
      readout.textContent = Array.from({ length: 7 }, () => Math.floor(Math.random() * 10)).join('');
      if (ticks < 12) return;
      clearInterval(roll);
      show();
    }, 55);
  });
}

function greet() {
  const art = [
    '',
    '   /\\_/\\   michael zhou // portfolio',
    '  ( o.o )  there are 9 secrets on this page.',
    '   > ^ <   try the konami code. the rest is on you.',
    '',
  ].join('\n');
  console.log(`%c${art}`, 'color:#7b68ee;font-family:monospace;font-size:12px');
}

paintIcons();
renderSecrets();
scatterDoodles();
wireWishStar();
wireMoon();
wireDoNotPress();
wireCartridge();
wireSoundTest();
wireCursorBlock();
wireKonami();
hoverDelights();
shootingStars();
hitCounter();
greet();
if (!window.matchMedia('(hover: none)').matches) spawnCat();

// Other modules earn secrets too — the espresso machine announces its first
// pulled shot this way rather than importing the whole fun layer.
window.addEventListener('mz:secret', (event) => unlock(event.detail));
