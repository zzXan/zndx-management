import { Users, Footprints, Clock3, DoorOpen } from 'lucide-react';
import { useDashboardSnapshot } from '../state/use-dashboard-feed';
import { MetricSparkline } from './MetricSparkline';
const icons = { online: Users, total: Footprints, peak: Clock3, entries: DoorOpen };
export function MetricCard({ id, title }: {id:string;title:string}) {
  const dashboardSnapshot = useDashboardSnapshot();
  const metric = dashboardSnapshot.metrics.find(m => m.id === id);
  const Icon = icons[id as keyof typeof icons];
  if (!metric || !Icon) return null;
  const partial = Boolean(dashboardSnapshot.offline || dashboardSnapshot.camera);
  return <div className="metric-card" style={{'--metric-color':metric.color} as React.CSSProperties}>
    <div className="metric-icon"><Icon/></div><div className="metric-text"><strong className={id==='peak'?'time-value':''}>{metric.value}</strong><span>{title}</span></div>
    {metric.delta && <small>↑ {metric.delta}</small>}
    <MetricSparkline bars={id==='peak'} color={metric.color} samples={partial ? (id==='total' || id==='peak' ? dashboardSnapshot.trend.map(row=>row.total) : []) : undefined}/>
  </div>;
}
