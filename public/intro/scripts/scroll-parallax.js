/** 长页内部滚动的视差随位置计算，上下滚动可反复进出，保留主体文字布局。 */
export function setupScrollParallax(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 for(const section of document.querySelectorAll('.chapter')){
  const panel=section.querySelector('.chapter-scroll');
  const targets=[...section.querySelectorAll('.section-heading h2,.hero-title,.benefits-evidence,.alumni-layout,.studio-photo img,.join-console,.hero-art,.roadmap-detail')];
  let raf=0;
  const reset=()=>{targets.forEach(el=>{el.style.translate='';});};
  const draw=()=>{raf=0;if(reduced.matches||document.body.classList.contains('is-transitioning')||!section.classList.contains('active'))return;
   const amount=panel.scrollTop;
   targets.forEach(el=>{const title=el.matches('h1,h2'),speed=title?.045:el.matches('img')?-.035:.025;const cap=innerWidth<700?10:22;const y=Math.max(-cap,Math.min(cap,amount*speed));el.style.translate=`0 ${-y}px`;});
  };
  panel.addEventListener('scroll',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);},{passive:true});
  document.addEventListener('chapterchange',()=>{cancelAnimationFrame(raf);reset();});reduced.addEventListener('change',reset);
 }
}
