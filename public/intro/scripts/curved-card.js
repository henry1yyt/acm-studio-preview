import { honorCylinderBand } from './cylinder-geometry.js';

// One bounded raster job per idle turn; scrolling only moves the existing 3D parent.
const jobs = new Set();
let queued = false;
function enqueue(job) {
  jobs.add(job);
  if (queued) return;
  queued = true;
  const next = () => {
    queued = false;
    const job = [...jobs].sort((a, b) => Number(b.front()) - Number(a.front()))[0];
    if (!job) return;
    jobs.delete(job); job();
    if (jobs.size) enqueue(jobs.values().next().value);
  };
  if ('requestIdleCallback' in window) requestIdleCallback(next, { timeout: 180 });
  else setTimeout(next, 20);
}

function photo(ctx, image, box, style) {
  ctx.fillStyle = style.backgroundColor; ctx.fillRect(box.x, box.y, box.width, box.height);
  const cover = style.objectFit === 'cover';
  const scale = (cover ? Math.max : Math.min)(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
  const position = style.objectPosition.split(' ').map(value => parseFloat(value) / 100);
  const x = box.x + (box.width - width) * (position[0] || .5);
  const y = box.y + (box.height - height) * (Number.isFinite(position[1]) ? position[1] : .5);
  ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.width, box.height); ctx.clip();
  ctx.drawImage(image, x, y, width, height); ctx.restore();
}

function text(ctx, element, origin) {
  const style = getComputedStyle(element), node = element.firstChild;
  if (!node || node.nodeType !== Node.TEXT_NODE) return;
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.fillStyle = style.color; ctx.textBaseline = 'top';
  if ('letterSpacing' in ctx) ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  const range = document.createRange(), lines = [];
  let offset = 0;
  // Read the browser's real line breaks once, preserving Chinese/Latin layout.
  for (const letter of node.textContent) {
    range.setStart(node, offset); offset += letter.length; range.setEnd(node, offset);
    const rect = range.getBoundingClientRect();
    let line = lines.find(line => Math.abs(line.y - rect.top) < 1);
    if (!line) { line = { x: rect.left, y: rect.top, value: '' }; lines.push(line); }
    line.value += letter;
  }
  for (const line of lines) ctx.fillText(line.value, line.x - origin.left, line.y - origin.top);
}

function poster(frame, image, config) {
  const snapshot = frame.cloneNode(false);
  snapshot.classList.remove('has-curved-surface', 'uses-curved-surface', 'has-curve-fallback');
  snapshot.setAttribute('aria-hidden', 'true'); snapshot.inert = true;
  snapshot.style.cssText = `position:fixed;left:-20000px;top:0;margin:0;width:${config.width}px;height:${config.height}px;transform:none;visibility:hidden;opacity:1;`;
  snapshot.append(frame.querySelector('.orbit-proof').cloneNode(true));
  snapshot.querySelector('.cylinder-surface')?.remove();
  document.body.append(snapshot);
  const canvas = document.createElement('canvas');
  const ratio = Math.min(2, (config.mobile ? 800 : 1024) / config.width, 760 / config.height);
  canvas.width = Math.round(config.width * ratio); canvas.height = Math.round(config.height * ratio);
  const ctx = canvas.getContext('2d');
  if (!ctx) { snapshot.remove(); return null; }
  ctx.scale(ratio, ratio);
  try {
    const button = snapshot.querySelector('.orbit-proof'), origin = snapshot.getBoundingClientRect();
    ctx.fillStyle = getComputedStyle(button).backgroundColor; ctx.fillRect(0, 0, config.width, config.height);
    const placeholder = snapshot.querySelector('img'), rect = placeholder.getBoundingClientRect();
    photo(ctx, image, { x: rect.left - origin.left, y: rect.top - origin.top, width: rect.width, height: rect.height }, getComputedStyle(placeholder));
    text(ctx, snapshot.querySelector('.sphere-title'), origin);
    text(ctx, snapshot.querySelector('.sphere-description'), origin);
  } finally { snapshot.remove(); }
  return canvas;
}

