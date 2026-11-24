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
