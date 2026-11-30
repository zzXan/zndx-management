import { CircleAlert, Info } from 'lucide-react';
import { useDashboardSnapshot } from '../state/use-dashboard-feed';
import { useDashboardState } from '../state/dashboard';
export function AlertsPanel() { const dashboardSnapshot = useDashboardSnapshot(); const history=useDashboardState(state=>state.alertHistory); return <>{history && <p className="history-note">仅列出内置演示事件，未接入真实历史库</p>}<ul className="alert-list">{dashboardSnapshot.alerts.map(row=><li key={row.time} className={row.severity}><span>{row.severity==='warning'?<CircleAlert/>:<Info/>}</span><time>{row.time}</time><p>{row.text}</p></li>)}</ul></>; }
