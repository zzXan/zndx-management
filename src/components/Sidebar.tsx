import { ChartNoAxesCombined, FileBarChart, MapPin, Bell, History } from 'lucide-react';
import { useDashboardSnapshot } from '../state/use-dashboard-feed';
import { useDashboardActions } from './DashboardActions';
import { useDashboardState } from '../state/dashboard';

export function Sidebar() {
  const { openRules, exportFile } = useDashboardActions();
  const snapshot = useDashboardSnapshot();
  const partial = Boolean(snapshot.offline || snapshot.camera);
  const showHistory = useDashboardState(state => state.setAlertHistory);
  return <nav className="sidebar" aria-label="人流分析导航">
    <div className="selected" aria-current="page"><ChartNoAxesCombined aria-hidden="true"/>人流分析</div>
    <button type="button" onClick={() => exportFile('report')}><FileBarChart aria-hidden="true"/>数据报表</button>
    <button type="button" disabled title="区域管理尚未开放"><MapPin aria-hidden="true"/>区域管理</button>
    <button type="button" disabled={partial} onClick={event => openRules(event.currentTarget)}><Bell aria-hidden="true"/>告警设置</button>
    <button type="button" disabled={partial} onClick={() => showHistory(true)}><History aria-hidden="true"/>历史记录</button>
  </nav>;
}
