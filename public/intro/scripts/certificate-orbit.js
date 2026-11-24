import { newMaterials } from './award-data.js';
import { chapterPreview } from './image-loading.js';
// 椭球投影沿用用户参考文件的 Fibonacci 分布与 yaw / pitch 旋转。
export function setupCertificateOrbit() {
  const oval = document.querySelector('#certificate-oval');
  const chapter = document.querySelector('#certificates');
  const toggle = document.querySelector('#orbit-toggle');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let yaw=.5, pitch=-.1, paused=reduce.matches, dragging=false, dragAmount=0, lastX=0,lastY=0;
  let frameId=0, previous=0, width=0,height=0,focused=false;
  const items=newMaterials.map((material,i)=>{
    const button=document.createElement('button');button.className='orbit-document';button.type='button';
    button.setAttribute('aria-label',`放大 ${material.title}`);
    const image=document.createElement('img');image.alt=material.title;image.draggable=false;chapterPreview(image,material.image,chapter);
    const caption=document.createElement('span');caption.textContent=`${String(i+1).padStart(2,'0')} / ${material.category}`;
    button.append(image,caption);oval.append(button);
    button.addEventListener('click',()=>{if(dragAmount<6)document.dispatchEvent(new CustomEvent('openmaterial',{detail:{items:newMaterials,index:i}}));});
    const y=1-2*(i+.5)/newMaterials.length,a=i*2.399963,r=Math.sqrt(1-y*y);
    return {element:button,x:Math.cos(a)*r,y,z:Math.sin(a)*r};
  });
  function paint(){
    const halfW=width*.37,halfH=height*.37,c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    for(const v of items){const x=v.x*c-v.z*s,z0=v.x*s+v.z*c,y=v.y*cp-z0*sp,z=v.y*sp+z0*cp;
      const scale=.48+(z+1)*.29;
      v.element.style.transform=`translate(-50%,-50%) translate3d(${x*halfW}px,${y*halfH}px,0) scale(${scale})`;
      v.element.style.zIndex=String(Math.round((z+1)*100));v.element.style.opacity=String(z>0?1:.12+Math.pow((z+1)*.5,1.4)*.3);
      v.element.style.pointerEvents=z<-.5?'none':'auto';v.element.tabIndex=z<-.5?-1:0;
    }
  }
  function isRunning(){return chapter.classList.contains('active')&&!document.hidden&&!paused&&!reduce.matches&&!dragging&&!focused&&!document.querySelector('dialog[open]')&&!document.body.classList.contains('is-transitioning');}
  function frame(now){frameId=0;if(!isRunning())return;const delta=previous?Math.min(now-previous,50):16;previous=now;yaw+=delta*.00012;paint();frameId=requestAnimationFrame(frame);}
  function sync(){cancelAnimationFrame(frameId);frameId=0;previous=0;toggle.textContent=paused?'继续旋转 ▷':'暂停旋转 Ⅱ';toggle.setAttribute('aria-pressed',String(paused));if(isRunning())frameId=requestAnimationFrame(frame);}
  new ResizeObserver(entries=>{width=entries[0].contentRect.width;height=entries[0].contentRect.height;paint();}).observe(oval);
  toggle.addEventListener('click',()=>{paused=!paused;sync();});
  document.querySelector('#orbit-reset').addEventListener('click',()=>{yaw=.5;pitch=-.1;paint();});
  oval.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse'&&event.button!==0)return;dragging=true;dragAmount=0;lastX=event.clientX;lastY=event.clientY;sync();event.stopPropagation();});
  oval.addEventListener('pointermove',event=>{if(!dragging)return;const dx=event.clientX-lastX,dy=event.clientY-lastY;lastX=event.clientX;lastY=event.clientY;dragAmount+=Math.abs(dx)+Math.abs(dy);if(dragAmount>6&&!oval.hasPointerCapture(event.pointerId))oval.setPointerCapture(event.pointerId);yaw+=dx*.008;pitch=Math.max(-.65,Math.min(.65,pitch+dy*.003));paint();});
  const end=()=>{dragging=false;sync();setTimeout(()=>{dragAmount=0;},0);};oval.addEventListener('pointerup',end);oval.addEventListener('pointercancel',end);oval.addEventListener('lostpointercapture',end);
  oval.addEventListener('wheel',event=>{event.preventDefault();event.stopPropagation();yaw+=Math.max(-100,Math.min(100,event.deltaY+event.deltaX))*.003;paint();},{passive:false});
  oval.addEventListener('touchstart',event=>event.stopPropagation(),{passive:true});oval.addEventListener('touchend',event=>event.stopPropagation(),{passive:true});
  oval.addEventListener('focusin',()=>{focused=true;sync();});oval.addEventListener('focusout',()=>{focused=false;sync();});
  oval.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight'].includes(event.code)){event.preventDefault();event.stopPropagation();yaw+=event.code==='ArrowRight'?.22:-.22;paint();}});
  document.addEventListener('chapterchange',sync);document.addEventListener('chaptersettled',sync);document.addEventListener('visibilitychange',sync);reduce.addEventListener('change',()=>{if(reduce.matches)paused=true;sync();});
  new MutationObserver(sync).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  sync();
}
