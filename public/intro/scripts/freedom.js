/** A finite typography impact. No animation loop or external media is needed. */
export function setupFreedom() {
  const section = document.querySelector('#freedom');
  const scene = document.querySelector('#freedom-scene');
  const title = document.querySelector('#freedom-title');
  const letters = [...title.querySelectorAll('.freedom-char')];
  const replay = document.querySelector('#freedom-replay');
  const camera = scene.querySelector('.freedom-camera');
  const fragments = scene.querySelector('.freedom-fragments');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const animations = new Set();
  let run = 0, plays = 0;

  function stop(state = 'ready') {
    run++;
    animations.forEach(animation => animation.cancel());
    animations.clear();
    scene.dataset.state = state;
    replay.disabled = reduce.matches;
    replay.querySelector('span').textContent = reduce.matches ? '静态展示' : '重播冲击';
  }
  function animate(element, frames, options) {
    const animation = element.animate(frames, { fill: 'both', ...options });
    // Later letters are still falling when an earlier impact is interrupted.
    animation.finished.catch(() => {});
    animations.add(animation);
    return animation;
  }
  function makeFragments(mobile, origins) {
    const count = mobile ? 18 : 34;
    const dust = mobile ? 10 : 18;
    fragments.replaceChildren();
    const items = [];
    for (let i = 0; i < count + dust; i++) {
      const element = document.createElement('i');
      const shard = i < count;
      element.className = shard ? 'freedom-fragment' : 'freedom-dust';
      const letter = i % letters.length;
      element.style.left = `${origins[letter].x}px`;
      element.style.top = `${origins[letter].y}px`;
      if (shard) {
        const size = (mobile ? 5 : 8) + (i * 13 % (mobile ? 14 : 27));
        element.style.width = `${size}px`;
        element.style.height = `${size * (.55 + (i % 4) * .12)}px`;
        element.style.clipPath = i % 2 ? 'polygon(0 18%, 80% 0, 100% 67%, 20% 100%)' : 'polygon(0 0, 100% 28%, 36% 100%)';
      }
      fragments.append(element);
      items.push({ element, shard, index: i, letter });
    }
    return items;
  }

  async function play() {
    if (!section.classList.contains('active') || document.hidden || document.querySelector('dialog[open]') || document.body.classList.contains('is-transitioning')) return;
    stop();
    if (reduce.matches || typeof title.animate !== 'function') return;
    const id = run;
    const mobile = innerWidth <= 600 || matchMedia('(pointer: coarse)').matches;
    const width = scene.clientWidth;
    const bounds = scene.getBoundingClientRect();
    const origins = letters.map(letter => {
      const rect = letter.getBoundingClientRect();
      return { x: rect.left + rect.width / 2 - bounds.left, y: rect.bottom - bounds.top };
    });
    const items = makeFragments(mobile, origins);
    scene.dataset.state = 'falling';
    scene.dataset.plays = String(++plays);
    scene.dataset.landed = '0';
    replay.disabled = true;
    const landings = letters.map((letter, index) => {
      const far = `translate3d(0,${mobile ? -130 : -190}px,0) scale(1.08) rotate(${index % 2 ? -4 : 3}deg)`;
      const fall = animate(letter, [
        { transform: far, opacity: 0 },
        { offset: .12, transform: far, opacity: 1, easing: 'cubic-bezier(.6,0,.95,.6)' },
        { transform: 'translate3d(0,4px,0) scale(1.025,.92) rotate(0deg)', opacity: 1 }
      ], { duration: 460, delay: index * 380, easing: 'linear' });
      return fall.finished.catch(() => {}).then(() => {
        if (id !== run) return;
        impact(letter, index, mobile, width, origins[index], items.filter(item => item.letter === index));
      });
    });
    await Promise.all(landings);
    if (id !== run) return;
    await Promise.all([...animations].map(animation => animation.finished.catch(() => {})));
    if (id === run) stop();
  }

  function impact(letter, index, mobile, width, origin, items) {
    scene.dataset.state = 'impact';
    scene.dataset.landed = String(index + 1);
    animate(letter, [
      { transform: 'translate3d(0,4px,0) scale(1.025,.92)', opacity: 1 },
      { offset: .48, transform: 'translate3d(0,-5px,0) scale(.995,1.015)', opacity: 1 },
      { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 }
    ], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)' });
    const shake = (mobile ? 3 : 6) * (.8 + index * .05);
    animate(camera, [
      { transform: 'translate3d(0,0,0)' },
      { transform: `translate3d(${-shake}px,${shake}px,0)` },
      { transform: `translate3d(${shake * .65}px,${-shake * .5}px,0)` },
      { transform: `translate3d(${-shake * .3}px,${shake * .3}px,0)` },
      { transform: 'translate3d(0,0,0)' }
    ], { duration: 240, easing: 'ease-out' });
    for (const [element, direction] of [[section.querySelector('.freedom-condition'), -1], [section.querySelector('.freedom-outro'), 1]]) {
      const distance = (mobile ? 1 : 2) * direction;
      animate(element, [
        { transform: 'translate3d(0,0,0)' },
        { transform: `translate3d(${distance}px,${-distance}px,0)` },
        { transform: `translate3d(${-distance * .5}px,${distance * .5}px,0)` },
        { transform: 'translate3d(0,0,0)' }
      ], { duration: 220, easing: 'ease-out' });
    }
    animate(scene.querySelector('.freedom-impact-light'), [{ opacity: 0 }, { offset: .16, opacity: .45 + index * .1 }, { opacity: 0 }], { duration: 320 });
    animate(scene.querySelector('.freedom-fractures'), [
      { opacity: index ? .25 + (index - 1) * .1 : 0 },
      { offset: .18, opacity: .45 + index * .12 },
      { opacity: .25 + index * .1 }
    ], { duration: 340 });
    const waveX = (origin.x - width / 2) * .45;
    scene.querySelectorAll('.freedom-shockwave').forEach((wave, i) => animate(wave, [
      { transform: `translateX(${waveX}px) scale(.16,.3)`, opacity: .5 },
      { offset: .55, opacity: .2 },
      { transform: 'translateX(0px) scale(1.05,1.2)', opacity: 0 }
    ], { duration: index === 4 ? 720 + i * 90 : 350, delay: i * 20, easing: 'cubic-bezier(.16,1,.3,1)' }));

    for (const { element, shard, index: i } of items) {
      const side = i % 2 ? 1 : -1;
      const spread = .04 + ((i * 17) % 100) / 500;
      const x = side * width * spread;
      const start = side * (i % 5) * 2;
      const lift = (mobile ? 25 : 40) + (i * 23 % (mobile ? 60 : 105));
      const rotation = side * (50 + i * 19 % 160);
      animate(element, [
        { transform: `translate3d(${start}px,0,0) rotate(0deg)`, opacity: 0 },
        { offset: .06, opacity: shard ? 1 : .8 },
        { offset: .48, transform: `translate3d(${x * .6}px,${-lift}px,0) rotate(${rotation * .55}deg)`, opacity: shard ? .9 : .6 },
        { transform: `translate3d(${x}px,${30 + (i * 11 % 60)}px,0) rotate(${rotation}deg)`, opacity: 0 }
      ], { duration: (shard ? 650 : 520) + i * 11 % 180, delay: i % 3 * 10, easing: 'cubic-bezier(.2,.5,.3,1)' });
    }
    document.dispatchEvent(new CustomEvent('freedomimpact', { detail: { mobile, fragments: items.length, letter: letter.textContent, index, at: performance.now() } }));
  }

  replay.addEventListener('click', play);
  document.addEventListener('chapterchange', () => stop(section.classList.contains('active') ? (reduce.matches ? 'ready' : 'waiting') : 'inactive'));
  document.addEventListener('chaptersettled', () => { if (section.classList.contains('active')) play(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(section.classList.contains('active') ? 'ready' : 'inactive'); });
  window.addEventListener('resize', () => { if (animations.size) stop(section.classList.contains('active') ? 'ready' : 'inactive'); });
  reduce.addEventListener('change', () => stop(section.classList.contains('active') ? 'ready' : 'inactive'));
  new MutationObserver(() => {
    if (animations.size && document.querySelector('dialog[open]')) stop();
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  stop();
}
