import { createHonorSphere } from './honor-sphere.js';
import { newMaterials } from './award-data.js';
import { materials as pptMaterials } from './content.js';
import { preparePreview } from './image-loading.js';

// 每一页是一个讲解主题。证据编号对应 award-data.js，可按宣讲顺序修改。
export const achievementSlides = [
  { topic: '荣誉实景', title: '把热爱，写成荣誉。', scene: 'cabinet', accent: 'cyan', text: '这些奖牌与证书，见证了一届届成员的投入。把每天的练习，带到更大的赛场。', facts: [], evidence: ['ppt:p16-image27.jpeg','ppt:p16-image28.jpeg'], note: 'ICPC、CCPC 等赛事的真实荣誉陈列。', source: '工作室介绍 PPT · 第 16 页' },
  { topic: '赛场现场', title: '走进真正的赛场。', scene: 'stadium', accent: 'cyan', text: '从安静的自习室，到和队友并肩解题的赛场。程序设计竞赛，让一次次思考变成共同的经历。', facts: [['3','ICPC 队员','人'],['1','共用电脑','台'],['5','比赛时长','小时']], evidence: ['ppt:p11-image18.jpeg','ppt:p12-image20.png','ppt:p12-image19.jpeg'], note: '图为介绍 PPT 中的 ICPC 赛场及赛事现场。', source: '工作室介绍 PPT · 第 10–12 页' },
  { topic: '竞赛成果', title: '把想法，交给赛场。', scene: 'certificates', accent: 'cyan', text: '工作室在 ICPC 与 CCPC 中取得优异成绩，获得国家级奖项。团队的默契，会成为解决问题的力量。', facts: [], evidence: ['ppt:p16-image29.png','ppt:p16-image30.png'], note: '原 PPT 展示的 ICPC 区域赛与全国邀请赛证书。', source: '工作室介绍 PPT · 第 16 页' },
  { topic: '竞赛成果', title: '天梯赛，一起向上。', scene: 'rankings', accent: 'cyan', text: '个人的能力，在团队中汇聚。', facts: [['亚军','辽宁省“华山论剑”组',''],['1','国家个人二等奖','项'],['2','国家个人三等奖','项']], evidence: ['ppt:p17-image31.png','ppt:p17-image32.png','ppt:p17-image33.png','ppt:p17-image34.png'], note: '成绩按原 PPT 记录呈现。', source: '工作室介绍 PPT · 第 17 页' },
  { topic: '竞赛成果', title: '东北赛，把默契写进成绩。', scene: 'podium', accent: 'cyan', text: '在第十六届东北地区大学生程序设计竞赛，把训练中的积累带到赛场。', facts: [['1','二等奖','项'],['2','三等奖','项']], evidence: ['ppt:p18-image35.png','ppt:p18-image36.png','ppt:p18-image37.png'], note: '原 PPT 的第十六届成果，与汇总页中的第十九届分别保留。', source: '工作室介绍 PPT · 第 18 页' },
  { topic: '竞赛成果', title: '从校内练习，走向省赛。', scene: 'record', accent: 'cyan', text: '第二届辽宁省大学生程序设计竞赛，留下属于工作室的获奖记录。', facts: [['3','一等奖','项'],['3','二等奖','项'],['6','三等奖','项']], evidence: ['ppt:p19-image38.png'], note: '右侧为原 PPT 的获奖名单。', source: '工作室介绍 PPT · 第 19 页' },
  { topic: '竞赛成果', title: '蓝桥杯，让积累被看见。', scene: 'record', accent: 'cyan', text: '上一届参赛成绩：10 项国家级奖项，不含优秀奖。', facts: [['1','国家一等奖','项'],['3','国家二等奖','项'],['6','国家三等奖','项']], evidence: ['ppt:p20-image39.png'], note: '这里保留 PPT 的历史统计范围，与新增成果表不合并计数。', source: '工作室介绍 PPT · 第 20 页' },
  { topic: '校赛与科研', title: '从第一场校赛，出发。', scene: 'trophies', accent: 'cyan', text: '校赛也是起点。把想法写进程序，把第一次比赛变成下一次进步。', facts: [], evidence: ['ppt:p8-image14.jpeg','ppt:p8-image15.jpeg'], note: '原 PPT 展示的校赛金奖实物与季军奖杯。', source: '工作室介绍 PPT · 第 8 页' },
  { topic: '校赛与科研', title: '代码之外，还有探索。', scene: 'research', accent: 'cyan', text: '把解决问题的能力，带进更深入的学习。工作室还记录了学生作为第一作者的论文成果。', facts: [['2','论文成果','篇']], evidence: ['ppt:p21-image40.png'], note: '学生担任第一作者，指导教师担任通讯作者。', source: '工作室介绍 PPT · 第 21 页' },
];
const resolveMaterial = id => id.startsWith('ppt:') ? pptMaterials.find(item => item.file === id.slice(4)) : newMaterials.find(item => item.id === id);
const materialUrl = material => material.image || `assets/awards/${material.file}`;

