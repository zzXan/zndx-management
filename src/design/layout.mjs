/** 坐标来自1672×941参考原图；映射比例集中在referenceGeometry。 */
export const referenceGeometry = Object.freeze({ width: 1672, height: 941, canvasWidth: 1648, canvasHeight: 928 });
export const panelLayout = [
  { id: 'online', title: '当前在楼人数', tone: 'blue', bounds: [169,109,351,140] },
  { id: 'total', title: '今日总人流', tone: 'green', bounds: [537,109,361,140] },
  { id: 'peak', title: '今日高峰时段', tone: 'purple', bounds: [915,109,363,140] },
  { id: 'entries', title: '今日进出人次', tone: 'orange', bounds: [1295,109,358,140] },
  { id: 'monitor', title: '实时画面', tone: 'blue', bounds: [169,268,521,372] },
  { id: 'trend', title: '人流趋势', tone: 'blue', bounds: [704,268,555,372] },
  { id: 'heatmap', title: '区域热力图', tone: 'blue', bounds: [1273,268,380,372] },
  { id: 'regions', title: '区域统计', tone: 'blue', bounds: [19,656,499,257] },
  { id: 'distribution', title: '时段分布', tone: 'blue', bounds: [534,656,477,257] },
  { id: 'alerts', title: '告警信息', tone: 'red', bounds: [1027,656,380,257] },
  { id: 'actions', title: '快速操作', tone: 'blue', bounds: [1423,656,230,257] },
];
