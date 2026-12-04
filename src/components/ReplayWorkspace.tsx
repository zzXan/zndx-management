import { useState } from 'react';
import { ArrowLeft, FolderOpen, Pause, Play, RotateCcw, Square, Video } from 'lucide-react';
import { controlVideo, useVideoStore, videoIsActive } from '../state/peoplecounter-replay';
import { DirectionSettings } from './DirectionSettings';

const labels = { idle: '未开始', starting: '正在打开录像…', running: '播放并分析中', reconnecting: '等待录像画面…',
  stopping: '正在停止…', stopped: '分析已停止', complete: '分析完成', error: '分析失败' };
const errors = { environment: '请检查分析环境和模型', file: '无法读取所选录像', analysis: '请检查录像、计数设置和分析依赖',
  timeout: '分析超时', cleanup: '未能清理临时文件', cameraConfig: '监控配置异常' };

export function ReplayWorkspace() {
  const { view, pending, disconnected } = useVideoStore();
  const [leaving, setLeaving] = useState(false);
  if (view?.mode !== 'replay') return null;
  const active = videoIsActive(view.phase);
  const rate = view.rate ?? 1;
  const controls = !pending && !leaving && view.phase === 'running';
  const status = disconnected ? '无法读取分析状态' : view.error ? errors[view.error] :
    view.phase === 'running' && view.paused ? '已暂停' : labels[view.phase];
  const seconds = Math.floor(view.position ?? 0);
  const position = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  return <section className="recording-workspace" aria-labelledby="recording-title">
    <header className="recording-header">
      <div><h1 id="recording-title">录像分析</h1><p title={view.replayName}>{view.replayName ?? '未选择录像'}</p></div>
      <button type="button" disabled={pending || leaving} onClick={async () => {
        setLeaving(true);
        try { await controlVideo('reset'); } finally { setLeaving(false); }
      }}><ArrowLeft/>返回看板</button>
    </header>
    <div className="recording-body">
      <div className="recording-player">
        <div className="recording-screen">{view.preview && !disconnected
          ? <img src={view.preview} alt="录像分析预览" draggable={false}/>
          : <div><Video/><p>{status}</p></div>}</div>
        <div className="recording-controls">
          <button type="button" disabled={!controls} onClick={() => void controlVideo([!view.paused, rate])}>
            {view.paused ? <Play/> : <Pause/>}{view.paused ? '播放' : '暂停'}
          </button>
          <label>播放倍率 <select aria-label="播放倍率" disabled={!controls} value={rate}
            onChange={event => void controlVideo([Boolean(view.paused), Number(event.currentTarget.value)])}>
            {[.5, 1, 1.5, 2].map(value => <option key={value} value={value}>{value}×</option>)}
          </select></label>
          <span data-testid="recording-position" aria-label="录像进度">{position}</span>
          <span className="recording-status" role="status">{status}</span>
        </div>
      </div>
      <aside className="recording-stats" aria-label="本段录像统计">
        <h2>本段录像统计</h2>
        <dl><div><dt>累计人流</dt><dd data-testid="recording-total">{view.snapshot?.metrics.find(metric => metric.id === 'total')?.value ?? '—'}</dd></div>
          <div><dt>方向过线人次</dt><dd>{view.crossings ?? '—'}</dd></div></dl>
        <p>仅统计当前录像，不并入实时监控或看板。倍速是目标速度，实际速度受分析性能影响。</p>
        <div className="recording-tools">
          <DirectionSettings recording disabled={!view.preview || pending || leaving}/>
          {active ? <button type="button" disabled={pending || leaving || view.phase === 'stopping'} onClick={() => void controlVideo('stop')}><Square/>停止分析</button>
            : <button type="button" disabled={pending || leaving || !view.replayName} onClick={() => void controlVideo('restartReplay')}><RotateCcw/>从头分析</button>}
          <button type="button" disabled={pending || leaving || active} onClick={() => void controlVideo('choose')}><FolderOpen/>更换录像</button>
        </div>
      </aside>
    </div>
  </section>;
}
