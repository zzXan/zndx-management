import type { EChartsOption } from 'echarts';
import type { DashboardSnapshot } from '../services/dashboard-gateway.mjs';
const textStyle = { fontFamily: 'Microsoft YaHei, 微软雅黑, Noto Sans SC, sans-serif', color: '#91a9cf', fontSize: 12 };
const axis = { axisLine: { lineStyle: { color: '#254368' } }, axisTick: { show: false }, axisLabel: { color: '#91a9cf' } };
export const trendOption = (dashboardSnapshot: DashboardSnapshot): EChartsOption => ({
  animation: false, textStyle, grid: { left: 48, right: 20, top: 48, bottom: 32 },
  legend: { top: 6, right: 12, textStyle, itemWidth: 13, itemHeight: 7 },
  tooltip: { trigger: 'axis', alwaysShowContent: !(dashboardSnapshot.offline || dashboardSnapshot.camera), confine: true, position: ['56%', '35%'], axisPointer: { type: 'line', lineStyle: { color: '#5387b7', type: 'dashed' } }, backgroundColor: '#0b2448ed', borderColor: '#245481', padding: [10,14], textStyle: { color: '#e6f0ff', fontFamily: textStyle.fontFamily, fontSize: 13 } },
  xAxis: { type: 'category', data: dashboardSnapshot.trend.map(r=>r.time), boundaryGap: false, ...axis },
  yAxis: { type: 'value', max: (dashboardSnapshot.offline || dashboardSnapshot.camera) ? undefined : 4000, interval: (dashboardSnapshot.offline || dashboardSnapshot.camera) ? undefined : 1000, ...axis, axisLabel: { formatter: (v:number)=>(dashboardSnapshot.offline || dashboardSnapshot.camera) ? String(v) : v===0?'0':`${v/1000}k`, color: '#91a9cf' }, splitLine: { lineStyle: { color: '#183254' } } },
  series: ((dashboardSnapshot.offline || dashboardSnapshot.camera) ? ['total'] : ['total','entry','exit']).map((key,index)=>({ name:['总人流','进场','出场'][index], type:'line', connectNulls:false, smooth:(dashboardSnapshot.offline || dashboardSnapshot.camera) ? false : 0.35, symbolSize:5, data:dashboardSnapshot.trend.map(r=>r[key as 'total'|'entry'|'exit']), itemStyle:{color:['#278bff','#20d7ad','#ffad45'][index]}, lineStyle:{width:2}, areaStyle:{opacity:0.08} })),
});
export const distributionOption = (dashboardSnapshot: DashboardSnapshot): EChartsOption => ({
  animation:false,textStyle,grid:{left:48,right:20,top:27,bottom:32},
  xAxis:{type:'category',data:dashboardSnapshot.distribution.map(r=>r.label),...axis},
  yAxis:{type:'value',max:(dashboardSnapshot.offline || dashboardSnapshot.camera)?undefined:4000,interval:(dashboardSnapshot.offline || dashboardSnapshot.camera)?undefined:1000,...axis,axisLabel:{formatter:(v:number)=>(dashboardSnapshot.offline || dashboardSnapshot.camera) ? String(v) : v===0?'0':`${v/1000}k`,color:'#91a9cf'},splitLine:{lineStyle:{color:'#183254'}}},
  series:[{type:'bar',barWidth:52,data:dashboardSnapshot.distribution.map(r=>r.value),label:{show:true,position:'top',color:'#daeaff',formatter:({value,dataIndex})=>value == null || value === '-' ? '' : `${Number(value).toLocaleString('en-US')}${(dashboardSnapshot.offline || dashboardSnapshot.camera) && (dashboardSnapshot.distribution[dataIndex].observed ?? 6) < 6 ? '（部分）' : ''}`},itemStyle:{color:{type:'linear',x:0,y:0,x2:0,y2:1,colorStops:[{offset:0,color:'#51b0ff'},{offset:1,color:'#1761cc'}]},borderRadius:[4,4,0,0]}}],
});
