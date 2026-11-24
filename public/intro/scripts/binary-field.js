/** Short vertical binary packets. Cache glyphs on resize, then move the cached strips. */
export function setupBinaryField() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'binary-flow binary-field';
  canvas.setAttribute('aria-hidden', 'true');
  document.querySelector('.environment').append(canvas);
  const toggle = document.querySelector('#dataflow-toggle');
  const ctx = canvas.getContext('2d');
  if (!ctx) { toggle.disabled = true; toggle.querySelector('span').textContent = '静态背景'; return; }

  let w = 0, h = 0, lanes = [], raf = 0, last = 0, time = 0, scene = 0, userPaused = false;
  const random = (a, b) => {
    const n = Math.sin(a * 127.13 + b * 61.27) * 43758.545;
    return n - Math.floor(n);
  };

  function makePacket(seed, layer, size) {
    const strip = document.createElement('canvas');
    const gap = size * 1.18;
    const lengths = [6, 10, 15, 20];
    const length = lengths[seed % lengths.length] + Math.floor(random(seed, 19) * 3);
    strip.width = Math.ceil(size * 1.6);
    strip.height = Math.ceil((length + 1) * gap);
    const c = strip.getContext('2d');
    c.font = `${size}px Consolas,monospace`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let j = 0; j < length; j++) {
      // Upright digits stay closely stacked; a brighter head leads the downward motion.
      const progress = (j + 1) / length;
      const head = j === length - 1;
      const alpha = .07 + progress ** 1.7 * (.24 + layer * .05);
      c.fillStyle = head ? 'rgba(177,237,255,.62)' : `rgba(75,171,219,${alpha})`;
      c.fillText(random(seed, j) > .49 ? '1' : '0', strip.width / 2, (j + .8) * gap);
    }
    return strip;
  }

  function resize() {
    w = innerWidth; h = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    lanes = [];
    const mobile = w < 600;
    const counts = mobile ? [12, 8, 5] : [Math.ceil(w / 70), Math.ceil(w / 110), Math.ceil(w / 180)];
    counts.forEach((count, layer) => {
      for (let i = 0; i < count; i++) {
        const seed = i + layer * 89;
        const size = (mobile ? 9 : 10) + layer * 2;
        const strips = [makePacket(seed, layer, size), makePacket(seed + 239, layer, size)];
        lanes.push({
          strips,
          longest: Math.max(...strips.map(strip => strip.height)),
          x: (i + .2 + random(seed, 21) * .55) / count,
          phase: random(seed, 7),
          speed: 21 + random(seed, 8) * 20 + layer * 19,
          depth: 1 + layer * .55,
          opacity: .5 + layer * .16,
          seed
        });
      }
    });
    paint();
  }

  function paint() {
    ctx.clearRect(0, 0, w, h);
    for (const lane of lanes) {
      const span = h + lane.longest + 110;
      const travel = time * lane.speed + scene * 26 * lane.depth;
      const x = Math.round(lane.x * w);
      lane.strips.forEach((strip, index) => {
        // Two separate packets per lane, with ample gaps and different lengths.
        const offset = lane.phase * span + index * span * .53;
        const y = ((travel + offset) % span + span) % span - lane.longest;
        ctx.globalAlpha = lane.opacity * (.88 + .12 * Math.sin(time * .4 + lane.seed + index));
        ctx.drawImage(strip, x, Math.round(y));
      });
    }
    ctx.globalAlpha = 1;
  }

  const enabled = () => !userPaused && !reduced.matches && !document.hidden && !document.querySelector('dialog[open]');
  function tick(now) {
    raf = 0;
    if (!enabled()) return;
    if (now - last >= 41) {
      const delta = last ? Math.min(now - last, 90) : 41;
      last = now; time += delta * .001;
      paint();
    }
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(raf); raf = 0; last = 0;
    const paused = !enabled();
    canvas.dataset.paused = String(paused);
    if (!paused) raf = requestAnimationFrame(tick);
  }
  function renderToggle() {
    const paused = userPaused || reduced.matches;
    toggle.disabled = reduced.matches;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.querySelector('span').textContent = reduced.matches ? '静态背景' : userPaused ? '恢复代码流' : '暂停代码流';
    toggle.setAttribute('aria-label', reduced.matches ? '已启用减少动画，背景代码流静止' : `${userPaused ? '恢复' : '暂停'}背景代码流，快捷键 P`);
  }
  const toggleFlow = () => { if (reduced.matches) return; userPaused = !userPaused; renderToggle(); sync(); };
  toggle.addEventListener('click', toggleFlow);
  window.addEventListener('keydown', event => {
    if (event.code !== 'KeyP' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]') || event.target.closest('input,textarea,select,[contenteditable=true]')) return;
    event.preventDefault(); toggleFlow();
  });
  document.addEventListener('chapterchange', event => {
    if (!document.body.classList.contains('is-transitioning')) scene = event.detail.index;
  });
  document.addEventListener('chaptermotion', event => {
    scene = event.detail.from + (event.detail.to - event.detail.from) * event.detail.progress;
  });
  document.addEventListener('chaptersettled', event => { scene = event.detail.index; paint(); });
  let resizeFrame;
  addEventListener('resize', () => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(resize); }, { passive: true });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { renderToggle(); sync(); });
  new MutationObserver(sync).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  resize(); renderToggle(); sync();
}
