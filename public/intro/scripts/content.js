// 可替换内容集中在此。荣誉数据来自 PPT；不要把未注明年份的记录改为本年度成果。
export const site = {
  groupNumber: '938784200',
  qrImage: 'assets/recruitment-original.jpeg',
  // PPT 中原始图片为竖幅群二维码截图，CSS 只改变显示窗口，不重绘二维码。
  contactEmail: null, // REPLACE: 需要邮箱时填入真实地址，当前不显示。
  recruitmentNotice: '具体安排请关注招新群',
};

export const skills = [
  { name: '编程基础', icon: '{ }', description: '从 C++ 入门，读懂变量、循环与函数。让一个想法第一次变成可以运行的程序。', tags: ['C++', 'STL', '调试'], position: 'top-left' },
  { name: '算法思维', icon: 'O(n)', description: '把复杂的问题拆开，比较不同解法。学习算法与数据结构，也练习判断一个方案为什么有效。', tags: ['逻辑推理', '数据结构', '复杂度'], position: 'top-right' },
  { name: '同伴协作', icon: '⑂', description: '遇见同样喜欢编程的人。一起讨论卡住的题目，在组队比赛中学会表达思路、分工与相互支持。', tags: ['组队', '讨论', '复盘'], position: 'bottom-left' },
  { name: '竞赛经验', icon: 'AC', description: '从校赛到更大的赛场，体验限时解题与提交评测。参加模拟练习，积累比赛经验。', tags: ['校赛', 'ICPC / CCPC', '蓝桥杯'], position: 'bottom-right' },
  { name: '解决问题', icon: '↗', description: '试错、验证、再优化。把学习中的困难当作可拆解的任务，在一次次尝试中建立自己的方法。', tags: ['分析', '验证', '优化'], position: 'top-center' },
  { name: '未来发展', icon: '∞', description: '把编程能力带到考研、就业和项目实践。成员有继续深造、进入技术公司和参与科研的经历。', tags: ['项目实践', '深造', '职业成长'], position: 'bottom-center' },
];

export const competitions = [
  { short: 'ICPC', name: '国际大学生程序设计竞赛', category: 'TEAM / ALGORITHMS', code: 'teamwork.solve();', description: '三人一队，共用一台电脑，在五小时内协作解决算法问题。把思考、沟通与实现能力一起带到赛场。', honor: '工作室在 ICPC 与 CCPC 赛场取得优异成绩，获得国家级奖项。' },
  { short: 'CCPC', name: '中国大学生程序设计竞赛', category: 'TEAM / CHALLENGE', code: 'ideas.compile();', description: '和队友一起面对程序设计挑战，在限时解题中练习算法、策略与协作。是工作室主要参与的竞赛之一。', honor: '在团队赛场上积累经验，把一次次练习变成共同的成绩。' },
  { short: '蓝桥杯', name: '蓝桥杯全国软件和信息技术专业人才大赛', category: 'CODE / CREATE', code: 'potential.unlock();', description: '通过程序设计题目检验学习成果，从基础练习走向竞赛实践。工作室记录了国家级与省级获奖成果。', honor: '上一届参赛：国家级一等奖 1 项、二等奖 3 项、三等奖 6 项，共 10 项（不含优秀奖）。' },
  { short: '天梯赛', name: '团体程序设计天梯赛', category: 'TEAM / LEVEL UP', code: 'level.up();', description: '在团队中发挥个人的解题能力，与伙伴共同向更高目标进发。工作室参与“华山论剑”组。', honor: '“华山论剑”组辽宁省亚军；国家个人二等奖 1 项、三等奖 2 项。' },
  { short: '百度之星', name: '百度之星程序设计大赛', category: 'ALGORITHMS / EXPLORE', code: 'curiosity.run();', description: '以程序设计和算法解题为核心，是工作室主要参与赛事之一。', honor: '从练习出发，在更广阔的题目中检验自己的算法与编程能力。' },
];

export const honors = [
  ['ICPC 与 CCPC', '在 ICPC 与 CCPC 赛场取得优异成绩，获得国家级奖项。'],
  ['团体程序设计天梯赛', '“华山论剑”组辽宁省亚军；国家个人二等奖 1 项、三等奖 2 项。'],
  ['第十六届东北地区大学生程序设计竞赛', '二等奖 1 项，三等奖 2 项。'],
  ['第二届辽宁省大学生程序设计竞赛', '一等奖 3 项，二等奖 3 项，三等奖 6 项。'],
  ['蓝桥杯 · 上一届参赛成绩', '国家级一等奖 1 项、二等奖 3 项、三等奖 6 项，共 10 项（不含优秀奖）；占我校国家级奖项的 75% 以上，同时获得多项省级奖项。'],
  ['科研成果', '2 篇论文，学生担任第一作者，指导教师担任通讯作者。'],
];

