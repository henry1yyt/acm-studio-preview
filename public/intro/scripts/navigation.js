const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** 全屏章节控制器。每个内容图层独立动画，章节容器本身不做平移动画。 */
export function setupNavigation() {
  const sections = [...document.querySelectorAll('.chapter')];
  const dots = [...document.querySelectorAll('.chapter-nav a')];
  const labels = dots.map(dot => dot.querySelector('span').textContent);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const previous = document.querySelector('#previous');
  const next = document.querySelector('#next');
  let current = 0, locked = false, wheelTotal = 0, lastWheel = 0, gestureUntil = 0;
  let touch = null, transition = null;
  const panel = () => sections[current].querySelector('.chapter-scroll');
  const canScroll = (element, direction) => direction > 0
    ? element.scrollTop + element.clientHeight < element.scrollHeight - 3
    : element.scrollTop > 3;
  const modalOpen = () => Boolean(document.querySelector('dialog[open]'));

  function update() {
    dots.forEach((dot, i) => i === current ? dot.setAttribute('aria-current', 'step') : dot.removeAttribute('aria-current'));
    previous.disabled = current === 0;
    next.disabled = current === sections.length - 1;
    document.querySelector('#current-page').textContent = String(current + 1).padStart(2, '0');
    document.querySelector('#chapter-label').textContent = labels[current];
    document.querySelector('#progress-bar').style.transform = `scaleX(${(current + 1) / sections.length})`;
    document.body.dataset.scene = String(current);
    document.body.dataset.chapter = sections[current].id;
    document.documentElement.style.setProperty('--chapter-shift', `${-current * 14}px`);
    document.querySelector('#announcement').textContent = `第 ${current + 1} 章，共 ${sections.length} 章。${sections[current].querySelector('h1,h2').textContent}`;
    document.dispatchEvent(new CustomEvent('chapterchange', { detail: { index: current } }));
  }

  function turnDuringTransition(direction) {
    if (!transition || reduce.matches) return false;
    const reversed = direction !== transition.direction;
    if (transition.reversed === reversed) return true;
    transition.reversed = reversed;
    transition.animations.forEach(animation => animation.reverse());
    current = reversed ? transition.from : transition.to;
    history.replaceState(null, '', `#${sections[current].id}`); update();
    return true;
  }

  function layerFrames(element, entering, direction, index) {
    const depth = Number(element.dataset.depth || 1);
    const mobile = innerWidth < 700;
    const travel = direction * (mobile ? 30 + depth * 20 : 52 + depth * 40);
    const visual = element.matches('.hero-art,.join-console,.algorithm-panel,.skill-tree,.benefits-evidence,.certificate-universe,.alumni-careers,.award-stage,.proof-frame,.benefit-image img');
    const heading = element.matches('.section-heading,.hero-title,.join-title');
    const side = visual ? direction * (mobile ? 18 : 55) : heading ? -direction * 22 : direction * (index % 2 ? 16 : -16);
    const far = `translate3d(${side}px,${entering ? travel : -travel * .72}px,0)${visual ? ` perspective(1200px) rotateX(${direction * (entering ? 6 : -3)}deg) rotateY(${direction * (entering ? -4 : 2)}deg) scale(${entering ? .94 : .98})` : ' scale(1)'}`;
    const rest = 'translate3d(0,0,0) perspective(1200px) rotateX(0deg) rotateY(0deg) scale(1)';
    if (entering) {
      const wait = .12 + Math.min(index * .035, .16);
      return [{opacity:0,transform:far,offset:0},{opacity:0,transform:far,offset:wait,easing:ease},{opacity:1,transform:rest,offset:1}];
    }
    return [{opacity:1,transform:rest,offset:0,easing:ease},{opacity:0,transform:far,offset:.27},{opacity:0,transform:far,offset:1}];
  }

  async function go(index, { focus = true, historyMode = 'replace', instant = false } = {}) {
    if (locked) {
      if (transition && (index === transition.from || index === transition.to)) turnDuringTransition(index === transition.to ? transition.direction : -transition.direction);
      return false;
    }
    if (index < 0 || index >= sections.length || index === current || modalOpen()) return false;
    locked = true; wheelTotal = 0;
    const from = current, outgoing = sections[from], incoming = sections[index];
    const direction = index > from ? 1 : -1;
    document.body.classList.add('is-transitioning');
    outgoing.inert = true; outgoing.setAttribute('aria-hidden','true'); outgoing.classList.remove('active'); outgoing.classList.add('leaving');
    current = index; incoming.querySelector('.chapter-scroll').scrollTop = 0;
    incoming.classList.add('active'); incoming.inert = true; incoming.setAttribute('aria-hidden','false');
    if (historyMode !== 'none') history.replaceState(null,'',`#${incoming.id}`);
    update();
    let monitor = 0;
    if (!instant && !reduce.matches) {
      const animations = [];
      for (const [section,entering] of [[outgoing,false],[incoming,true]]) {
        for (const [i,element] of [...section.querySelectorAll('.layer'),...section.querySelectorAll('.achievement-proof .proof-frame,.benefit-image img,.alumni-career')].entries()) animations.push(element.animate(layerFrames(element,entering,direction,i),{duration:900,easing:'linear',fill:'both'}));
      }
      // 静态文案一起退场。统一时间轴让任何中途反向都可回到原章。
      const clock = outgoing.animate([{opacity:1,offset:0},{opacity:0,offset:.27},{opacity:0,offset:1}],{duration:900,fill:'both'});
      animations.push(clock);
      transition = {from,to:index,direction,reversed:false,animations};
      const sample = () => {
        const progress = Math.max(0,Math.min(1,Number(clock.currentTime || 0)/900));
        outgoing.classList.toggle('leaving', progress < .28);
        document.dispatchEvent(new CustomEvent('chaptermotion',{detail:{from,to:index,progress}}));
        monitor = requestAnimationFrame(sample);
      };
      sample();
      await Promise.all(animations.map(animation=>animation.finished.catch(()=>{})));
      cancelAnimationFrame(monitor);
      // 先确定可见章节，再清理 fill 样式，避免旧标题恢复时闪回。
      outgoing.classList.remove('active','leaving'); incoming.classList.remove('active','leaving');
      sections[current].classList.add('active');
      animations.forEach(animation=>animation.cancel()); transition = null;
    } else outgoing.classList.remove('leaving');
    sections.forEach((section,i)=>{section.inert=i!==current;section.setAttribute('aria-hidden',String(i!==current));});
    document.body.classList.remove('is-transitioning');
    document.dispatchEvent(new CustomEvent('chaptersettled',{detail:{index:current}}));
    if (focus) sections[current].querySelector('h1,h2').focus({preventScroll:true});
    locked = false; gestureUntil = performance.now() + (reduce.matches ? 120 : 220);
    return true;
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const index = sections.findIndex(section => `#${section.id}` === link.getAttribute('href'));
    if (index < 0) return;
    event.preventDefault();
    if (index === current) sections[current].querySelector('h1,h2').focus({ preventScroll: true });
    else go(index);
  });
  previous.addEventListener('click', () => go(current - 1));
  next.addEventListener('click', () => go(current + 1));

  window.addEventListener('wheel', event => {
    if (modalOpen() || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const now = performance.now();
    if (locked && transition && Math.abs(event.deltaY) >= 45) turnDuringTransition(Math.sign(event.deltaY));
    if (locked || now < gestureUntil) {
      event.preventDefault(); lastWheel = now; wheelTotal = 0;
      // 触控板惯性输入持续到动画末尾时，要求至少短暂停顿后才开始新手势。
      gestureUntil = now + 180;
      return;
    }
    const scroller = panel();
    if (canScroll(scroller, Math.sign(event.deltaY))) {
      wheelTotal = 0; lastWheel = now;
      if (!scroller.contains(event.target)) { event.preventDefault(); scroller.scrollBy({ top: event.deltaY * (event.deltaMode === 1 ? 16 : 1) }); }
      return;
    }
    event.preventDefault();
    if (now - lastWheel > 220 || Math.sign(event.deltaY) !== Math.sign(wheelTotal)) wheelTotal = 0;
    lastWheel = now;
    wheelTotal += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroller.clientHeight : 1);
    if (Math.abs(wheelTotal) >= 45) { const direction = Math.sign(wheelTotal); wheelTotal = 0; go(current + direction); }
  }, { passive: false });

  window.addEventListener('keydown', event => {
    if (modalOpen() || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input,textarea,select,[contenteditable=true]')) return;
    if (event.code === 'Space' && event.target.closest('button,a,summary')) return;
    const forward = ['ArrowDown', 'ArrowRight', 'PageDown', 'Space'].includes(event.code);
    const backward = ['ArrowUp', 'ArrowLeft', 'PageUp'].includes(event.code);
    if (!forward && !backward) return;
    event.preventDefault();
    const direction = forward ? (event.code === 'Space' && event.shiftKey ? -1 : 1) : -1;
    if (locked) { turnDuringTransition(direction); return; }
    const scroller = panel();
    if (canScroll(scroller, direction)) scroller.scrollBy({ top: direction * scroller.clientHeight * .75, behavior: reduce.matches ? 'instant' : 'smooth' });
    else go(current + direction);
  });

  window.addEventListener('touchstart', event => {
    if (modalOpen() || event.touches.length !== 1) { touch = null; return; }
    const point = event.touches[0], scroller = panel();
    touch = { x: point.clientX, y: point.clientY, scrollTop: scroller.scrollTop, top: !canScroll(scroller, -1), bottom: !canScroll(scroller, 1), blocked: locked, interactive: Boolean(event.target.closest('button,a,input,summary')) };
  }, { passive: true });
  window.addEventListener('touchend', event => {
    if (!touch || modalOpen()) { touch = null; return; }
    const point = event.changedTouches[0], deltaY = touch.y - point.clientY, deltaX = touch.x - point.clientX;
    if (locked && Math.abs(deltaY) > 65 && Math.abs(deltaY) > Math.abs(deltaX) * 1.3) { turnDuringTransition(Math.sign(deltaY)); touch = null; return; }
    if (!touch.blocked && !touch.interactive && Math.abs(deltaY) > 65 && Math.abs(deltaY) > Math.abs(deltaX) * 1.3 && Math.abs(panel().scrollTop - touch.scrollTop) < 6) {
      const direction = Math.sign(deltaY);
      if ((direction > 0 && touch.bottom) || (direction < 0 && touch.top)) go(current + direction);
    }
    touch = null;
  }, { passive: true });
  window.addEventListener('touchcancel', () => { touch = null; });
  window.addEventListener('hashchange', async () => {
    const index = sections.findIndex(section => `#${section.id}` === location.hash);
    if (index >= 0 && !locked) await go(index, { historyMode: 'none' });
    else history.replaceState(null, '', `#${sections[current].id}`);
  });
  reduce.addEventListener('change',()=>{if(reduce.matches&&transition)transition.animations.forEach(animation=>animation.finish());});
  const initial = sections.findIndex(section => `#${section.id}` === location.hash);
  if (initial > 0) go(initial, { focus: false, historyMode: 'none', instant: true });
  else { sections[0].inert = false; update(); }
  return { go, get index() { return current; }, get locked() { return locked; } };
}
