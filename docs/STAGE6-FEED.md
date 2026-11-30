# 第六阶段：异步数据源接入

看板启动时通过 `dashboardGateway` 读取并校验内置演示数据，由 Zustand 发布同一份快照。指标、图表、区域表、告警、规则预览与导出共用该快照，不再直接引用静态对象。

首次读取失败不渲染替代数据；后续刷新失败保留最近成功的快照并提示它是上次的数据，可手动重试。并发刷新只接受最新请求的结果；新刷新会向旧适配器发送取消信号；即使适配器忽略该信号，看板也不再等待旧结果。默认读取超时为 8 秒，超时会提示重试。正常显示布局和演示标识保留。

验收：严格类型检查和构建通过，20 项单测通过（涵盖首次失败、重试、刷新失败、旧响应保护、超时和取消），Chromium 及 Linux Electron 回归各 1/1。截图 `artifacts/stage6-timeout.png`，差异 `artifacts/stage6-timeout-comparison/`；差异报告不代表像素级验收。Electron 在隔离容器以测试专用 no-sandbox 参数运行。

## Electron 只读桥接

桌面版通过 `buildingDesktop.readDashboard()` 读取主进程的内置演示数据，再由渲染层网关校验并发布。主进程只接受当前窗口的主框架与精确应用 URL，`dashboard:read` 不接受参数。不暴露通用 IPC、文件读取或网络请求权限。浏览器预览独立加载同一份内置样例；桌面桥缺失或调用失败不回退。渲染层取消能停止等待，不会跨 IPC 撤销已执行的主进程操作。

新增桥接测试在旧构建上因缺少 `readDashboard` 失败；修改后 Electron 实测回读演示数据，原有规则、窗口尺寸及下载回归通过。构建、20 项单测、Chromium 和 Linux Electron 回归通过。实际截图 `artifacts/stage6-ipc.png`，差异 `artifacts/stage6-ipc-comparison/`。

没有外部请求、生产数据或设备控制。正式业务契约及接口映射待厂商文档与脱敏样本确认；详见 `INTEGRATION.md`。