// PPT 原始素材，不修改证书、榜单或人物。category 用于展厅筛选。
export const materials = [
  { file: 'p16-image27.jpeg', title: '工作室奖牌与证书陈列', category: 'ICPC / CCPC', page: 16, photo: true },
  { file: 'p16-image28.jpeg', title: '历届竞赛荣誉陈列', category: 'ICPC / CCPC', page: 16, photo: true },
  { file: 'p16-image29.png', title: '2024 ICPC 上海区域赛铜奖证书', category: 'ICPC / CCPC', page: 16 },
  { file: 'p16-image30.png', title: '2025 ICPC 陕西全国邀请赛银奖证书', category: 'ICPC / CCPC', page: 16 },
  { file: 'p17-image31.png', title: '天梯赛团队成绩榜单', category: '天梯赛', page: 17 },
  { file: 'p17-image32.png', title: '天梯赛个人成绩记录 1', category: '天梯赛', page: 17 },
  { file: 'p17-image33.png', title: '天梯赛个人成绩记录 2', category: '天梯赛', page: 17 },
  { file: 'p17-image34.png', title: '天梯赛个人成绩记录 3', category: '天梯赛', page: 17 },
  { file: 'p18-image35.png', title: '第十六届东北赛二等奖证书', category: '东北赛 / 省赛', page: 18 },
  { file: 'p18-image36.png', title: '第十六届东北赛三等奖证书 1', category: '东北赛 / 省赛', page: 18 },
  { file: 'p18-image37.png', title: '第十六届东北赛三等奖证书 2', category: '东北赛 / 省赛', page: 18 },
  { file: 'p19-image38.png', title: '辽宁省大学生程序设计竞赛获奖名单', category: '东北赛 / 省赛', page: 19 },
  { file: 'p20-image39.png', title: '蓝桥杯参赛获奖记录', category: '蓝桥杯', page: 20 },
  { file: 'p21-image40.png', title: '论文成果记录', category: '科研', page: 21 },
  { file: 'p8-image14.jpeg', title: '校赛金奖实物', category: '校赛', page: 8, photo: true },
  { file: 'p8-image15.jpeg', title: '校赛季军奖杯', category: '校赛', page: 8, photo: true },
  { file: 'p11-image18.jpeg', title: 'ICPC 赛场', category: '赛事现场', page: 11, photo: true },
  { file: 'p12-image19.jpeg', title: '中国大学生程序设计竞赛现场', category: '赛事现场', page: 12, photo: true },
  { file: 'p12-image20.png', title: '程序设计竞赛现场', category: '赛事现场', page: 12, photo: true },
];

// 依据招新目标编排的建议路线，不是 PPT 声称已开设的固定课程。
export const roadmap = [
  { name: 'Hello World', description: '配置编译环境，运行第一个程序。认识输入、输出与编译错误，先让代码和你打个招呼。', code: 'cout << "Hello, World!";' },
  { name: 'C++ 基础', description: '学习变量、条件、循环、数组和函数。通过小题目练习，把逻辑写成清楚的程序。', code: 'for (int i = 0; i < n; ++i) { learn(); }' },
  { name: 'STL', description: '熟悉 vector、set、map、queue 等常用容器，以及 sort 等工具。学会选择合适的数据组织方式。', code: 'vector<int> ideas;\nsort(ideas.begin(), ideas.end());' },
  { name: '基础算法', description: '从枚举、排序、二分和贪心开始。想清楚解法，再分析它需要多少时间和空间。', code: 'while (left < right) {\n  int mid = left + (right - left) / 2;\n}' },
  { name: '数据结构', description: '学习栈、队列、树与并查集。用更合适的结构，解决更复杂的问题。', code: 'int find(int x) {\n  return x == p[x] ? x : p[x] = find(p[x]);\n}' },
  { name: '动态规划 / 图论', description: '练习状态定义与转移，认识搜索、最短路等图算法。把大问题拆成可以反复利用的小答案。', code: 'dp[i] = max(dp[i], dp[i - 1] + value[i]);' },
  { name: '模拟赛', description: '在限时环境中练习读题、分工与提交。赛后复盘，弄懂没做出来的题比只看排名更有帮助。', code: 'practice();\nreview();\nrepeat();' },
  { name: '正式比赛', description: '先从校赛出发，再根据兴趣与准备情况参加其他竞赛。享受和队友一起把想法变成 Accepted 的时刻。', code: '// Ready for your next challenge\nreturn ACCEPTED;' },
];

export const faq = [
  ['没有基础可以吗？', '可以。许多成员从零基础开始。学得慢是学习算法过程中的正常现象。'],
  ['现在应该学什么？', '先正常上课，有余力时到刷题网站练习。可以按本站建议路线从 C++ 基础逐步学习，遇到问题在群里提问。'],
  ['什么时候选拔？', '每年 11 月选拔预备队员，4 月选拔正式队员，并通过两场 ACM 校赛开展纳新。具体报名时间和要求请关注招新交流群。'],
  ['对项目开发更感兴趣呢？', '前端从 HTML、CSS、JavaScript 入手；后端了解数据库及 Java、Go、C++ 等语言。掌握基础后，可以学习微信小程序开发。'],
  ['工作室提供哪些支持？', '工作室提供学习场地、电脑、服务器及网络资源，正式成员可以使用场地及相关设施。'],
  ['学长学姐后来去了哪里？', '成员的深造去向包括中国科学技术大学、华东师范大学、中国科学院、北京邮电大学、山东大学、哈尔滨工业大学、杭州电子科技大学、大连理工大学、东北大学等深造去向；就业经历包括腾讯、字节跳动、米哈游、哔哩哔哩、小米、拼多多等。'],
  ['为什么不分部门？', '这是历届传统，旨在保持工作室整体性，也为同学们提供灵活的选择。'],
];
