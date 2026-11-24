import { createLiquidOrb } from './liquid-orb.js';
import { materials as pptMaterials } from './content.js';
import { honorCylinderPose } from './cylinder-geometry.js';
import { preparePreview, registerChapterPreviews } from './image-loading.js';
import { createCurvedCard } from './curved-card.js';
export { honorCylinderPose } from './cylinder-geometry.js';

/** 19 张真实相片与简短图注，绕竖直圆柱旋转上升。 */
export function createHonorSphere(container, slides, {select, open}) {
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const brief=[
  '把练习写进日常，把荣誉留在这里。',
  '从工作室出发，和队友并肩走进赛场。',
  'ICPC 区域赛与全国邀请赛的真实获奖记录。',
  '团队省亚军；国家个人二等奖 1 项、三等奖 2 项。',
  '第十六届东北赛：二等奖 1 项、三等奖 2 项。',
  '第二届辽宁省赛：一等奖 3 项、二等奖 3 项、三等奖 6 项。',
  '上一届参赛：10 项国家级奖项，不含优秀奖。',
  '从第一场校赛出发，积累下一次进步。',
  '2 篇学生第一作者论文，代码之外还有探索。',
 ];
 const entries=slides.flatMap((slide,theme)=>slide.evidence.map((id,imageIndex)=>{
  const file=id.slice(4),source=pptMaterials.find(item=>item.file===file);
  return {theme,imageIndex,file,title:source.title,caption:brief[theme],page:source.page};
 }));
 const starts=slides.map((_,theme)=>entries.findIndex(item=>item.theme===theme));
 registerChapterPreviews('arena', entries.slice(0,3).map(entry=>`assets/awards/${entry.file}`));
 container.innerHTML=`<div class="honor-universe cylinder-universe" role="group" aria-label="滚动浏览绕球体旋转上升的图文相框"><div class="honor-orb" aria-hidden="true"><div class="orb-fallback"></div><canvas class="orb-material"></canvas></div><div class="cylinder-index" aria-hidden="true">01</div><div class="honor-orbit-cards"></div></div>`;
 const universe=container.querySelector('.honor-universe'),cards=container.querySelector('.honor-orbit-cards'),orb=container.querySelector('.honor-orb'),canvas=container.querySelector('.orb-material');
 let material=null,materialAttempted=false;
 const imageLoaders=[];
 let slot=0,position=0,target=0,raf=0,last=0,width=0,height=0,orbWidth=720,clock=0,lastDraw=0,driven=false;
 let dragging=false,lastX=0,lastY=0,moved=0,settle=0;
 const frames=entries.map((entry,i)=>{
  const article=document.createElement('article');article.className='honor-orbit-card cylinder-card';article.setAttribute('aria-label',entry.title);
  const button=document.createElement('button');button.className='orbit-proof';button.type='button';button.setAttribute('aria-label',`放大 ${entry.title}`);
  const image=document.createElement('img');image.alt=entry.title;image.draggable=false;
  imageLoaders.push(preparePreview(image,`assets/awards/${entry.file}`,{defer:true}));
  if(entries[i].theme===0)image.className='cabinet-crop';
  const caption=document.createElement('div');caption.className='orbit-narrative';
  const shortTitles={'p16-image29.png':'ICPC 上海区域赛 · 铜奖','p16-image30.png':'ICPC 陕西邀请赛 · 银奖'};
  const title=document.createElement('h3');title.className='sphere-title';title.textContent=shortTitles[entry.file]||entry.title.replace('辽宁省大学生程序设计竞赛获奖名单','辽宁省赛 · 获奖名单').replace('中国大学生程序设计竞赛现场','CCPC 赛事现场').replace('全国邀请赛','邀请赛').replace('证书','').replace('（原始截图）','');
  const text=document.createElement('p');text.className='sphere-description';text.textContent=entry.caption;
  caption.append(title,text);button.append(image,caption);article.append(button);cards.append(article);
  button.addEventListener('click',()=>{if(moved>6)return;if(i!==slot){setSlot(i,true);return;}open(entry.theme,entry.imageIndex);});return article;
 });
 const frameStates=frames.map(()=>({}));
 const surfaces=frames.map(createCurvedCard);
 function syncSurfaces(){const active=document.querySelector('#arena').classList.contains('active')&&!document.hidden&&!document.querySelector('dialog[open]')&&!document.body.classList.contains('is-transitioning');surfaces.forEach((surface,i)=>surface.setEnabled(active&&frameStates[i].visible));}
 function paintCards(){
  frames.forEach((frame,i)=>{
   const state=frameStates[i],distance=i-position,visible=Math.abs(distance)<3.4,front=i===slot;
   if(state.visible!==visible){frame.style.visibility=visible?'visible':'hidden';state.visible=visible;}
   if(state.front!==front){frame.classList.toggle('is-front',front);frame.inert=!front;frame.setAttribute('aria-hidden',String(!front));state.front=front;}
   if(!visible)return;
   const pose=honorCylinderPose(distance,width,height),opacity=1,zIndex=Math.round(45+55*pose.depth);
   if(state.opacity!==opacity){frame.style.opacity=String(opacity);state.opacity=opacity;}
   if(state.zIndex!==zIndex){frame.style.zIndex=String(zIndex);state.zIndex=zIndex;}
   frame.style.transform=`perspective(1200px) translate3d(${pose.x}px,${pose.y}px,${pose.z}px) rotateY(${pose.theta*180/Math.PI}deg)`;
  });
  loadNearbyImages();
  syncSurfaces();
  
 }
 function loadNearbyImages(){if(!document.querySelector('#arena').classList.contains('active'))return;for(let i=Math.max(0,Math.ceil(position-2.25));i<=Math.min(imageLoaders.length-1,Math.floor(position+2.25));i++)imageLoaders[i]();}
 function paintMaterial(now,force=false){if(!document.querySelector('#arena').classList.contains('active')||document.hidden||document.querySelector('dialog[open]')||document.body.classList.contains('is-transitioning'))return;if(!materialAttempted){materialAttempted=true;material=createLiquidOrb(canvas);if(material)orb.classList.add('has-webgl');}if(material&&(force||now-lastDraw>42)){lastDraw=now;material.draw(position*.24,Math.abs(target-position),orbWidth,clock);}}
 function enabled(){return document.querySelector('#arena').classList.contains('active')&&!document.hidden&&!document.querySelector('dialog[open]')&&!document.body.classList.contains('is-transitioning')&&!reduced.matches;}
 function frame(now){raf=0;if(!enabled()){last=0;universe.dataset.materialPlaying='false';return;}const dt=last?Math.min(now-last,50):16;last=now;clock+=dt*.001;
  if(Math.abs(target-position)>.0007){position+=(target-position)*(1-Math.exp(-dt/115));paintCards();}else if(position!==target){position=target;paintCards();}
  paintMaterial(now);if(enabled())raf=requestAnimationFrame(frame);else{last=0;universe.dataset.materialPlaying='false';}
 }
 function syncLoop(){loadNearbyImages();syncSurfaces();const active=enabled();if(universe.dataset.materialPlaying!==String(active))universe.dataset.materialPlaying=String(active);if(active){if(!raf){last=0;raf=requestAnimationFrame(frame);}}else{cancelAnimationFrame(raf);raf=0;last=0;paintMaterial(performance.now(),true);}}
 function refreshLabel(){universe.dataset.photoIndex=String(slot);container.querySelector('.cylinder-index').textContent=String(slot+1).padStart(2,'0');}
 function syncIndex(){const nearest=Math.round(target);if(nearest!==slot){slot=nearest;refreshLabel();driven=true;select(entries[slot].theme,false);driven=false;}}
 function update(theme,animate=true){if(driven)return;slot=starts[theme];target=slot;refreshLabel();if(!animate||reduced.matches){position=target;paintCards();paintMaterial(performance.now(),true);}syncLoop();}
 function setSlot(index,animate=true){target=Math.max(0,Math.min(entries.length-1,index));syncIndex();if(!animate||reduced.matches){position=target;paintCards();}syncLoop();}
 function snap(){clearTimeout(settle);if(dragging)return;setSlot(Math.round(target),true);}
 new ResizeObserver(entries=>{orbWidth=entries[0].contentRect.width;paintMaterial(performance.now(),true);}).observe(orb);
 new ResizeObserver(entries=>{width=entries[0].contentRect.width;height=entries[0].contentRect.height;const mobile=innerWidth<=600||matchMedia('(pointer: coarse)').matches,config={width:frames[0].clientWidth,height:frames[0].clientHeight,radius:honorCylinderPose(0,width,height).radius,count:mobile?24:36,mobile};surfaces.forEach(surface=>surface.configure(config));paintCards();}).observe(universe);
 container.addEventListener('wheel',event=>{if(event.ctrlKey||document.body.classList.contains('is-transitioning'))return;event.preventDefault();event.stopPropagation();const delta=(event.deltaY+event.deltaX)*(event.deltaMode===1?16:1);setSlot(target+Math.max(-180,Math.min(180,delta))/180,true);clearTimeout(settle);settle=setTimeout(snap,200);},{passive:false});
 universe.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse'&&event.button!==0)return;dragging=true;moved=0;lastX=event.clientX;lastY=event.clientY;clearTimeout(settle);event.stopPropagation();});
 universe.addEventListener('pointermove',event=>{if(!dragging)return;const dx=event.clientX-lastX,dy=event.clientY-lastY;lastX=event.clientX;lastY=event.clientY;moved+=Math.abs(dx)+Math.abs(dy);if(moved>6&&!universe.hasPointerCapture(event.pointerId))universe.setPointerCapture(event.pointerId);setSlot(target-(dy+dx*.4)/Math.max(190,height*.42),true);});
 const finish=()=>{if(!dragging)return;dragging=false;snap();setTimeout(()=>moved=0,0);};universe.addEventListener('pointerup',finish);universe.addEventListener('pointercancel',finish);
 universe.addEventListener('touchstart',event=>event.stopPropagation(),{passive:true});universe.addEventListener('touchend',event=>event.stopPropagation(),{passive:true});
 function syncArenaChrome(){document.body.classList.toggle('arena-exhibit',document.querySelector('#arena').classList.contains('active'));}
 document.addEventListener('visibilitychange',syncLoop);document.addEventListener('chapterchange',()=>{clearTimeout(settle);syncArenaChrome();syncLoop();});document.addEventListener('chaptersettled',()=>{syncArenaChrome();syncLoop();});
 reduced.addEventListener('change',()=>{target=slot;position=slot;paintCards();syncLoop();});
 new MutationObserver(syncLoop).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 syncArenaChrome();update(0,false);return {update};
}
