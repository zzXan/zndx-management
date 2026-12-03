# PeopleCounter 本地录像分析

录像分析是 [首页实时监控](PEOPLECOUNTER-LIVE.md) 的辅助功能。使用已有 PeopleCounter 源码、模型和 Python 环境，不修改 PeopleCounter 项目。中南大楼通过独立 Python 子进程执行录像分析；原始录像只读，统计写入每次启动独立的临时库，不读取正式数据库或方向配置。退出时清理任务临时目录；异常断电或强制结束整个应用可能留下临时目录。预览仅在本机通过 IPC 传递；报表只含聚合，不含录像、图片、身份或文件路径。

## Windows 源码版启动

在 PowerShell 中，将目录替换为本机已装好依赖和模型的 PeopleCounter 源码目录：

```powershell
$env:ZHONGNAN_PEOPLECOUNTER_ROOT = 'D:\PeopleCounter'
# 如不使用该目录下的 .venv\Scripts\python.exe，可显式指定：
# $env:ZHONGNAN_PEOPLECOUNTER_PYTHON = 'D:\PythonEnv\Scripts\python.exe'
npm run build
npm start
```

在「人流分析 → 实时画面」底部点「选择录像」。文件选择器支持筛选 MP4、AVI、MKV、MOV、WMV、FLV、WebM、M4V、MPG、MPEG、TS、M2TS、3GP；能否解码取决于本机 PeopleCounter 的视频后端及实际编码。若监控正在运行，先点「停止监控」。可停止分析，或等任务结束后点「返回看板」，再点「连接监控」。未配置分析环境时仍可打开文件选择器，选定后会提示缺少分析环境。

## 统计含义

以分析电脑的日期和时段汇总已确认到访估算，不是录像录制时间、全楼实时在场或方向穿越人次。缺失不填零，无来源的区域、告警和在楼人数不显示模拟值。分析按原 worker 的采样策略执行，不是逐帧完整离线统计。

## 验证与发布边界

Linux Electron 已实测公开样例录像进入原模型和统计模块，预览可解码、累计为 2，正常结束并返回看板。选择路径由测试替代系统文件选择器，Windows 文件选择器、DirectML 和安装/卸载尚未实测。NSIS 暂存仅包含适配器，不将 PeopleCounter 的 Python 环境、模型或生产数据打入安装包。

实拍：`artifacts/peoplecounter-replay.png`。差异报告：`artifacts/peoplecounter-replay-comparison/report.json`；录像和样例计数与参考图不同，此报告不代表像素验收。
