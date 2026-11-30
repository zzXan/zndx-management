# 第四阶段趋势图校正 v2

新增趋势图14:00固定提示状态：图表数据加载后dispatchAction showTip dataIndex=4；tooltip alwaysShowContent/confine，位置固定在图表右中区域；axisPointer为蓝灰色竖向虚线。内容从demoDashboard第4个采样点读出，包含总人流3892、进场2031、出场1861。未写静态截图或额外重复数据。

Electron测试新增trend panel需可读3,892断言；构建通过、单测7/7、Electron1/1。截图artifacts/stage4-trend-v2.png，差异stage4-v2-comparison/report.json。视觉检查确认提示框清晰、未越界、未挡标题/图例/坐标轴，竖线对齐14:00。浏览器测试本轮未跑。ECharts大chunk和测试no-sandbox限制仍披露。
