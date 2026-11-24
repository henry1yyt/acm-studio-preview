import { previewUrl } from './image-loading.js';

/** Each selection owns fresh image nodes; only its decoded original may be revealed. */
export function setupMaterialImage() {
  const dialog = document.querySelector('#material-dialog');
  const stage = dialog.querySelector('.material-stage');
  let request = 0, dispose = () => {};

  function cancel() {
    request++;
    dispose();
    stage.dataset.imageState = 'idle';
    stage.setAttribute('aria-busy', 'false');
  }
  dialog.addEventListener('close', () => { if (!dialog.open) cancel(); });

  return function show(original, title) {
    const cached = [...document.querySelectorAll('img[data-original]')].find(image =>
      !dialog.contains(image) && image.dataset.original === original && image.complete && image.naturalWidth > 0
    );
    const thumbnail = cached?.currentSrc || previewUrl(original);
    cancel();
    const id = request;
    const preview = document.createElement('img');
    preview.id = 'material-preview'; preview.alt = ''; preview.setAttribute('aria-hidden', 'true');
    const full = document.createElement('img');
    full.id = 'material-image'; full.alt = title;
    const status = document.createElement('span');
    status.id = 'material-status'; status.setAttribute('role', 'status');
    let previewReady = false, fullReady = false, previewFailed = false, fullFailed = false;
    const current = () => id === request && dialog.open;

    function paintState() {
      const state = fullReady ? 'ready' : previewReady ? (fullFailed ? 'fallback' : 'preview') : fullFailed && previewFailed ? 'error' : 'loading';
      stage.dataset.imageState = state;
      stage.setAttribute('aria-busy', String(state === 'loading' || state === 'preview'));
      status.hidden = state === 'ready';
      status.textContent = { ready: '', loading: '图片加载中', preview: '高清加载中', fallback: '正在显示预览图', error: '图片暂时无法加载，请重新打开' }[state];
    }
    for (const [image, isFull] of [[preview, false], [full, true]]) {
      image.decoding = 'async'; image.loading = 'eager'; image.fetchPriority = 'high';
      image.onload = async () => {
        try {
          if (typeof image.decode === 'function') await image.decode();
          if (!current()) return;
          if (isFull) fullReady = true;
          else previewReady = true;
        } catch {
          if (!current()) return;
          if (isFull) fullFailed = true;
          else previewFailed = true;
        }
        paintState();
      };
      image.onerror = () => {
        if (!current()) return;
        if (isFull) fullFailed = true;
        else previewFailed = true;
        paintState();
      };
    }
    dispose = () => {
      for (const image of [preview, full]) {
        image.onload = image.onerror = null;
        image.removeAttribute('src');
      }
    };
    stage.replaceChildren(preview, full, status);
    paintState();
    preview.src = thumbnail;
    full.src = original;
  };
}
