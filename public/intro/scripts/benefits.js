import { chapterPreview } from './image-loading.js';
export const benefitMaterials=[
 {id:'rewards-policy',title:'竞赛奖励标准表',image:'assets/benefits/p4-image7.png',sourceLabel:'工作室介绍 PPT · 第 4 页'},
 {id:'credits-policy',title:'创新学分评定办法',image:'assets/benefits/p6-image11.png',sourceLabel:'工作室介绍 PPT · 第 6 页'},
];
export function setupBenefits(){for(const button of document.querySelectorAll('[data-benefit-image]')){const material=benefitMaterials.find(item=>item.id===button.dataset.benefitImage);chapterPreview(button.querySelector('img'),material.image,button.closest('.chapter'));button.addEventListener('click',()=>{const items=benefitMaterials.filter(item=>item.sourceLabel===material.sourceLabel);document.dispatchEvent(new CustomEvent('openmaterial',{detail:{items,index:items.indexOf(material)}}));});}}