const node = (tag, className, text) => { const element = document.createElement(tag); if (className) element.className = className; if (text !== undefined) element.textContent = text; return element; };
export function setupAchievements() {
  const stage = document.querySelector('#award-stage');
  const presentationStage = document.querySelector('#presentation-stage');
  const dialog = document.querySelector('#presentation-dialog');
  let current = 0, entryAnimations = [], sphere;

  function renderSlide(container, slide) {
    const layout = node('div', `achievement-slide scene-${slide.scene} ${slide.summary ? 'is-summary' : ''}`);
    layout.dataset.sourceGroup = slide.scene === 'wall' ? 'semester' : 'ppt';
    layout.dataset.accent = slide.accent;
    const copy = node('div', 'achievement-copy');
    copy.append(node('h3', 'achievement-title', slide.title), node('p', 'achievement-description', slide.text));
    const facts = node('div', 'achievement-facts');
    for (const [number, label, unit] of slide.facts) {
      const fact = node('div', 'achievement-fact');
      const value = node('strong', '', number); value.append(node('small', '', unit));
      fact.append(value, node('span', '', label)); facts.append(fact);
    }
    if (slide.facts.length) copy.append(facts);
    const proofs = node('div', `achievement-proofs count-${slide.evidence.length} ${slide.scene === 'wall' ? 'certificate-wall' : ''}`);
    slide.evidence.forEach((id, index) => {
      const material = resolveMaterial(id);
      const button = node('button', `achievement-proof ${material.kind === 'list' ? 'is-list' : ''}`);
      button.setAttribute('aria-label', `放大 ${material.title}`);
      const frame = node('span', 'proof-frame');
      const image = node('img'); image.alt = material.title; preparePreview(image, materialUrl(material));
      frame.append(image);
      const caption = node('span', 'proof-caption'); caption.append(node('span', 'mono', String(index + 1).padStart(2, '0')), node('strong', '', slide.scene === 'wall' ? material.category : material.title));
      button.append(frame, caption);
      button.addEventListener('click', () => document.dispatchEvent(new CustomEvent('openmaterial', { detail: { items: slide.evidence.map(key => resolveMaterial(key)), index } })));
      proofs.append(button);
    });
    layout.append(copy, proofs); container.replaceChildren(layout);
  }

  function select(index, animate = false) {
    if (index < 0 || index >= achievementSlides.length) return;
    entryAnimations.forEach(animation => animation.cancel()); entryAnimations = [];
    current = index;
    const slide = achievementSlides[current];
    if (sphere) sphere.update(current, animate);
    if (dialog.open) renderSlide(presentationStage, slide);
    document.querySelector('#presentation-count').textContent = `${String(current + 1).padStart(2, '0')} / ${achievementSlides.length}`;
    document.getElementById('presentation-previous').disabled = current === 0;
    document.getElementById('presentation-next').disabled = current === achievementSlides.length - 1;
    document.querySelectorAll('#presentation-dots button').forEach((button, i) => button.setAttribute('aria-current', String(i === current)));
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const target = dialog.open ? presentationStage : stage;
      for (const [i, element] of [...target.querySelectorAll('.achievement-copy,.achievement-proofs,.sphere-story')].entries()) entryAnimations.push(element.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 240, delay: Math.min(i * 25, 75), easing: 'cubic-bezier(.23,1,.32,1)' }));
    }
  }
  const advance = (direction, animate = false) => select(current + direction, animate);
  for (const [id, direction] of [['presentation-previous', -1], ['presentation-next', 1]]) document.getElementById(id).addEventListener('click', event => advance(direction, event.detail > 0));
  achievementSlides.forEach((slide, index) => {
    const button = node('button'); button.setAttribute('aria-label', `${index + 1} ${slide.title}`);
    button.addEventListener('click', event => select(index, event.detail > 0));
    document.querySelector('#presentation-dots').append(button);
  });
  document.querySelector('#launch-presentation').addEventListener('click', () => { dialog.showModal(); renderSlide(presentationStage, achievementSlides[current]); });
  document.querySelector('#browser-fullscreen').addEventListener('click', async () => {
    try { if (document.fullscreenElement === dialog) await document.exitFullscreen(); else await dialog.requestFullscreen(); }
    catch { document.querySelector('#browser-fullscreen').textContent = '浏览器可用 F11 全屏'; }
  });
  dialog.addEventListener('close', () => { if (document.fullscreenElement === dialog) document.exitFullscreen().catch(() => {}); });
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input,textarea,select,[contenteditable=true]')) return;
    // 证书放大窗口和备用图库保留自己的键盘行为。
    if (document.querySelector('#material-dialog[open],#honors-dialog[open],#faq-dialog[open],#qr-dialog[open],#intro-dialog[open]')) return;
    const onArena = document.querySelector('#arena').classList.contains('active');
    if (!dialog.open && (!onArena || document.body.classList.contains('is-transitioning'))) return;
    if (event.code === 'Space' && event.target.closest('button,a,summary')) return;
    let direction = ['ArrowRight', 'PageDown', 'Space'].includes(event.code) ? 1 : ['ArrowLeft', 'PageUp'].includes(event.code) ? -1 : 0;
    if (dialog.open && ['ArrowDown', 'ArrowUp'].includes(event.code)) direction = event.code === 'ArrowDown' ? 1 : -1;
    if (event.code === 'Space' && event.shiftKey) direction = -1;
    if (!direction) return;
    event.preventDefault(); event.stopImmediatePropagation(); advance(direction, false);
  }, { capture: true });
  document.addEventListener('chapterchange', event => { document.querySelector('.control-hint').textContent = document.querySelector('#arena').classList.contains('active') ? '← → 讲解成果 / ↑ ↓ 切换章节' : '滚轮 / ↑ ↓ / 滑动探索'; });
  sphere = createHonorSphere(stage, achievementSlides, {select,step:advance,open:(index,imageIndex=0)=>document.dispatchEvent(new CustomEvent('openmaterial',{detail:{items:achievementSlides[index].evidence.map(resolveMaterial),index:imageIndex}}))});
  select(0);
}
