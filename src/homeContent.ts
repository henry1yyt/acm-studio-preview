export type HomeCopy = {
  title: string;
  body: string;
  published_at: number | null;
};

type SharedSection = "about" | "contact";
type GuestSection = "guest_sea" | "guest_hint" | "guest_training";
type MemberSection = "member_sea" | "member_hint" | "member_training";
export type HomeSection = SharedSection | GuestSection | MemberSection;
export type GuestHome = Record<SharedSection | GuestSection, HomeCopy | null>;
export type MemberHome = Record<MemberSection, HomeCopy | null>;

export const recruitmentPage = "intro/index.html";
export const recruitmentGroup = "938784200";
export const studioProfile = {
  about: {
    title: "大连大学 ACM 程序设计工作室",
    body: "工作室成立于 2008 年，是大连大学同学学习程序设计、算法与数据结构、参与竞赛的交流空间。\n\n零基础可以从 C++、调试和基础题开始。有一定基础后，可以参加专题训练、组队模拟赛和赛后复盘，逐步为校赛、ICPC、CCPC、蓝桥杯和团体程序设计天梯赛做准备。\n\n训练站可以查看每日一题、安排个人训练并整理题解。招新流程、学习路线和历届竞赛成果可在纳新展厅查看。",
  },
  contact: {
    title: "联系工作室",
    body: "招新报名、备赛交流和工作室活动咨询，请通过招新 QQ 群联系。进群后可查看当期招新通知、报名方式和选拔安排。",
  },
};

export const homeGroups = [
  { id: "shared", label: "共享栏目", description: "登录前后共用，未登录访客也能看到。" },
  { id: "guest", label: "未登录首页", description: "仅在未登录状态的网页首页展示。" },
  { id: "member", label: "登录后首页", description: "仅在登录后的网页海景或训练概览展示。" },
] as const;

const sea = { kind: "sea", titleLabel: "海景标题", bodyLabel: "海景说明", titleLimit: 17, limit: 96 } as const;
const hint = { kind: "hint", titleLabel: "底部短语", bodyLabel: "下滑提示", titleLimit: 28, limit: 24 } as const;
const training = { kind: "training", titleLabel: "训练区标题", bodyLabel: "训练区说明", titleLimit: 32, limit: 240 } as const;
const section = { kind: "section", titleLabel: "栏目标题", bodyLabel: "栏目内容", titleLimit: 120 } as const;

export const homeSections = {
  about: { ...section, group: "shared", label: "工作室介绍", limit: 4000 },
  contact: { ...section, group: "shared", label: "联系方式", limit: 1000 },
  guest_sea: { ...sea, group: "guest", label: "海景标题与说明" },
  guest_hint: { ...hint, group: "guest", label: "海景底部与下滑提示" },
  guest_training: { ...training, group: "guest", label: "登录提示" },
  member_sea: { ...sea, group: "member", label: "海景标题与说明" },
  member_hint: { ...hint, group: "member", label: "海景底部与下滑提示" },
  member_training: { ...training, group: "member", label: "训练概览开场" },
} as const;
