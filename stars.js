/* stars.js (v3.1): crisp, whole-shape red pixel stars.
Now scroll-aware: stars move with page scroll.
*/
(() => {
  /* Always open at the top: don't let the browser restore a previous scroll offset on reload/reopen/back */
  history.scrollRestoration = 'manual';
  scrollTo({ top: 0, behavior: 'instant' });
  addEventListener('pageshow', () => scrollTo({ top: 0, behavior: 'instant' }));

  /* ---------- tweak me ---------- */
  const DENSITY = 1 / 1;          // stars per px²
  const MAX_STARS = 2000;
  const DRIFT = { x: 0.45, y: -1 };
  const PAD = 70;

  const SCROLL_FACTOR = 0.7;          // 1 = stars scroll with page, 0 = fixed background

  const HAZE = true;
  const HAZE_COLOR = [58, 10, 10];
  const HAZE_ALPHA = 0.5;

  const LAYERS = [
    // far -> near
    { share: 0.50, u: 1, color: '#7a1a1a', speed: 4,  par: 6,  fps: [0.6, 1.4], alpha: 0.72 },
    { share: 0.35, u: 2, color: '#a52424', speed: 9,  par: 14, fps: [1.0, 2.2], alpha: 0.88 },
    { share: 0.15, u: 3, color: '#e04040', speed: 18, par: 30, fps: [1.4, 3.0], alpha: 1.0 }
  ];

  const SHAPES = [
    // dot
    ['.....',
     '.....',
     '..#..',
     '.....',
     '.....'],

    // small plus
    ['.....',
     '..#..',
     '.###.',
     '..#..',
     '.....'],

    // tall plus
    ['..#..',
     '..#..',
     '#####',
     '..#..',
     '..#..'],

    // filled diamond
    ['..#..',
     '.###.',
     '#####',
     '.###.',
     '..#..'],

    // diamond outline
    ['..#..',
     '.#.#.',
     '#...#',
     '.#.#.',
     '..#..'],

    // big X
    ['#...#',
     '.#.#.',
     '..#..',
     '.#.#.',
     '#...#'],

    // small X
    ['.....',
     '.#.#.',
     '..#..',
     '.#.#.',
     '.....'],

    // hollow sparkle
    ['.....',
     '.###.',
     '.#.#.',
     '.###.',
     '.....']
  ];
  /* ------------------------------ */

  const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  const thr = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16;
  const mod = (a, n) => ((a % n) + n) % n;
  const N = SHAPES.length;

  function makeSprite(L, shape) {
    const c = document.createElement('canvas');
    c.width = 5;
    c.height = 5;

    const g = c.getContext('2d');
    g.fillStyle = L.color;

    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        if (shape[y][x] === '#') {
          g.fillRect(x, y, 1, 1);
        }
      }
    }

    return c;
  }

  const SPR = LAYERS.map(L => SHAPES.map(shape => makeSprite(L, shape)));

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';

  const ctx = canvas.getContext('2d');
  const mq = matchMedia('(prefers-reduced-motion: reduce)');

  const len = Math.hypot(DRIFT.x, DRIFT.y);
  const dx = DRIFT.x / len;
  const dy = DRIFT.y / len;

  let W = 0;
  let H = 0;
  let dpr = 1;

  let stars = [];
  let haze = null;
  let hazeCell = 1;

  let ox = 0;
  let oy = 0;
  let tx = 0;
  let ty = 0;

  let raf = 0;
  let last = 0;

  function pickLayer() {
    let r = Math.random();
    for (let i = 0; i < LAYERS.length; i++) {
      if ((r -= LAYERS[i].share) < 0) return i;
    }
    return LAYERS.length - 1;
  }

  function fill() {
    const want = Math.min(MAX_STARS, Math.round(W * H * DENSITY));

    while (stars.length < want) {
      const l = pickLayer();
      const f = LAYERS[l].fps;

      stars.push({
        x: Math.random(),
        y: Math.random(),
        l,
        r: f[0] + Math.random() * (f[1] - f[0]),
        ph: Math.random() * N,
        tw: 0.35 + Math.random() * 1.25,
        tp: Math.random() * Math.PI * 2
      });
    }

    if (stars.length > want) {
      stars.length = want;
    }
  }

  function buildHaze() {
    if (!HAZE) {
      haze = null;
      return;
    }

    hazeCell = Math.max(1, Math.round(3 * dpr));

    const w = Math.ceil(canvas.width / hazeCell);
    const h = Math.ceil(canvas.height / hazeCell);

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;

    const g = c.getContext('2d');
    const img = g.createImageData(w, h);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = x / w;
        const edge = Math.max(0, 1 - Math.min(nx, 1 - nx) / 0.14);
        const v = edge * 0.72;

        if (v * v * 1.25 > thr(x, y)) {
          const i = (y * w + x) * 4;
          img.data[i] = HAZE_COLOR[0];
          img.data[i + 1] = HAZE_COLOR[1];
          img.data[i + 2] = HAZE_COLOR[2];
          img.data[i + 3] = Math.round(255 * HAZE_ALPHA);
        }
      }
    }

    g.putImageData(img, 0, 0);
    haze = c;
  }

  function resize() {
    W = innerWidth;
    H = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    fill();
    buildHaze();
    draw(mq.matches ? 0 : performance.now() / 1000);
  }

  function step(dt) {
    const RW = W + 2 * PAD;
    const RH = H + 2 * PAD;

    for (const s of stars) {
      const sp = LAYERS[s.l].speed * dt;
      s.x = mod(s.x + dx * sp / RW, 1);
      s.y = mod(s.y + dy * sp / RH, 1);
    }

    const k = Math.min(1, dt * 3);
    ox += (tx - ox) * k;
    oy += (ty - oy) * k;
  }

  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (haze) {
      ctx.drawImage(haze, 0, 0, haze.width * hazeCell, haze.height * hazeCell);
    }

    const RW = W + 2 * PAD;
    const RH = H + 2 * PAD;
    const reduced = mq.matches;

    const scrollX = (window.scrollX || 0) * SCROLL_FACTOR;
    const scrollY = (window.scrollY || 0) * SCROLL_FACTOR;

    for (const s of stars) {
      const L = LAYERS[s.l];

      const c = Math.max(1, Math.round(L.u * dpr));

      const px = (mod(s.x * RW + ox * L.par - scrollX, RW) - PAD) * dpr;
      const py = (mod(s.y * RH + oy * L.par - scrollY, RH) - PAD) * dpr;

      const X = Math.round(px / c) * c - 2 * c;
      const Y = Math.round(py / c) * c - 2 * c;

      const frame = Math.floor(t * s.r + s.ph) % N;

      const twinkle = reduced ? 1 : 0.78 + 0.22 * Math.sin(t * s.tw + s.tp);
      ctx.globalAlpha = L.alpha * twinkle;

      ctx.drawImage(SPR[s.l][frame], X, Y, 5 * c, 5 * c);
    }

    ctx.globalAlpha = 1;
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);

    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    step(dt);
    draw(now / 1000);
  }

  function start() {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function applyMotionPref() {
    if (mq.matches) {
      stop();
      ox = oy = tx = ty = 0;
      draw(0);
    } else if (!document.hidden) {
      start();
    }
  }

  let resizeTimer = 0;
  addEventListener('resize', () => {
    if (resizeTimer) return;
    resize();
    resizeTimer = setTimeout(() => { resizeTimer = 0; resize(); }, 150);
  });

  addEventListener('pointermove', e => {
    if (mq.matches) return;

    tx = -((e.clientX / W) - 0.5) * 7;
    ty = -((e.clientY / H) - 0.5) * 7;
  }, { passive: true });

  let scrollQueued = false;

  addEventListener('scroll', () => {
    // If motion is allowed, the animation loop already redraws every frame.
    // If reduced motion is enabled, redraw manually when the user scrolls.
    if (!mq.matches) return;

    if (scrollQueued) return;
    scrollQueued = true;

    requestAnimationFrame(() => {
      scrollQueued = false;
      draw(0);
    });
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    document.hidden ? stop() : applyMotionPref();
  });

  mq.addEventListener('change', applyMotionPref);

  function mount() {
    if (!canvas.isConnected) {
      document.body.prepend(canvas);
    }

    resize();
    applyMotionPref();
  }

  if (document.body) {
    mount();
  } else {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  }
})();