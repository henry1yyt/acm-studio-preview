import { setupBinaryField } from './binary-field.js';
import { setupScrollParallax } from './scroll-parallax.js';
import { setupBenefits } from './benefits.js';
import { setupAlumni } from './alumni.js';
import { setupCinematic } from './cinematic.js';
import { setupFreedom } from './freedom.js';
import { setupMaterialImage } from './material-viewer.js';
import { setupCertificateOrbit } from './certificate-orbit.js';
import { site, skills, honors, roadmap, faq, materials as pptMaterials } from './content.js';
import { setupNavigation } from './navigation.js';
import { setupEffects, typeCode } from './effects.js';
import { newMaterials } from './award-data.js';
import { setupAchievements } from './achievements.js';
import { preparePreview, chapterPreview, setupImagePreloading } from './image-loading.js';
const materials = [...pptMaterials, ...newMaterials];

const $ = selector => document.querySelector(selector);
const create = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};
let toastTimer;
function toast(message) { $('#toast').textContent = message; $('#toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3200); }

function setupSkills() {
  const buttons = skills.map((skill, index) => {
    const button = create('button', `skill-node ${skill.position}`);
    button.append(create('span', '', skill.icon), create('strong', '', skill.name));
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => select(index));
    // 键盘焦点与鼠标悬停均能探索；触屏使用明确的点击动作。
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') select(index); });
    button.addEventListener('focus', () => select(index));
    $('#skill-nodes').append(button);
    return button;
  });
  function select(index) {
    const skill = skills[index];
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    $('#skill-symbol').textContent = String(index + 1).padStart(2, '0');
    $('#skill-name').textContent = skill.name;
    $('#skill-description').textContent = skill.description;
    $('#skill-tags').replaceChildren(...skill.tags.map(tag => create('span', '', tag)));
  }
  select(0);
}

function setupHonorRecords() {
  for (const [name, description] of honors) { const article = create('article'); article.append(create('h3', '', name), create('p', '', description)); $('#honor-list').append(article); }
}

function setupMaterials() {
  const url = material => material.image || `assets/awards/${material.file}`;
  const showImage = setupMaterialImage();
  let viewerItems = materials, viewerIndex = 0;
  function paintViewer() {
    const material = viewerItems[viewerIndex];
    $('#material-title').textContent = material.title;
    $('#viewer-count').textContent = `${viewerIndex + 1} / ${viewerItems.length}`;
    showImage(url(material), material.title);
  }
  function openViewer(items, index) { viewerItems = items; viewerIndex = index; paintViewer(); $('#material-dialog').showModal(); }
  document.addEventListener('openmaterial', event => openViewer(event.detail.items, event.detail.index));
  const stepViewer = direction => { viewerIndex = (viewerIndex + direction + viewerItems.length) % viewerItems.length; paintViewer(); };
  $('#viewer-previous').addEventListener('click', () => stepViewer(-1));
  $('#viewer-next').addEventListener('click', () => stepViewer(1));
  $('#material-dialog').addEventListener('keydown', event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); stepViewer(event.key === 'ArrowLeft' ? -1 : 1); } });
  const categories = ['全部', ...new Set(materials.map(item => item.category))];
  const filters = categories.map(category => {
    const button = create('button', '', category);
    button.addEventListener('click', () => drawGallery(category));
    $('#archive-filters').append(button); return button;
  });
  function drawGallery(category) {
    filters.forEach((button, index) => button.setAttribute('aria-pressed', String(categories[index] === category)));
    const items = category === '全部' ? materials : materials.filter(item => item.category === category);
    $('#honor-gallery').replaceChildren(...items.map((material, index) => {
      const button = create('button', 'material-card');
      const image = create('img'); image.alt = material.title; preparePreview(image, url(material), { lazy: true });
      if (material.photo) image.className = 'is-photo';
      button.append(image, create('strong', '', material.title));
      button.addEventListener('click', () => openViewer(items, index));
      return button;
    }));
  }
  drawGallery('全部');
  const photo = create('div', 'studio-photo');
  const image = create('img'); image.alt = 'ICPC 赛场照片'; chapterPreview(image, url(materials.find(item => item.file === 'p11-image18.jpeg')), $('#about'));
  photo.append(image, create('span', '', '把代码带到真实赛场'));
  $('.algorithm-panel').insertBefore(photo, $('.graph'));
}

