# PeopleCounter 离线联调

应用主进程从启动环境变量 `ZHONGNAN_PEOPLECOUNTER_CSV` 指定的文件只读加载聚合快照。未设置时保留内置演示模式；设置后读取或校验失败时不会回退到演示。无需访问 PeopleCounter 源码、原始数据库或摄像头。CSV 存放在 `artifacts/`，不进入安装包。

构建后在 Windows PowerShell 启动源码版：

```powershell
npm run build
$env:ZHONGNAN_PEOPLECOUNTER_CSV = (Resolve-Path 'artifacts/peoplecounter-confirmed-aggregate.csv').Path
npm start
```

文件使用 UTF-8（可带 BOM），固定表头 `date,granularity,hour,confirmed_estimated_visitors,status`。每个日期包含一条日记录和 24 条小时记录。已记录为非负整数（含零），未采集为空，日值与已记录小时合计一致。当前界面显示最新有记录日期，不提供历史日期选择。方向穿越、当前在楼人数、区域和告警不从此数据推算。

已核对的样例为 2026-11-26：累计 733 人（估算），13/24 小时有记录，高峰 08:00–09:00（192 人）。实拍 `artifacts/peoplecounter-2026-11-26.png`，差异图和报告在 `artifacts/peoplecounter-comparison/`。
