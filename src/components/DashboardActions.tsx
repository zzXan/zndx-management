import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { useDashboardSnapshot } from '../state/use-dashboard-feed';
import { createDashboardReport, createRegionCsv } from '../services/export.mjs';
import { RulesDialog } from './RulesDialog';

type ExportKind = 'report' | 'regions';
interface DashboardActions {
  openRules: (trigger: HTMLButtonElement) => void;
  exportFile: (kind: ExportKind) => void;
  status: string;
}
const ActionsContext = createContext<DashboardActions | null>(null);

export function DashboardActionsProvider({ children }: { children: ReactNode }) {
  const dashboardSnapshot = useDashboardSnapshot();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [status, setStatus] = useState('');
  const opener = useRef<HTMLButtonElement>(null);
  function openRules(trigger: HTMLButtonElement) {
    opener.current = trigger;
    setRulesOpen(true);
  }
  function closeRules() {
    setRulesOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  }
  function exportFile(kind: ExportKind) {
    let url: string | undefined;
    try {
      const report = kind === 'report';
      const content = report ? JSON.stringify(createDashboardReport(dashboardSnapshot), null, 2) : createRegionCsv(dashboardSnapshot);
      url = URL.createObjectURL(new Blob([content], { type: report ? 'application/json' : 'text/csv;charset=utf-8' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      const { offline, camera } = dashboardSnapshot;
      const date = (camera ?? offline)?.date;
      const mode = camera ? 'camera' : offline?.kind ?? 'offline';
      anchor.download = report ? (date ? `zhongnan-${mode}-${date}.json` : 'zhongnan-demo-report.json') : 'zhongnan-demo-regions.csv';
      anchor.click();
      setStatus(camera ? '已请求下载监控报表' : offline ? (mode === 'replay' ? '已请求下载录像分析报表' : '已请求下载离线报表') : report ? '已请求下载演示报表' : '已请求下载演示 CSV');
    } catch {
      setStatus('无法发起下载，请重试');
    } finally {
      if (url) window.setTimeout(URL.revokeObjectURL, 1000, url);
    }
  }
  return <ActionsContext.Provider value={{ openRules, exportFile, status }}>
    {children}
    {rulesOpen && <RulesDialog onClose={closeRules} />}
  </ActionsContext.Provider>;
}

export function useDashboardActions() {
  const actions = useContext(ActionsContext);
  if (!actions) throw new Error('DashboardActionsProvider is missing');
  return actions;
}
