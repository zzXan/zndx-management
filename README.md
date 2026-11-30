# 中南大楼智能综合系统

首页以实时监控分析为主：配置一路 RTSP 视频源后，启动即在「实时画面」显示 PeopleCounter 分析画面。保留录像分析、聚合报表和未接入时的演示看板。已用本机 RTSP 测试流验证首帧、断流清屏与自动恢复；现场摄像头、像素级验收和 Windows 安装包仍未完成。

## 环境
建议 Node.js 22 LTS 或以上、npm，Windows 10/11 x64。Linux Electron 还需要 GTK、NSS 和有效 X11 显示（无桌面可用 Xvfb）。

```sh
npm ci
npm run build
npm start
```

渲染器开发预览：`npm run dev`。Electron 始终加载 `dist`，修改后须重新 build；不加载远程开发页。
默认内容尺寸 1648×928，无 OS 框架，标题可拖动，Alt+F4 关闭。较小屏幕按固定画布等比缩放，不重新编排组件。
生产部署优先配置 [PeopleCounter 实时监控](docs/PEOPLECOUNTER-LIVE.md)。未配置视频源时明确显示「未接入视频源」，不会播放录像冒充实时画面。另支持 [PeopleCounter 离线 CSV](docs/PEOPLECOUNTER-OFFLINE.md) 和 [本地录像分析](docs/PEOPLECOUNTER-REPLAY.md)。

## 验证
```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:browser
npm run test:electron
```

Electron 测试会真实启动桌面窗口，验证内容尺寸、渲染器无 require、preload 只读 IPC，并保存 `artifacts/stage-1-electron.png`。Linux 无显示时用 `xvfb-run -a npm run test:electron`（须自行安装 Xvfb）。不要在交付配置中禁用 sandbox。
浏览器测试独立生成 `artifacts/stage-1-browser.png`，不等同 Electron 验收。

## 图像比较
```sh
node scripts/compare.mjs "/workspace/中南大楼参考前端.PNG" artifacts/stage-1-electron.png artifacts/comparison
```
可传入任意本地参考路径。原参考 1672×941，不修改原图；比较工具将参考缩放到实际截图尺寸，并输出 `reference-normalized.png`、`diff.png`、`report.json`（像素差异及 12 个最差区域）。当前 threshold=0.1，仅像素阈值而非产品验收标准；当前报告 accepted=false，不能将背景接近解读为整页完成。

## 文件分层
- `electron/`：主进程、沙箱 preload、窗口安全策略。
- `src/`：React 和 CSS；全局基础 token 位于 `styles/tokens.css`。
- `tests/`：安全策略单测、浏览器和 Electron Playwright 测试。
- `scripts/compare.mjs`：独立图像比较。
- `docs/PLAN.md`：七阶段边界和出口。
- `.ai-memory/handoff.md`：实际进度与未完成项。

## Windows x64 免安装版

在 GitHub Actions 的 **Windows x64 ZIP** 工作流中下载 `ZhongnanBuilding-win-x64.zip`。完整解压后，双击 `ZhongnanBuilding.exe`。不要单独移动 EXE：同目录的 Electron 运行库和 `resources` 是必需文件。实时分析仍需单独配置 [PeopleCounter 与摄像头](docs/PEOPLECOUNTER-LIVE.md)。

也可在 Windows x64 上使用 Node.js 22 和 PowerShell 7 自行构建：

```powershell
npm ci
npm run build
pwsh -File scripts/package-windows-zip.ps1 -SmokeTest
```

产物位于 `release/zip/ZhongnanBuilding-win-x64/`。工作流在推送 `main` 时自动运行，也可手动触发；打包后会解压并启动 EXE 检查首页窗口，不生成安装包。

## 本次验证边界
当前构建与 29 项单测通过，Linux Electron 实测通过 6 项（1 项 RTSP 实时监控，5 项既有功能回归）。桌面测试确认 1648×928 内容尺寸、渲染器无 `require`、受限 IPC 和暂存目录可启动。浏览器可用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指定已有 Chromium。实时测试截图与差异图见 [实时监控文档](docs/PEOPLECOUNTER-LIVE.md)，不等于现场设备或像素级验收。

容器不支持用户命名空间且无 root 权限，正式沙箱不能运行；仅测试通过 ELECTRON_TEST_NO_SANDBOX=1 显式启用 --no-sandbox，产品主进程和默认启动未降低安全配置。此测试不证明操作系统沙箱有效。Windows 正常沙箱、安装和启动仍须后续实机验证。

本机测试显示环境位于 coder scratch 的 zhongnan-display 目录，非系统安装；Xvfb-local 仅修改其本地副本中 xkbcomp 的路径，APT 包解压至独立 root 目录，无 sudo 或系统目录改动。scratch 会清理，长期复现应在标准桌面环境安装 Xvfb/GTK。
