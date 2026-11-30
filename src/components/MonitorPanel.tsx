import { VideoOff } from 'lucide-react';
import type { VideoAnalysisView } from '../../electron/peoplecounter-replay.js';
import { controlVideo, videoIsActive, useVideoStore } from '../state/peoplecounter-replay';

const cameraLabels: Record<VideoAnalysisView['phase'], string> = {
  idle: '实时源未连接', starting: '正在连接实时源…', running: '实时分析中',
  reconnecting: '连接中断，正在重连…', stopping: '正在停止监控…', stopped: '监控已停止',
  complete: '监控已结束', error: '实时源连接失败',
};
const replayLabels: Record<VideoAnalysisView['phase'], string> = {
  idle: '本地录像分析', starting: '正在启动分析模块…', running: '正在分析录像',
  reconnecting: '正在等待录像…', stopping: '正在停止…', stopped: '分析已停止',
  complete: '分析完成', error: '分析失败',
};
const errors = {
  environment: '请检查 PeopleCounter 环境与模型', cameraConfig: '请检查本机 RTSP 配置文件',
  file: '无法读取所选录像', analysis: '请检查分析依赖及视频源',
  timeout: '连接或分析超时，已停止', cleanup: '临时分析目录未能清理',
};

export function MonitorPanel() {
  const { view, pending, disconnected } = useVideoStore();
  const unconfigured = !view?.cameraConfigured && !view?.replayAvailable;
  if (unconfigured && !disconnected) return <div className="monitor-offline"><VideoOff aria-hidden="true"/><span>未接入视频源</span><small>不展示虚构实时监控</small></div>;

  const phase = view?.phase ?? 'idle';
  const active = videoIsActive(phase);
  const replay = view?.mode === 'replay';
  const preview = disconnected ? undefined : view?.preview;
  const status = disconnected ? '读取分析状态失败' : view?.error ? errors[view.error]
    : replay ? replayLabels[phase] : view?.cameraConfigured ? cameraLabels[phase] : '实时源未配置';
  const controlsDisabled = pending || phase === 'stopping';
  return <div className="monitor-offline monitor-replay">
    {preview ? <img src={preview} alt={replay ? '录像分析预览' : '实时分析预览'} draggable={false}/> :
      <div className="monitor-replay-placeholder"><VideoOff aria-hidden="true"/><span>{replay ? '录像分析' : '未接入视频源'}</span></div>}
    <div className="monitor-replay-controls">
      <span role="status">{status}</span>
      <div className="monitor-actions">
        {replay ? <button type="button" disabled={controlsDisabled} onClick={() => void controlVideo(active ? 'stop' : 'reset')}>
          {active ? '停止分析' : '返回看板'}
        </button> : <>
          {view?.cameraConfigured && <button type="button" disabled={controlsDisabled} onClick={() => void controlVideo(active ? 'stop' : 'startCamera')}>
            {active ? '停止监控' : phase === 'error' ? '重试连接' : '启动监控'}
          </button>}
          {view?.replayAvailable && <button type="button" className="replay-secondary" disabled={pending || active}
            title={active ? '停止实时监控后可分析录像' : '选择本地录像'} onClick={() => void controlVideo('choose')}>录像分析</button>}
        </>}
      </div>
    </div>
  </div>;
}
