import { FolderOpen, Play, Square, VideoOff } from 'lucide-react';
import type { VideoAnalysisView } from '../../electron/peoplecounter-replay.js';
import { controlVideo, videoIsActive, useVideoStore } from '../state/peoplecounter-replay';
import { CameraSettings } from './CameraSettings';
import { DirectionSettings } from './DirectionSettings';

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
  environment: '请检查 PeopleCounter 环境与模型', cameraConfig: '请检查监控连接设置',
  file: '无法读取所选录像', analysis: '请检查分析依赖及视频源',
  timeout: '连接或分析超时，已停止', cleanup: '临时分析目录未能清理',
};

export function MonitorConnectionBadge() {
  const { view, disconnected } = useVideoStore();
  const phase = view?.mode === 'camera' ? view.phase : 'idle';
  const [label, tone] = disconnected || phase === 'error' ? ['连接异常', 'error']
    : phase === 'running' && view?.preview ? ['已连接', 'connected']
    : phase === 'starting' || phase === 'running' ? ['连接中', 'pending']
    : phase === 'reconnecting' ? ['重连中', 'pending']
    : phase === 'stopping' ? ['断开中', 'pending']
    : view?.cameraConfigured ? ['已断开', 'idle'] : ['未配置', 'idle'];
  return <span className="monitor-connection" data-tone={tone} role="status" aria-label="监控连接状态">{label}</span>;
}

export function MonitorPanel() {
  const { view, pending, disconnected } = useVideoStore();
  const phase = view?.phase ?? 'idle';
  const active = videoIsActive(phase);
  const replay = view?.mode === 'replay';
  const preview = disconnected ? undefined : view?.preview;
  const status = disconnected ? '读取分析状态失败' : view?.error ? errors[view.error]
    : replay ? replayLabels[phase] : view?.cameraConfigured ? cameraLabels[phase] : '实时源未配置';
  return <div className="monitor-offline monitor-replay">
    {preview ? <img src={preview} alt={replay ? '录像分析预览' : '实时分析预览'} draggable={false}/> :
      <div className="monitor-replay-placeholder"><VideoOff aria-hidden="true"/><span>{replay ? '录像分析' : '未接入视频源'}</span></div>}
    <div className="monitor-replay-controls">
      <span role="status" title={status}>{view?.error === 'environment' && !disconnected ? '请检查分析环境' : status}</span>
      <div className="monitor-actions" role="group" aria-label="实时画面操作">
        <DirectionSettings/>
        <CameraSettings disabled={pending || active || replay}/>
        <button type="button" disabled={!window.buildingDesktop || pending || active || replay}
          title={active ? '请先停止当前分析' : replay ? '请先返回看板' : '选择本地录像'} onClick={() => void controlVideo('choose')}><FolderOpen aria-hidden="true"/>选择录像</button>
        {(replay || view?.cameraConfigured) && <button type="button" disabled={pending || phase === 'stopping'}
          onClick={() => void controlVideo(active ? 'stop' : replay ? 'reset' : 'startCamera')}>
          {active ? <Square aria-hidden="true"/> : <Play aria-hidden="true"/>}
          {replay ? active ? '停止分析' : '返回看板' : active ? '停止监控' : phase === 'error' ? '重试连接' : '连接监控'}
        </button>}
      </div>
    </div>
  </div>;
}
