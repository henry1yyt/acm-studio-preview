/** 展示与后台预读共享浏览器缓存；原图/PDF仍只在查看时请求。 */
const chapterImages = new Map();
const warmed = new Set(), pending = new Set(), failed = new Set();

export function registerChapterPreviews(chapter, originals) {
  const id = typeof chapter === 'string' ? chapter : chapter.id;
  if (!chapterImages.has(id)) chapterImages.set(id, new Set());
  for (const original of originals) {
    const url = previewUrl(original);
    if (/^assets\/.+\.(webp|png|jpe?g)$/i.test(url)) chapterImages.get(id).add(url);
  }
}

export function previewUrl(original) {
  if (!/^assets\/(awards|benefits|certificates)\/.+\.(png|jpe?g)$/i.test(original)) return original;
  return original.replace('assets/', 'assets/previews/').replace(/\.(png|jpe?g)$/i, '.webp');
}

export function preparePreview(image, original, { defer = false, lazy = false } = {}) {
  const preview = previewUrl(original);
  image.dataset.original = original;
  image.decoding = 'async';
  image.loading = lazy ? 'lazy' : 'eager';
  image.addEventListener('load', () => {
    if (image.getAttribute('src') === preview) warmed.add(preview);
  }, { once: true });
  image.addEventListener('error', () => {
    if (image.getAttribute('src') === preview && preview !== original) image.src = original;
  }, { once: true });
  const load = () => { if (!image.getAttribute('src')) image.src = preview; };
  if (!defer) load();
  return load;
}

export function chapterPreview(image, original, chapter) {
  registerChapterPreviews(chapter, [original]);
  const load = preparePreview(image, original, { defer: true });
  const sync = () => { if (chapter.classList.contains('active')) load(); };
  document.addEventListener('chapterchange', sync);
  sync();
  return load;
}

/** 页面稳定后预读下一处图片章节，限制并发及解码数量，不改变隐藏图片的src。 */
export function setupImagePreloading() {
  const chapters = [...document.querySelectorAll('.chapter')];
  const connection = navigator.connection;
  let timer = 0, idle = 0;
  const constrained = () => connection?.effectiveType === '3g';
  const disabled = () => connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType);
  const blocked = () => disabled() || document.hidden || document.querySelector('dialog[open]') || document.body.classList.contains('is-transitioning') || !document.querySelector('.loader.done');
  function nextImages() {
    const index = chapters.findIndex(chapter => chapter.classList.contains('active'));
    for (const chapter of chapters.slice(index + 1)) {
      const urls = chapterImages.get(chapter.id);
      if (urls?.size) return { chapter: chapter.id, urls: [...urls].slice(0, constrained() ? 4 : 6) };
    }
    return { chapter: '', urls: [] };
  }
  function cancelScheduled() {
    clearTimeout(timer); timer = 0;
    if (idle) {
      if ('cancelIdleCallback' in window) cancelIdleCallback(idle);
      else clearTimeout(idle);
      idle = 0;
    }
  }
  async function warm(url, chapter) {
    pending.add(url);
    const image = new Image();
    image.decoding = 'async'; image.fetchPriority = 'low';
    try {
      const downloaded = new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; });
      image.src = url;
      await downloaded;
      await image.decode();
      warmed.add(url);
      document.dispatchEvent(new CustomEvent('previewwarmed', { detail: { chapter, url } }));
    } catch {
      // 后台预读失败不回退到大原图，也不影响实际章节的正常加载与回退。
      failed.add(url);
    } finally {
      pending.delete(url);
      image.onload = image.onerror = null;
      schedule();
    }
  }
  function pump() {
    idle = 0;
    if (blocked()) return;
    const { chapter, urls } = nextImages();
    const jobs = urls.filter(url => !warmed.has(url) && !pending.has(url) && !failed.has(url));
    const slots = (constrained() ? 1 : 2) - pending.size;
    for (const url of jobs.slice(0, Math.max(0, slots))) void warm(url, chapter);
  }
  function schedule() {
    cancelScheduled();
    if (blocked()) return;
    timer = setTimeout(() => {
      timer = 0;
      if (blocked()) return;
      idle = 'requestIdleCallback' in window ? requestIdleCallback(pump, { timeout: 1200 }) : setTimeout(pump, 0);
    }, 700);
  }
  document.addEventListener('chapterchange', schedule);
  document.addEventListener('chaptersettled', schedule);
  document.addEventListener('visibilitychange', schedule);
  connection?.addEventListener('change', schedule);
  new MutationObserver(schedule).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  new MutationObserver(schedule).observe(document.querySelector('.loader'), { attributes: true, attributeFilter: ['class'] });
  schedule();
}
