# 字体调整

用户要求高峰时段数字与旁边人数同字号，并更换界面字体。

全局改用Noto Sans SC，400/600两种字重随应用离线分发，来源@fontsource/noto-sans-sc 5.3.1官方npm包，许可证public/fonts/noto/LICENSE。未依赖安装残缺的node_modules副本，已从完整tgz提取并归档202个WOFF2子集及unicode-range CSS。旧文泉驿字体暂保留但不作为UI主字体。

四项数字统一40px/600，图表使用同一Noto字体。高峰卡图标槽从70缩至45px、内部gap减至8px，卡片坐标不变，不用缩放/变形文字适配。高峰数字字距-1.5px，字号与邻卡相同。

测试先失败：四张卡两种字号；修复后Electron断言四张卡字号一致且文字右边界位于卡内，字体load成功、两个图表canvas及IPC通过。构建成功、单测6/6、Electron1/1。ECharts大chunk警告和测试专用no-sandbox限制不变。本轮浏览器未重跑，不声称通过。

实际截图artifacts/dashboard-noto-40px-v4.png，差异artifacts/noto-v4-comparison/。视觉检查认为中文正常、高峰时间无挤压或越界（模型误将标题“大楼”读作“大学”，实际DOM标题未修改）。最终字体审美由用户确认。
