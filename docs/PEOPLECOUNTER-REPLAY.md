# PeopleCounter 本地录像分析

录像分析是 [首页实时监控](PEOPLECOUNTER-LIVE.md) 的辅助功能。使用已有 PeopleCounter 源码、模型和 Python 环境，不修改 PeopleCounter 项目。中南大楼通过独立 Python 子进程执行录像分析；原始录像只读，统计写入每次启动独立的临时库，不读取监控数据库或计数设置。退出时清理任务临时目录；异常断电或强制结束整个应用可能留下临时目录。预览仅在本机通过 IPC 传递；报表只含聚合，不含录像、图片、身份或文件路径。

## Windows 源码版启动

在 PowerShell 中，将目录替换为本机已装好依赖和模型的 PeopleCounter 源码目录：

```powershell
$env:ZHONGNAN_PEOPLECOUNTER_ROOT = 'D:\PeopleCounter'
# 如不使用该目录下的 .venv\Scripts\python.exe，可显式指定：
# $env:ZHONGNAN_PEOPLECOUNTER_PYTHON = 'D:\PythonEnv\Scripts\python.exe'
npm run build
npm start
```

在「实时画面」底部点「选择录像」，选定文件后进入独立的「录像分析」页面。若监控正在运行，须先停止监控。文件选择器支持 MP4、AVI、MKV、MOV、WMV、FLV、WebM、M4V、MPG、MPEG、TS、M2TS、3GP；实际解码取决于本机 PeopleCounter 视频后端及编码。

- **播放控制**：支持播放、暂停和 0.5×、1×、1.5×、2×。暂停时同时停止画面推进和分析；倍速调整不改变分析取样间隔，性能不足时实际速度低于目标值。
- **独立计数设置**：在画面上绘制方向线和矩形区域。设置按录像的本地路径单独保存，不读取监控设置；保存后停止当前分析并点「从头分析」应用新设置。
- **独立结果**：累计人流和方向过线人次只属于本次录像分析，不写入实时看板，不自动归档。从头分析会重置本次计数。返回看板会结束录像任务。
- **统计含义**：累计人流是样本中已确认的到访估算，方向过线人次独立统计。进度是录像相对时间，并非录制日期；分析不是逐帧扫描，页面只显示分析预览，不播放音轨。

## 验证与发布边界

Linux Electron 已实测公开样例录像进入原模型和统计模块，预览可解码、累计为 2，正常结束并返回看板。选择路径由测试替代系统文件选择器，Windows 文件选择器、DirectML 和安装/卸载尚未实测。NSIS 暂存仅包含适配器，不将 PeopleCounter 的 Python 环境、模型或生产数据打入安装包。

实拍：`artifacts/peoplecounter-replay.png`。差异报告：`artifacts/peoplecounter-replay-comparison/report.json`；录像和样例计数与参考图不同，此报告不代表像素验收。
