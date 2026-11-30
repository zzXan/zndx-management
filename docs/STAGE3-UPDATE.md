# 第三阶段增量：v3

已落地：面板标题Lucide图标、今日/近7天/近30天静态范围外观、一层大厅标签、更多入口外观、监控未接入标记、热力纵向色标、高峰卡柱形缩略图。演示人流增加14:00采样，峰值与14:00–15:00卡一致，所有趋势总量=进场+出场，通过回归测试。

截图v2视觉检查确认标题图标、范围标签、楼层和色标均可见且无重叠；发现热力图右上深色三角，定位为复合路径填充隐式闭合，已改成独立rect底色和fill=none墙线，重新构建并截图v3。最终截图artifacts/stage3-dashboard-v3.png；差异artifacts/stage3-v3-comparison/。

验证：strict/build通过（ECharts大chunk警告仍在）；单测6/6，Electron Playwright 1/1。浏览器本轮未通过：page setup/newPage超时，尚未进入页面断言，不得写浏览器回归通过。容器Xvfb重启后Electron成功，测试专用no-sandbox限制仍保留。

仍在第三阶段：顶部日期时间未还原；热力平面/曲线/装饰与参考仍有差异；监控缺源，保留明确未接入；dashboard CSS值需统一token；范围等目前静态外观，不能宣称可切换。未宣布第三阶段或像素验收完成。
