export const workspaceGroups = [
  {
    label: "我的记录",
    items: [
      {
        id: "overview",
        label: "训练概览",
        description: "查看训练情况、个人题库与提交记录。",
        icon: "M3 10a7 7 0 1 0 7-7v7zM13 2v5h5",
      },
    ],
  },
  {
    label: "训练与比赛",
    items: [
      {
        id: "daily",
        label: "每日一题",
        description: "每天一道题，按北京时间公布题目与题解，回看历史练习。",
        icon: "M3 4h14v13H3zM6 2v4M14 2v4M3 8h14M7 11h6M7 14h4",
      },
      {
        id: "training",
        label: "训练中心",
        description: "安排训练与补题、整理专题题单，记录比赛复盘。",
        icon: "M3 5l1.5 1.5L7 3.5M9 5h8M3 12l1.5 1.5L7 10.5M9 12h8M9 17h8",
      },
      {
        id: "calendar",
        label: "比赛日历",
        description:
          "查看 Codeforces、AtCoder、牛客与洛谷公开赛程，统一北京时间。",
        icon: "M3 4h14v13H3zM6 2v4M14 2v4M3 8h14M6 11h2M11 11h3M6 14h2",
      },
    ],
  },
  {
    label: "工作室",
    items: [
      {
        id: "teams",
        label: "我的团队",
        description: "与伙伴共享任务、专题和比赛经验。",
        icon: "M10 6a3 3 0 1 1-6 0a3 3 0 0 1 6 0M2 17v-2a5 5 0 0 1 10 0v2M13 3a3 3 0 0 1 0 6M15 11a5 5 0 0 1 3 4v2",
      },
      {
        id: "leaderboard",
        label: "成员排行",
        description: "查看自愿公开的训练记录，按累计或阶段比较。",
        icon: "M3 17V9h4v8M8 17V3h4v14M13 17v-6h4v6",
      },
      {
        id: "studio",
        label: "公告与活动",
        description: "了解工作室近况、公告与活动安排。",
        icon: "M3 7h5l8-4v14l-8-4H3zM5 13l2 5h3l-2-5",
      },
    ],
  },
  {
    label: "设置与管理",
    items: [
      {
        id: "profile",
        label: "账号设置",
        description: "管理个人资料、平台账号、数据同步和登录安全。",
        icon: "M13 6a3 3 0 1 1-6 0a3 3 0 0 1 6 0M3 18v-2a7 7 0 0 1 14 0v2",
      },
      {
        id: "admin",
        label: "成员管理",
        description: "管理成员权限与会话，查看操作审计。",
        icon: "M3 3h14v14H3zM6 7h8M6 10h8M6 13h5",
        admin: true,
      },
      {
        id: "home",
        label: "首页内容管理",
        description: "编写、预览和发布工作室首页内容。",
        icon: "M2 9l8-7 8 7M4 8v10h12V8M8 18v-6h4v6",
        admin: true,
      },
    ],
  },
];

export const workspaceSections = workspaceGroups.flatMap(
  (group) => group.items,
);
export const profilePanels = [
  { id: "personal", label: "资料与隐私" },
  { id: "accounts", label: "平台绑定" },
  { id: "sync", label: "数据同步" },
  { id: "verification", label: "账号验证" },
  { id: "security", label: "登录与安全" },
];
export const overviewPanels = [
  { id: "summary", label: "训练摘要" },
  { id: "problems", label: "个人题库" },
  { id: "submissions", label: "提交记录" },
];
