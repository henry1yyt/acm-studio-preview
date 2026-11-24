// 仅使用介绍 PPT 第 22–23 页。网页文案匿名；不推断人数、专业或当前任职。
export const alumni = {
  schools: ['中国科学技术大学','华东师范大学','中国科学院','北京邮电大学','山东大学','哈尔滨工业大学','杭州电子科技大学','大连理工大学','东北大学'],
  careers: [
    {cohort:'计科 · 21 级', employers:['小米','拼多多'], detail:'曾任工作室负责人 · 先后任职', sequential:true},
    {cohort:'软件 · 21 级', employers:['CloudPilot AI'], detail:''},
    {cohort:'软件 · 21 级', employers:['不鸣科技'], detail:''},
    {cohort:'计科 · 17 级', employers:['得物','有赞','字节跳动'], detail:'曾任工作室负责人 · 有赞为杭州有赞科技公司'},
    {cohort:'软件 · 17 级', employers:['哔哩哔哩'], detail:'上海幻电信息科技有限公司'},
    {cohort:'计科 · 17 级', employers:['滴滴'], detail:''},
    {cohort:'计科 · 14 级', employers:['米哈游'], detail:''},
    {cohort:'计科 · 12 级', employers:['腾讯'], detail:'腾讯会议项目组'},
  ],
};
export function setupAlumni(){
  const schools=document.querySelector('#alumni-schools');
  for(const name of alumni.schools){const item=document.createElement('div');item.className='alumni-school';const text=document.createElement('strong');if(name.endsWith('大学')&&name.length>=7){const first=document.createElement('span'),last=document.createElement('span');first.textContent=name.slice(0,-2);last.textContent='大学';text.append(first,last);}else text.textContent=name;item.append(text);schools.append(item);}
  const careers=document.querySelector('#alumni-careers');
  for(const member of alumni.careers){
    const item=document.createElement('article');item.className='alumni-career';
    const cohort=document.createElement('span');cohort.className='alumni-cohort';cohort.textContent=member.cohort;
    const title=document.createElement('h4');
    member.employers.forEach((employer,i)=>{if(i){const separator=document.createElement('span');separator.className='career-separator';separator.textContent=member.sequential?' → ':' / ';title.append(separator);}const label=document.createElement('span');label.textContent=employer;title.append(label);});
    item.append(cohort,title);if(member.detail){const detail=document.createElement('p');detail.textContent=member.detail;item.append(detail);}careers.append(item);
  }
}
