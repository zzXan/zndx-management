import { Video, ChartNoAxesCombined, MapPin, LayoutGrid, Clock3, Bell, Zap } from 'lucide-react';
const icons = { monitor: Video, trend: ChartNoAxesCombined, heatmap: MapPin, regions: LayoutGrid, distribution: Clock3, alerts: Bell, actions: Zap };
import { useDashboardSnapshot } from '../state/use-dashboard-feed';
import { useDashboardState, type TrendRange } from '../state/dashboard';
import { MonitorConnectionBadge } from './MonitorPanel';
const ranges: {id:TrendRange;label:string}[] = [{id:'today',label:'今日'},{id:'week',label:'近7天'},{id:'month',label:'近30天'}];
export function PanelHeading({id,title}:{id:string;title:string}) {
  const { offline, camera } = useDashboardSnapshot();
  const partial = Boolean(offline || camera);

  const range = useDashboardState(state=>state.trendRange);
  const setRange = useDashboardState(state=>state.setTrendRange);
  const history = useDashboardState(state=>state.alertHistory);
  const setHistory = useDashboardState(state=>state.setAlertHistory);
  const Icon = icons[id as keyof typeof icons];
  return <div className="panel-heading"><h2>{Icon && <Icon aria-hidden="true"/>}{id==='alerts' && history && !partial?'告警历史 · 演示':title}</h2>
    {id==='trend' && <div className="range-controls" role="group" aria-label="统计范围">{ranges.map(item=><button key={item.id} type="button" aria-pressed={range===item.id} className={range===item.id?'selected':''} onClick={()=>setRange(item.id)}>{item.label}</button>)}</div>}
    {id==='heatmap' && <span className="floor-selector">一层大厅⌄</span>}
    {id==='alerts' && <button type="button" disabled={partial} className="panel-more panel-link" aria-label={history && !partial?'返回当前告警':'查看告警历史'} onClick={()=>setHistory(!history)}>{history && !partial?'返回 ›':'更多 ›'}</button>}
    {id==='monitor' && <MonitorConnectionBadge/>}
  </div>;
}
