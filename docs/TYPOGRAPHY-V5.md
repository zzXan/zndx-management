# 用户字体和间距调整 v5

用户要求微软雅黑，高峰时段与小图表增加距离。全局及ECharts改为 Microsoft YaHei / 微软雅黑 优先，Noto Sans SC离线回退。当前Linux没有msyh字体，截图只能验证Noto回退；未下载来源不明或未经许可的微软雅黑，不打包其专有字体。

高峰卡数字保持40px，顶部padding由24改16，小柱图高由28改18、底边距14改8；数字字号不降低，卡片位置不变。

新增Electron几何断言：小图表顶部减去完整数值/标签块底部至少12px；修复前-1.9375px失败，修复后通过。同时四卡字号一致、文字在卡内、字体加载、两个图表和IPC断言均通过。构建通过（已有大chunk警告）、单测6/6、Electron1/1。截图artifacts/dashboard-yahei-spacing-v5.png及差异yahei-v5-comparison已生成；视觉检查确认高峰数字、标签、小柱图无重叠、间隔清楚。Windows微软雅黑实际字形和边界仍需Windows实机验证。
