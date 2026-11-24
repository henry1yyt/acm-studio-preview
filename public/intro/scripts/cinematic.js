
export function setupCinematic(){
const dialog=document.querySelector('#intro-dialog');const root=document.getElementById('acm-v2');if(!root||root.dataset.boot)return;root.dataset.boot='yes';const $=s=>root.querySelector(s);const intro=$('#avIntro'),home=$('#avHome'),cinema=$('#avCinema'),zo=$('#avZoom'),dim=$('#avFocusDim'),black=$('#avBlack'),canvas=$('#avTunnel'),out=$('#avOutText'),build=$('#avBuild'),ready=$('#avReady'),lines=$('#avLines'),cmd=$('#avCmd'),start=$('#avStart');// Deliberate pacing for a live presentation; reduced motion still skips immediately.
const timings={type:12,output:46,build:420,hold:560,zoom:1250,center:420,ac:2200,black:240,tunnel:2200,cross:560};let mode='intro',runId=0,raf=0,unused=0;const delay=ms=>new Promise(r=>setTimeout(r,ms));const codeText='#include <iostream>\n\nint main() {\n    std::cout << "Hello, World!";\n    return 0;\n}';const codeRows=codeText.split('\n');function escape(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}function drawText(n){let remain=n,html='';for(let i=0;i<codeRows.length;i++){const part=codeRows[i].slice(0,Math.max(0,remain));remain-=part.length+1;let s=escape(part).replace(/(#include|\bint\b|\breturn\b)/g,'<span class="av-code-kw">$1</span>').replace(/(&lt;iostream&gt;)/g,'<span class="av-code-inc">$1</span>').replace(/(&quot;Hello, World!&quot;|"Hello, World!")/g,'<span class="av-code-str">$1</span>');let caret=remain===-1|| (i===0&&n===0)?'<span class="av-empty-cursor"></span>':'';html+=`<div class="av-code-row"><span class="av-ln">${String(i+1).padStart(2,'0')}</span><span class="av-code-content">${s}${caret}</span></div>`}lines.innerHTML=html}function setStages(n){[...$('#avTimeline').children].forEach((e,i)=>e.className=i<n?'done':i===n?'on':'')}drawText(0);
const checkWrap=$('#avAcChecks'),confetti=$('#avAcParticles');
for(let k=0;k<10;k++){const tile=document.createElement('span');tile.className='av-ac-check';tile.style.setProperty('--i',k);tile.textContent='AC';tile.title='测试点 #'+(k+1)+' 已通过';checkWrap.appendChild(tile)}
const colors=['#77ef85','#baff79','#f4e775','#6ad9ed','#a9ffce'];
for(let k=0;k<42;k++){const el=document.createElement('i');el.className='av-ac-confetti';const angle=(k*137.508)*Math.PI/180,dist=130+((k*29)%240);el.style.setProperty('--tx',Math.cos(angle)*dist+'px');el.style.setProperty('--ty',Math.sin(angle)*dist*.74+'px');el.style.setProperty('--r',(k*41%180)+'deg');el.style.setProperty('--delay',((k*7)%17)*.02+'s');el.style.setProperty('--color',colors[k%colors.length]);confetti.appendChild(el)}
async function proceed(){if(matchMedia('(prefers-reduced-motion: reduce)').matches){showHome();return;}if(mode!=='intro')return;const id=++runId;mode='typing';start.disabled=true;intro.classList.add('playing');cmd.textContent='g++ hello_world.cpp -o hello && ./hello';for(let i=1;i<=codeText.length;i++){if(id!==runId)return;drawText(i);if(timings.type)await delay(i%20===0?timings.type*3:timings.type)}if(id!==runId)return;build.textContent='// BUILD COMPLETED · EXIT CODE 0';ready.textContent='✓ SUCCESS';ready.style.color='#8ce8be';setStages(1);await delay(timings.build);for(let i=1;i<=13;i++){if(id!==runId)return;out.textContent='Hello, World!'.slice(0,i);await delay(timings.output)}if(id!==runId)return;await delay(timings.hold);if(id!==runId)return;await zoomSequence(id)}
async function zoomSequence(id){
  mode='zoom';cinema.classList.add('active');dim.style.opacity='0';
  zo.style.opacity='1';$('#avAcScene').classList.remove('on');black.classList.remove('on');canvas.style.opacity='0';
  const r=out.getBoundingClientRect(),stage=intro.getBoundingClientRect(),font=parseFloat(getComputedStyle(out).fontSize)||20;
  const W=root.clientWidth,H=Math.min(intro.offsetHeight,Math.max(420,window.innerHeight||720));
  const textCenterX=r.left+r.width/2-stage.left,textCenterY=r.top+r.height/2-stage.top;
  zo.style.left='50%';zo.style.top=(H/2)+'px';zo.style.fontSize=font+'px';zo.style.transformOrigin='center center';
  const tw=Math.max(1,zo.offsetWidth),th=Math.max(1,zo.offsetHeight);
  // Both the layout anchor and the scale origin are centered; no offscreen overshoot.
  const dx=textCenterX-W/2,dy=textCenterY-H/2;
  const maxScale=Math.min(W*.76/tw,H*.28/th,4.4);
  const scale=Math.max(.7,maxScale);
  const initial=`translate(-50%,-50%) translate(${dx}px,${dy}px) scale(1)`;
  const centered=`translate(-50%,-50%) translate(0px,0px) scale(${scale})`;
  zo.style.transform=initial;
  dim.style.opacity='1';
  const anim=zo.animate([{transform:initial,opacity:1},{offset:.76,transform:centered,opacity:1},{transform:centered,opacity:1}],{duration:timings.zoom,easing:'cubic-bezier(.22,.75,.12,1)',fill:'forwards'});
  await anim.finished.catch(()=>{});
  if(id!==runId)return;
  zo.style.transform=centered;anim.cancel();
  await delay(timings.center);if(id!==runId)return;
  mode='accepted';zo.style.opacity='0';
  $('#avAcScene').classList.add('on');
  await delay(timings.ac);if(id!==runId)return;
  black.classList.add('on');
  await delay(timings.black);if(id!==runId)return;
  $('#avAcScene').classList.remove('on');
  await tunnelSequence(id)
}
async function tunnelSequence(id){mode='tunnel';canvas.style.opacity='1';black.classList.remove('on');zo.style.opacity='0';dim.style.opacity='0';$('#avTunnelTag').style.opacity='1';intro.style.display='none';home.style.display='block';home.classList.remove('revealed');const ctx=canvas.getContext('2d');if(!ctx){showHome();return}let cw=0,ch=0,dpr=1;function size(){dpr=Math.min(devicePixelRatio||1,2);const r=root.getBoundingClientRect();cw=r.width;ch=Math.min(window.innerHeight||720,760);canvas.width=cw*dpr;canvas.height=ch*dpr;canvas.style.height=ch+'px';ctx.setTransform(dpr,0,0,dpr,0,0)}size();const tokens=['{ }','std::vector','ACM','DP','O(n log n)','CCPC','while(true)','int main()','010101','algorithm','graph','return 0;','// GO','cout <<','binary_search','HELLO','100101','BLUE BRIDGE','for(int i=0)','Dijkstra'];const n=126,stars=Array.from({length:n},(_,i)=>({ang:i*2.399963,z:((i*41)%139)/139,speed:.55+(i%11)*.061,word:tokens[i%tokens.length],lane:Math.sin(i*13.9)*.32+1}));const t0=performance.now();const duration=timings.tunnel;function paint(now){if(id!==runId)return;let t=Math.min(1,(now-t0)/duration),cx=cw*.5,cy=ch*.49,R=Math.max(cw,ch)*1.05;ctx.fillStyle='#02070f';ctx.fillRect(0,0,cw,ch);const gradient=ctx.createRadialGradient(cx,cy,3,cx,cy,R*.75);gradient.addColorStop(0,'#163a60');gradient.addColorStop(.24,'#0a1f39');gradient.addColorStop(.75,'#02070f');ctx.fillStyle=gradient;ctx.fillRect(0,0,cw,ch);for(const s of stars){const p=(s.z+t*s.speed*1.8)%1,proj=p*p,rad=(8+proj*R)*s.lane;const x=cx+Math.cos(s.ang)*rad,y=cy+Math.sin(s.ang)*rad*.72;const alpha=Math.min(1,p*9)*Math.min(1,(1-p)*11);ctx.save();ctx.translate(x,y);ctx.rotate(s.ang);ctx.globalAlpha=alpha*(.19+proj*.72);ctx.fillStyle=p>.63?'#c6f1ff':'#7cb4ec';ctx.font=`${Math.round(8+proj*21)}px Consolas,monospace`;ctx.shadowColor='#82d8ff';ctx.shadowBlur=0;ctx.fillText(s.word,0,0);if(p>.3){ctx.globalAlpha=alpha*.23;ctx.strokeStyle='#b8eaff';ctx.lineWidth=1+proj;ctx.beginPath();ctx.moveTo(-proj*110,0);ctx.lineTo(-8,0);ctx.stroke()}ctx.restore()}if(t>=.61&&home.style.display==='block'&&!home.classList.contains('revealed')){home.classList.add('revealed');dialog.classList.add('exiting');canvas.style.opacity='0';$('#avTunnelTag').style.opacity='0'}if(t<1){raf=requestAnimationFrame(paint)}else{completeCrossfade(id)}}raf=requestAnimationFrame(paint)}
async function completeCrossfade(id){if(id!==runId)return;canvas.style.opacity='0';$('#avTunnelTag').style.opacity='0';await delay(timings.cross);if(id!==runId)return;cinema.classList.remove('active');intro.style.display='none';mode='home';home.style.display='block';home.classList.add('revealed');setStages(2);showHome();}
function showHome(){runId++;cancelAnimationFrame(raf);mode='home';dialog.close();document.querySelector('#hello-title').focus({preventScroll:true})}
function reset(){dialog.classList.remove('exiting');runId++;cancelAnimationFrame(raf);mode='intro';intro.style.display='flex';intro.classList.remove('playing');home.style.display='none';home.classList.remove('revealed');cinema.classList.remove('active');canvas.style.opacity='0';zo.style.opacity='0';$('#avAcScene').classList.remove('on');black.classList.remove('on');dim.style.opacity='0';start.disabled=false;build.textContent='// SYSTEM IS READY';ready.textContent='● STANDBY';ready.style.color='';out.textContent='';cmd.textContent='waiting for execution...';drawText(0);setStages(0);root.scrollIntoView({behavior:'instant',block:'start'})}
start.addEventListener('click',proceed);$('#avSkip').addEventListener('click',showHome);document.querySelector('#replay-opening').addEventListener('click',()=>{reset();dialog.showModal()});
dialog.addEventListener('cancel',e=>{e.preventDefault();showHome()});dialog.addEventListener('close',()=>{runId++;cancelAnimationFrame(raf);root.getAnimations({subtree:true}).forEach(a=>a.cancel())});
if(!location.hash || location.hash==='#hello') dialog.showModal();
}
