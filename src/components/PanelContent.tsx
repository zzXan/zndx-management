import { useMemo } from 'react';
import { useDashboardSnapshot } from '../state/use-dashboard-feed';
import { Chart } from './Chart';
import { distributionOption } from '../data/chart-options';
import { TrendPanel } from './TrendPanel';
import { RegionTable } from './RegionTable';
import { AlertsPanel } from './AlertsPanel';
import { QuickActions } from './QuickActions';
import { MonitorPanel } from './MonitorPanel';
import { HeatmapPanel } from './HeatmapPanel';
function DistributionPanel() {
  const snapshot = useDashboardSnapshot();
  const option = useMemo(() => distributionOption(snapshot), [snapshot]);
  return <Chart label={snapshot.source === 'demo' ? '演示时段分布' : '时段分布'} option={option}/>;
}
export function PanelContent({id}:{id:string}) {
  const { offline, camera } = useDashboardSnapshot();
  if ((offline || camera) && ['regions','heatmap','alerts'].includes(id)) {
    const source = camera ? '本次监控' : offline?.kind === 'replay' ? '录像分析' : '离线快照';
    return <div className="trend-empty"><strong>未接入</strong><span>{source}不含{id === 'alerts' ? '告警' : '区域'}数据</span></div>;
  }
  switch(id) {
    case 'monitor': return <MonitorPanel/>;
    case 'trend': return <TrendPanel/>;
    case 'distribution': return <DistributionPanel/>;
    case 'regions': return <RegionTable/>;
    case 'alerts': return <AlertsPanel/>;
    case 'actions': return <QuickActions/>;
    case 'heatmap': return <HeatmapPanel/>;
    default: return null;
  }
}
