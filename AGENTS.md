# AGENTS.md — 边玩边学小天地

本文件供后续任意 AI Agent（如 Happy / Claude Code / Codex / Antigravity）接手开发、测试与发布时直接参考。

## 1. 项目概览与架构
- **目录**：`~/dev/math-carnival`（`/Users/lz/dev/math-carnival`）
- **技术栈**：纯原生 ES Modules HTML/CSS/JS（**零外部运行依赖、无需打包编译**），Node.js >= 20 内置 `node --test` 单测。
- **目录结构**：
  - `index.html`、`src/site/`、`styles/site.css`：全站首页、栏目目录与共享导航。
  - `math.html`、`styles/main.css`、`src/main.js`：数学游园会、集章护照与弹窗路由。
  - `english.html`、`styles/english.css`、`src/english.js`：英语嘉年华抽卡与口头认读挑战。
  - `src/core/`：通用模块（`dom.js`、`sound.js`、`storage.js`、`confetti.js`）。
  - `src/logic/*.js`：**纯游戏逻辑引擎（无 DOM 依赖）**，修改规则优先改这里并补充单测。
  - `src/games/*.js`：各游戏交互 UI 与动画渲染，挂载函数必须返回 `destroy()` 清理所有定时器/事件监听。
  - `tests/logic.test.mjs`：全量纯逻辑单测与回归测试。
  - `server.mjs`：本地/局域网静态预览服务（严格路径白名单）。

## 2. 开发与编码约定
- **相对路径**：所有资源引用必须使用相对路径（`./styles/...`、`./src/...`），以同时兼容子路径（GitHub Pages）与根路径（自定义域名）。
- **DOM 安全与拖拽**：统一用 `src/core/dom.js` 的 `h()` 构建节点（文本默认 `createTextNode` 防 XSS，`draggable` 按枚举值设置，`--*` 变量走 `setProperty`）。
- **生命周期防竞态**：所有 `setTimeout` / `setInterval` / `requestAnimationFrame` / `document` 监听器必须在 `reset()` 和 `destroy()` 中彻底清理。
- **移动端适配**：保证 `390px` 手机宽度无横向溢出、无元素遮挡。

## 3. 常用验证命令
```bash
# 运行全部自动化单元测试
npm test

# 语法检查
node --check server.mjs src/main.js src/core/*.js src/logic/*.js src/games/*.js

# 本地/局域网预览（默认 127.0.0.1:4173；加 --host 0.0.0.0 可供同局域网设备访问）
node server.mjs --host 0.0.0.0 --port 4173
```

## 4. 自动发布与上线流程（Git Push 即发布）
本仓库已绑定两套自动部署，**只需推送到 `origin/main` 即可双端自动更新，无需手动操作控制台**：
- **旧域名与进度迁移来源（腾讯云 EdgeOne Makers，已开启强制 HTTPS）**：`https://math-carnival.lzhang.xyz`
  - 对应 EdgeOne Makers 项目：`math-carnival-global`（全球可用区不含中国大陆，直连 GitHub `lz89/math-carnival` 的 `main` 分支）
  - DNS 托管在 Cloudflare（`lzhang.xyz` → `CNAME math-carnival` 灰云直连 `math-carnival.lzhang.xyz.pages.dnsoe6.com`）
- **目标主域名**：`playlearn.lzhang.xyz`，在同一项目绑定生产环境后按控制台提示在 Cloudflare 配置验证记录和仅 DNS 的 CNAME，并核实 HTTPS。旧域名及备用站保留原页面，供家长读取同源进度。
- **备用地址（GitHub Pages）**：`https://lz89.github.io/math-carnival/`

每次发布网站内容改动时，同步递增 `package.json` 和 `index.html` 页脚的版本号（新功能升次版本，修复升补丁版本），随改动一起提交。线上静态资源有长期缓存：更新 CSS 或 JS 时，将对应引用的 `?v=` 改为新版本号；修改 JS 模块时，沿导入链逐层更新引用，直到对应 HTML 页面的入口。刷新后可在大厅或游戏页底端核对版本。

标准更新发布命令：
```bash
cd ~/dev/math-carnival
npm test
git status
git add <改动文件>
git commit -m "feat/fix: 清晰说明本次更新"
git push origin main
```
推送后约 **30~60 秒**，`https://math-carnival.lzhang.xyz` 与 `https://lz89.github.io/math-carnival/` 均会自动完成重新部署（注意浏览器若看到旧版，强刷新清缓存即可）。
