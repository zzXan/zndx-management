# 首页实时监控 · PeopleCounter

配置一路已授权的 RTSP 摄像头后，打开应用即在「人流分析 → 实时画面」连接并显示 PeopleCounter 的分析画面，无需选择录像。预览包含检测框，是采样分析帧，不是原始视频的全帧率播放；不播放音频。没有配置摄像头时，首页明确提示未接入，不以录像冒充实时画面。

## 在界面配置监控

打开实时画面右下角「监控设置」，分别填写 RTSP / RTSPS 地址、账号和密码，保存后点击「连接监控」。编辑连接前先停止监控或退出录像分析。右上角状态在收到预览帧后才显示「已连接」。新配置优先于旧版配置文件；密码不会回显。系统密钥服务可用时，设置加密保存在本机应用数据中；不可用时仅在本次运行中生效，不写明文。PeopleCounter 的 Python 环境及模型仍须单独配置。

## Windows 环境与旧版配置文件

1. 在运行软件的电脑上准备已有的 PeopleCounter 源码、匹配的模型和可运行的 Python 环境。默认寻找 PeopleCounter 目录下的 `.venv\Scripts\python.exe`。
2. 在本机用户私有目录建立 UTF-8 文本文件 `camera.url`，仅写一行授权的 `rtsp://` 或 `rtsps://` 地址。优先使用摄像头的只读账号。把文件权限限制在运行账号；不要将该文件放进项目、共享目录、安装包或聊天。需要鉴权时，实际地址和凭据只填写在这台电脑上。
3. 在中南大楼项目目录的同一个 PowerShell 窗口运行，路径按本机替换：

```powershell
$env:ZHONGNAN_PEOPLECOUNTER_ROOT = 'D:\PeopleCounter'
$env:ZHONGNAN_PEOPLECOUNTER_RTSP_FILE = "$env:LOCALAPPDATA\ZhongnanBuilding\camera.url"
# 如果使用的不是默认虚拟环境，可另外指定：
# $env:ZHONGNAN_PEOPLECOUNTER_PYTHON = 'D:\PythonEnv\Scripts\python.exe'
npm run build
npm start
```

只有本机主进程读取旧版配置文件；它通过私有管道将完整连接地址交给 PeopleCounter 子进程。设置界面只回填在界面保存的地址和账号，不回填密码，不将完整认证地址放进子进程命令行。不需要部署转发服务。当前验证使用 H.264 的 RTSP/TCP；不同厂商、编码、鉴权和 RTSPS 均需实机确认。

## 运行行为与统计口径

- 首帧前显示连接状态与空值；配置实时源后不拿演示数据或离线 CSV 补齐统计。
- 断流时移除最后一帧并尝试自动重连；已采集的计数仍显示，顶部标记「上次数据」。持续重连约 40 秒仍无帧时停止，可点「重试连接」。
- 「选择录像」是辅助入口。同一时间只运行一个分析任务；停止监控后可选择本地录像。分析完点「返回看板」，再点「连接监控」即可继续实时监控。
- 「今日总人流」在摄像头模式中是本次监控会话按本地日期汇总的单路到访估算。没有数据来源的在楼人数、进出人次、区域、热力和告警不显示模拟值。应用不会将分析统计写入 PeopleCounter 的业务数据库；新监控会话重新累计，不提供跨会话历史。

## 计数设置

1. 等待实时画面后，点击卡片底部的「计数设置」。设置窗口冻结一帧，后台监控继续。
2. 「方向设置」：点两处画线，可反转或清除。`L1: 人次` 是当前会话沿箭头穿线的人次，与「今日总人流」分开统计。
3. 「计数区域」：点画面上的两个对角划定矩形。检测框底边中心须落在区域内（含边界），并通过原有识别确认，才计入总人流。若同时设了方向线，穿线两侧的有效检测也须位于区域内。清除区域后恢复全画面统计。
4. 点「保存」后停止并重新启动监控。新会话按新设置累计，不回算旧数据；录像不受影响。

设置按摄像头保存在本机，不包含 RTSP 地址，不修改 PeopleCounter 原安装。区域过滤在本应用的独立分析进程内完成，工作进程须提供 `process_frame`；方向统计仍依赖 PeopleCounter 的 `direction.py`。

## 实测与复现

Linux Electron 用本机 RTSP/TCP 测试服务发送 H.264 测试画面，由原 PeopleCounter 模型分析。Playwright 断言首页无需点击即显示连续可解码画面及统计、断流移除旧帧和标记旧统计、恢复后自动出画、停止后录像入口可用。测试流由样例素材编码，未连接大楼现场设备。Linux 容器测试专用启动参数不代表 Windows 沙箱、设备接入或安装包已验收。

```sh
export PEOPLECOUNTER_REPLAY_ROOT=/path/to/PeopleCounter
export PEOPLECOUNTER_REPLAY_PYTHON=/path/to/PeopleCounter/.venv/bin/python
export PEOPLECOUNTER_REPLAY_SAMPLE=/path/to/people-sample.avi
export PEOPLECOUNTER_TEST_FFMPEG=/path/to/ffmpeg
ELECTRON_TEST=1 npx playwright test --project=electron --grep '主页自动'
```

回归的样例应与已验证的双人视频相同；测试断言这段样例的累计估算为 2。FFmpeg 需要支持 `libx264`。截图：`artifacts/peoplecounter-live.png`（1648×928）。像素差异：`artifacts/peoplecounter-live-comparison/`。视频、统计和未接入面板与设计原稿内容不同；该报告不代表像素级验收通过。