function setupRoadmap() {
  let selected = 0;
  const phone = matchMedia('(max-width: 600px)');
  const steps = roadmap.map((step, index) => {
    const button = create('button', 'roadmap-step');
    button.append(create('span', 'mono', String(index + 1).padStart(2, '0')), create('strong', '', step.name), create('small', '', index === 7 ? 'ready to challenge' : 'learn & practice'));
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => select(index));
    $('#roadmap-steps').append(button);
    return button;
  });
  function select(index) {
    selected = index;
    steps.forEach((step, i) => { step.setAttribute('aria-pressed', String(i === index)); step.classList.toggle('visited', i <= index); });
    $('#roadmap-index').textContent = String(index + 1).padStart(2, '0');
    $('#roadmap-name').textContent = roadmap[index].name;
    $('#roadmap-description').textContent = roadmap[index].description;
    $('#roadmap-code').textContent = roadmap[index].code;
    $('#next-step').firstChild.textContent = index === 7 ? '回到第一行代码 ' : '探索下一阶段 ';
    alignSelected();
  }
  function alignSelected() {
    if (!phone.matches) return;
    const path = $('#roadmap-steps'), step = steps[selected];
    const left = step.getBoundingClientRect().left - path.getBoundingClientRect().left - (path.clientWidth - step.clientWidth) / 2;
    path.scrollBy({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  $('#roadmap-description').parentElement.setAttribute('aria-live', 'polite');
  $('#next-step').addEventListener('click', () => select((selected + 1) % roadmap.length));
  phone.addEventListener('change', alignSelected);
  document.addEventListener('chaptersettled', () => { if ($('#roadmap').classList.contains('active')) alignSelected(); });
  select(0);
}

function setupMobileChapterMenu() {
  const dialog = $('#chapter-menu');
  const items = [...document.querySelectorAll('.chapter-nav a')].map((link, index) => {
    const item = create('a');
    item.href = link.getAttribute('href');
    const label = link.getAttribute('aria-label');
    item.setAttribute('aria-label', label);
    item.append(create('span', '', String(index + 1).padStart(2, '0')), create('strong', '', label.replace(/^\d+\s*/, '')));
    item.addEventListener('click', () => dialog.close());
    $('#mobile-chapter-list').append(item);
    return item;
  });
  const update = index => {
    $('#mobile-chapter-current').textContent = `${String(index + 1).padStart(2, '0')} / ${items.length}`;
    items.forEach((item, i) => i === index ? item.setAttribute('aria-current', 'step') : item.removeAttribute('aria-current'));
  };
  document.addEventListener('chapterchange', event => update(event.detail.index));
  matchMedia('(max-width:600px), (max-width:900px) and (max-height:500px)').addEventListener('change', event => { if (!event.matches && dialog.open) dialog.close(); });
  update(0);
}

function setupDialogs() {
  for (const [question, answer] of faq) { const details = create('details'); details.append(create('summary', '', question), create('p', '', answer)); $('#faq-list').append(details); }
  for (const trigger of document.querySelectorAll('[data-dialog]')) trigger.addEventListener('click', () => document.getElementById(trigger.dataset.dialog).showModal());
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target !== dialog) return; const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); });
  }
}

function setupContact() {
  $('#group-number').textContent = site.groupNumber || '群号待补充';
  $('#dialog-group').textContent = site.groupNumber || '待补充';
  if (site.qrImage) { chapterPreview($('#join-qr'), site.qrImage, $('#join')); for (const button of document.querySelectorAll('[data-dialog="qr-dialog"]')) button.addEventListener('click',()=>{ $('#full-qr').src=site.qrImage; }); }
  else { $('.qr-trigger').disabled = true; $('.qr-trigger').textContent = '招新二维码待补充'; }
  $('#copy-group').disabled = !site.groupNumber;
  $('#copy-group').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(site.groupNumber);
      toast('群号已复制，在 QQ 中搜索即可咨询。');
    } catch {
      // file:// 或非安全部署环境没有 Clipboard API 时仍提供可操作的复制入口。
      const input = create('textarea', 'sr-only', site.groupNumber);
      document.body.append(input); input.select();
      const copied = document.execCommand('copy'); input.remove();
      if (copied) toast('群号已复制。');
      else { window.prompt('请复制以下 QQ 群号', site.groupNumber); }
    }
  });
}

setupBenefits(); setupAlumni(); setupSkills(); setupMaterials(); setupHonorRecords(); setupAchievements(); setupRoadmap(); setupMobileChapterMenu(); setupDialogs(); setupContact();
setupEffects(); setupBinaryField(); setupScrollParallax(); setupFreedom(); setupNavigation(); setupCertificateOrbit(); setupCinematic();
setupImagePreloading();
// 不等待字体、图片或外部网络；最迟 400ms 展示可操作页面。
setTimeout(() => { $('.loader').classList.add('done'); typeCode(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400);
