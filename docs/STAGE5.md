# 第五阶段交互首步

用户明确热力图不重要，停止其细修，视觉精度遗留保留不标像素验收。接通快速操作生成报表JSON及区域CSV：中文BOM、引号转义及公式注入防护，明确demo来源。数据转换置于services/export.mjs，不赋予Node文件权限或任意IPC。历史/规则仍禁用并显示原因。报表当前JSON不是PDF/打印报表。

真实测试：新增2项单测RED→GREEN，全部10/10；strict/build成功（已有ECharts大chunk警告）；浏览器Playwright真实点击两个按钮、保存下载文件、回读CSV含演示声明及JSON schema正确，1/1通过。下载产物artifacts/downloads/regions.csv及report.json。Electron现有窗口/字体/两图表/指标对齐回归1/1通过，但桌面下载对话框本轮未操作，不把浏览器下载验证等同Windows文件保存验证。

截图artifacts/stage5-export-v1.png，比较stage5-v1-comparison。UI未改变已确认卡片。下一步趋势范围真实切换、规则本地配置与历史查看；无真实后端数据不伪造近7/30天记录。Windows雅黑/沙箱/安装测试仍未完成。
