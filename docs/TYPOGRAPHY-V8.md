# 小图等尺寸 v8
用户要求高峰柱形小图与邻卡折线图一样大。四个SVG容器统一145×28px，高峰数字保持40px且顶部对齐不变。高峰柱图底距4px，压缩标签块gap至0、明确标签20px行高，为图表保留>=12px间距。v7首轮视觉发现柱脚贴底，已增加4px底距后重新构建、真实Electron截图v8。

新增尺寸一致断言修复前失败、修复后通过；同时四卡数值顶部差<=1px、相同字号、无横向越界、高峰完整文本块至图表>=12px均通过。build成功（已有大chunk警告）、Electron1/1；单测6/6在v7已通过，v8仅CSS调整。截图artifacts/dashboard-equal-mini-chart-v8.png及v8-comparison差异图。微软雅黑优先，Linux仍是Noto回退，Windows字体需实测。未改卡片坐标、未上移时间数字。
