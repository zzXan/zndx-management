/** @param {unknown} value */
export function csvCell(value) {
 let text=String(value ?? '');
 if (/^[\s]*[=+\-@\t\r]/.test(text)) text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
/** @param {{source:string,metrics:unknown[],regions:{name:string,count:number,share:string}[],trend:unknown[],distribution:unknown[],alerts:unknown[]}} dashboard */
export function createRegionCsv(dashboard) {
 const rows=[['中南大楼智能综合系统','演示数据，非真实运营统计'],['区域','当前人数','占比'],...dashboard.regions.map(row=>[row.name,row.count,row.share])];
 return '\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
}
/** @param {import('./dashboard-gateway.mjs').DashboardSnapshot} dashboard */
export function createDashboardReport(dashboard){
 const disclaimer = dashboard.offline?.kind === 'replay'
  ? 'PeopleCounter 录像分析：按分析电脑的日期和时间汇总已确认到访估算，非现场实时、录像录制时间或进出人次'
  : dashboard.camera ? 'PeopleCounter 实时监控：本次单路监控会话的到访估算，并非全楼在场或进出人次'
  : dashboard.offline ? 'PeopleCounter 离线快照：已确认的到访估算，不是全楼在场或进出人次' : '演示数据，非真实运营统计';
 return {schema:'zhongnan-dashboard-report/v1',source:dashboard.source,offline:dashboard.offline,camera:dashboard.camera,disclaimer,metrics:dashboard.metrics,regions:dashboard.regions,trend:dashboard.trend,distribution:dashboard.distribution,alerts:dashboard.alerts};
}
