export function setupEffects() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine)');
  const editor = document.querySelector('#hero-editor');
  const ambient = document.querySelector('.ambient');
  const codeFragments = [...document.querySelectorAll('.floating-code')];
  let scene = 0;
  document.addEventListener('chapterchange', event => { scene = event.detail.index; ambient.style.transform=''; codeFragments.forEach(fragment=>{fragment.style.transform='';}); });
  document.addEventListener('visibilitychange', () => { document.body.dataset.paused = String(document.hidden); });
  let mouseFrame;
  const canFollow = () => !reduced.matches && fine.matches && !document.hidden && !document.querySelector('dialog[open]') && !document.body.classList.contains('is-transitioning');
  window.addEventListener('pointermove', event => {
    if (!canFollow()) return;
    cancelAnimationFrame(mouseFrame);
    mouseFrame = requestAnimationFrame(() => {
      if (!canFollow()) return;
      const x = event.clientX / innerWidth - .5, y = event.clientY / innerHeight - .5;
      // 直接更新装饰元素，不在 root 每帧更新可继承变量，避免全页面样式重算。
      ambient.style.transform = `translate3d(${x * 22}px,${y * 16 - scene * 14}px,0)`;
      codeFragments.forEach(fragment => { fragment.style.transform = `translate3d(${-x * 9}px,${scene * 21}px,0)`; });
      if (document.querySelector('#hello').classList.contains('active')) editor.style.transform = `rotateY(${-8 + x * 5}deg) rotateX(${5 - y * 4}deg) rotateZ(2deg)`;
    });
  }, { passive: true });
  for (const button of document.querySelectorAll('.magnetic')) {
    button.addEventListener('pointermove', event => {
      if (!canFollow()) return;
      const rect = button.getBoundingClientRect();
      button.style.transform = `translate(${(event.clientX - rect.left - rect.width / 2) * .12}px, ${(event.clientY - rect.top - rect.height / 2) * .14}px)`;
    });
    button.addEventListener('pointerleave', () => { button.style.transform = ''; });
  }
  reduced.addEventListener('change', () => { ambient.style.transform = ''; codeFragments.forEach(fragment => { fragment.style.transform = ''; }); editor.style.transform = ''; });

  // 静态星点 + 单个短暂光脉冲，避免持续全屏高频渲染。
  const canvas = document.querySelector('#particles'), context = canvas.getContext('2d');
  function draw() {
    if (!context) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * ratio; canvas.height = innerHeight * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    let seed = 89;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < Math.min(65, innerWidth / 18); i++) {
      context.fillStyle = i % 5 === 0 ? '#22d3ee70' : '#6295c73a';
      context.beginPath(); context.arc(random() * innerWidth, random() * innerHeight, random() * 1.3 + .3, 0, Math.PI * 2); context.fill();
    }
  }
  draw();
  let resizeFrame;
  window.addEventListener('resize', () => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(draw); }, { passive: true });
  document.addEventListener('chapterchange', () => {
    if (!reduced.matches) canvas.animate([{ opacity: .2, transform: 'translateY(8px)' }, { opacity: .55, transform: 'translateY(0)' }], { duration: 1200, easing: 'cubic-bezier(.22,1,.36,1)' });
  });
}

export function typeCode() {
  const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n  // Code the future.\n  cout << "Hello, World!";\n  return 0;\n}\n';
  const target = document.querySelector('#hello-code');
  const status = document.querySelector('#compile-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  function finish() {
    const highlighted = code.split('\n').map(line => {
      if (line.includes('//')) return `<span class="token-comment">${escape(line)}</span>`;
      // 按原始文本切分 token 再转义，避免高亮 HTML 被后续正则重新匹配。
      return line.split(/("[^"]*"|\b(?:int|return|using|namespace|std|cout)\b|#include)/g).map(part => {
        const className = part.startsWith('"') ? 'token-string' : /^(int|return|using|namespace|std|cout|#include)$/.test(part) ? 'token-key' : '';
        return className ? `<span class="${className}">${escape(part)}</span>` : escape(part);
      }).join('');
    }).join('\n');
    target.innerHTML = highlighted;
    target.nextElementSibling.hidden = true;
    status.classList.add('ready');
  }
  if (reduced.matches) { finish(); return; }
  let start;
  function tick(now) {
    start ??= now;
    const count = Math.floor((now - start) / 10);
    if (count >= code.length || reduced.matches) { finish(); return; }
    target.textContent = code.slice(0, count);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
