# 第六阶段：本机 HTTP 联调

Electron 测试以临时端口启动仅绑定 `127.0.0.1` 的 HTTP 服务，使用内置演示样例派生的测试数据。实际验证了 `GET /dashboard` → Electron 主进程 → 只读 IPC → 看板网关 → 界面。

- 服务返回 503 时看板显示读取失败；结构不合格的 JSON 显示格式错误。两种情况均不回退内置数据。
- 点击重试后，看板展示测试服务返回的 2,601，并保留演示标识。默认启动仍读取内置演示值。
- 仅在未打包且 `ELECTRON_TEST=1`、设置 `ZHONGNAN_TEST_PORT` 时启用；主进程只接受 1–65535 的数字端口，固定回环地址和路径、拒绝重定向、限制响应为 256 KiB 与 5 秒，仅接受 JSON 并拒绝声称非演示来源的数据。渲染层不能指定端点。

验证：构建通过、20 项单测通过、Linux Electron 2/2、Chromium 1/1。默认模式截图 `artifacts/stage6-http-baseline.png`，差异图与报告位于 `artifacts/stage6-http-comparison/`。Linux Electron 使用测试专用无沙箱开关；Windows 未验收。

## 手动刷新

首份快照加载成功后，可用顶栏刷新图标重新取数。刷新中保留当前快照并阻止重复触发；失败时提示正在显示上次数据，仍可再次刷新。首次读取失败保留独立的「重试」按钮。

Electron 回归用本机服务实测：成功显示 2,601 后让服务返回 503，确认旧值保留并有提示；服务恢复后再刷新，界面更新至 2,703、清除失败提示，焦点仍在刷新按钮。构建、20 项单测、Linux Electron 2/2、Chromium 1/1 通过。截图 `artifacts/stage6-refresh.png`，差异 `artifacts/stage6-refresh-comparison/`，未通过像素级验收。

这是本机测试服务联调。真实厂商接口、认证、数据口径和设备接入均未验证；需要接口文档及脱敏样本后再做映射。