export function createCurvedCard(frame) {
  const button = frame.querySelector('.orbit-proof'), image = frame.querySelector('img');
  frame.classList.add('uses-curved-surface');
  frame.dataset.surfaceState = 'loading'; button.setAttribute('aria-busy', 'true');
  const surface = document.createElement('span');
  surface.className = 'cylinder-surface'; surface.setAttribute('aria-hidden', 'true'); button.append(surface);
  let config = null, enabled = false, generation = 0, rendered = -1, bands = [], texture = '', building = false;

  function geometry() {
    if (bands.length === config.count && surface.dataset.geometry === config.key) return;
    bands = [];
    for (let i = 0; i < config.count; i++) {
      const band = document.createElement('span'), pose = honorCylinderBand(i, config.count, config.width, config.radius);
      const sourceScale = pose.width / (config.width / config.count);
      band.className = 'cylinder-band';
      band.style.width = `${pose.width + .45}px`;
      band.style.marginLeft = `${-(pose.width + .45) / 2}px`;
      band.style.transform = `translate3d(${pose.x}px,0,${pose.z}px) rotateY(${pose.angle}rad)`;
      band.style.backgroundSize = `${config.width * sourceScale}px ${config.height}px`;
      // The image layer overscans each edge by .5px to cover low-DPI antialias seams.
      band.style.backgroundPosition = `${-i * pose.width + .275}px 0`;
      band.style.setProperty('--edge-shade', String(Math.abs(Math.sin(pose.angle)) * .08));
      if (texture) band.style.setProperty('--surface-image', `url("${texture}")`);
      bands.push(band);
    }
    surface.replaceChildren(...bands); surface.dataset.geometry = config.key;
    frame.dataset.curveSegments = String(config.count); frame.dataset.curveRadius = String(config.radius);
  }

  async function render() {
    if (!enabled || !config || building || rendered === generation || !image.complete || !image.naturalWidth) return;
    building = true;
    const id = generation;
    let next = '', previewDecoded = false;
    try {
      await image.decode(); previewDecoded = true;
      if (id !== generation || !enabled) return;
      const canvas = poster(frame, image, config);
      if (!canvas) throw new Error('Curve canvas unavailable');
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Curve texture unavailable');
      next = URL.createObjectURL(blob);
      const decoded = new Image(); decoded.src = next; await decoded.decode();
      if (id !== generation) { URL.revokeObjectURL(next); next = ''; return; }
      const previous = texture; texture = next; next = '';
      for (const band of bands) band.style.setProperty('--surface-image', `url("${texture}")`);
      frame.classList.remove('has-curve-fallback');
      frame.classList.add('has-curved-surface'); frame.dataset.surfaceReady = 'true';
      frame.dataset.surfaceState = 'ready'; button.setAttribute('aria-busy', 'false');
      frame.dataset.surfaceBuilds = String(Number(frame.dataset.surfaceBuilds || 0) + 1);
      rendered = id;
      if (previous) URL.revokeObjectURL(previous);
    } catch {
      if (next) URL.revokeObjectURL(next);
      if (id === generation) {
        if (texture) {
          frame.dataset.surfaceReady = 'true'; frame.dataset.surfaceState = 'ready';
        } else if (previewDecoded) {
          frame.classList.add('has-curve-fallback');
          frame.dataset.surfaceReady = 'fallback'; frame.dataset.surfaceState = 'fallback';
        } else {
          frame.dataset.surfaceState = 'error';
        }
        button.setAttribute('aria-busy', 'false');
      }
    } finally {
      building = false;
      if (id !== generation && enabled) enqueue(render);
    }
  }
  render.front = () => frame.classList.contains('is-front');
  image.addEventListener('load', () => { generation++; if (!texture) { frame.dataset.surfaceState = 'loading'; button.setAttribute('aria-busy', 'true'); } if (enabled) enqueue(render); });
  image.addEventListener('error', () => { if (image.complete && !image.naturalWidth && !texture) { frame.dataset.surfaceState = 'error'; button.setAttribute('aria-busy', 'false'); } });
  document.fonts?.ready.then(() => { generation++; if (enabled) enqueue(render); });
  return {
    configure(next) {
      const key = `${next.width}/${next.height}/${next.radius}/${next.count}`;
      if (config?.key === key) return;
      config = { ...next, key }; generation++; frame.dataset.surfaceReady = 'false';
      if (enabled) { geometry(); enqueue(render); }
    },
    setEnabled(value) {
      if (enabled === value) return;
      enabled = value;
      if (enabled && config) { geometry(); enqueue(render); }
      else jobs.delete(render);
    }
  };
}
