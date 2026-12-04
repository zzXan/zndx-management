import { useEffect, useState } from 'react';
import { SystemHeader } from './components/SystemHeader';
import { ReplayWorkspace } from './components/ReplayWorkspace';
import { Sidebar } from './components/Sidebar';
import { DesignPanel } from './components/DesignPanel';
import { DashboardActionsProvider } from './components/DashboardActions';
import { refreshDashboard, useDashboardFeed } from './state/use-dashboard-feed';
import { videoIsActive, useVideoConnection, useVideoStore } from './state/peoplecounter-replay';
import { panelLayout, referenceGeometry } from './design/layout.mjs';
export function App() {
  const { snapshot: baseSnapshot, status, message } = useDashboardFeed();
  const videoSnapshot = useVideoStore(state => state.snapshot);
  const recording = useVideoStore(state => state.view?.mode === 'replay');
  const videoActive = useVideoStore(state => videoIsActive(state.view?.phase));
  const cameraRunning = useVideoStore(state => state.view?.mode === 'camera' && state.view.phase === 'running' && !state.disconnected);
  const snapshot = videoSnapshot ?? baseSnapshot;
  useVideoConnection();
  useEffect(() => { void refreshDashboard(); }, []);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const resize = () => setScale(Math.min(window.innerWidth / referenceGeometry.canvasWidth, window.innerHeight / referenceGeometry.canvasHeight));
    resize(); window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  return <main className="design-canvas" data-testid="design-canvas" style={{ transform: `scale(${scale})` }}>
    {recording ? <ReplayWorkspace/> : <>
    <SystemHeader offline={snapshot?.offline} camera={snapshot?.camera} cameraRunning={cameraRunning}
      canRefresh={baseSnapshot !== null && !baseSnapshot.camera && !videoActive && !videoSnapshot}
      refreshing={status === 'loading'} onRefresh={() => void refreshDashboard()}/>
    {snapshot ? <DashboardActionsProvider><Sidebar/>{panelLayout.map(panel => <DesignPanel key={panel.id} {...panel}/>)}</DashboardActionsProvider> : null}
    {!videoSnapshot && <div className={status === 'ready' ? 'feed-status-idle' : 'feed-status'}>
      <span role="status">{status === 'loading' ? (baseSnapshot ? '正在刷新，显示上次数据…' : '正在读取数据…') : status === 'stale' ? `刷新失败，显示上次数据：${message}` : message}</span>
      {status === 'error' && <button type="button" onClick={() => void refreshDashboard()}>重试</button>}
    </div>}
    </>}
  </main>;
}
