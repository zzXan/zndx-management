import { FileBarChart, History, Settings2, Download } from 'lucide-react';
import { useDashboardSnapshot } from '../state/use-dashboard-feed';
import { useDashboardActions } from './DashboardActions';
import { useDashboardState } from '../state/dashboard';

export function QuickActions() {
  const { openRules, exportFile, status } = useDashboardActions();
  const snapshot = useDashboardSnapshot();
  const partial = Boolean(snapshot.offline || snapshot.camera);
  const showHistory = useDashboardState(state => state.setAlertHistory);
  return <div className="quick-actions">
    <button type="button" className="action-0" onClick={() => exportFile('report')}><FileBarChart/>生成报表</button>
    <button type="button" className="action-1" disabled={partial} onClick={() => showHistory(true)}><History/>查看历史</button>
    <button type="button" className="action-2" disabled={partial} onClick={event => openRules(event.currentTarget)}><Settings2/>设置规则</button>
    <button type="button" className="action-3" disabled={partial} onClick={() => exportFile('regions')}><Download/>导出数据</button>
    <span className="export-status" role="status">{status}</span>
  </div>;
}
