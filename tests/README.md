# 开发身份验收（2026-11-01）

先使用根目录scripts/run_development.py启动独立本地预览，再运行 `.\.venv\Scripts\python.exe scripts/verify_development_access.py`，从隐藏提示输入本地切换密码（不写入脚本/参数/截图）。验证真实权限入口/角色写入与会话撤销/跨身份数据保留/错误清空/本地Cookie隔离与生产产物排除。仅操作本地开发库，不要将18002/18180转发到生产。全量497通过/4跳过与截图说明见doc/TESTING.md。

# 工作台分类回归（2026-11-01）

本地隔离API18002、Vite18180就绪后，根目录运行 `.\.venv\Scripts\python.exe scripts/verify_workspace_navigation.py`。脚本创建合成账号，验证真实分类导航/深链接/草稿保留/资料与绑定双端互读/折叠入口/5种宽度/匿名拒绝；不执行OJ同步，不要将两个端口转发到生产。截图仅存忽略的test-results/workspace-navigation。原统计回归脚本已适配明细展开并实际运行通过，其余旧脚本的profile入口已按功能改用panel查询参数。

# 网页验证

类型检查与构建：`npm run build`。

根目录运行 `scripts/verify_shared_clients.py` 使用真实 Edge / Playwright 与原生桌面HTTP客户端验证注册、登录、两端写入/读取、AC统计、Qt窗口显示、移动端溢出及JS运行错误。先启动本地5173网页和18000 API。截图写入忽略的 `test-results/`，不提交用户数据。

API权限、分页和验证由 `server/tests` 验证，避免在前端重复镜像业务规则。
