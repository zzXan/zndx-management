import { useId, useRef, useState } from 'react';
import { MoveUpRight } from 'lucide-react';
import type { CountRegion, DirectionLine, Point } from '../../electron/direction-settings.mjs';
import { useVideoStore } from '../state/peoplecounter-replay';

export function DirectionSettings({ recording = false, disabled = false }: { recording?: boolean; disabled?: boolean }) {
  const applies = recording ? '保存后，从头分析时生效。' : '保存后，下次启动监控时生效。';
  const dialog = useRef<HTMLDialogElement>(null);
  const marker = useId();
  const [frame, setFrame] = useState<string>();
  const [size, setSize] = useState<Point>();
  const [line, setLine] = useState<DirectionLine | null>(null);
  const [region, setRegion] = useState<CountRegion | null>(null);
  const [mode, setMode] = useState<'line' | 'region'>('line');
  const [first, setFirst] = useState<Point>();
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  async function open() {
    const { view, disconnected } = useVideoStore.getState();
    setFrame(!disconnected && view?.mode === (recording ? 'replay' : 'camera') ? view.preview : undefined);
    setSize(undefined);
    setLine(null);
    setRegion(null);
    setMode('line');
    setFirst(undefined);
    setMessage('');
    setError(false);
    setLoaded(false);
    dialog.current?.showModal();
    const api = window.buildingDesktop?.peopleCounter;
    if (!api || !(recording ? view?.replayName : view?.cameraConfigured)) return;
    setBusy(true);
    try {
      const settings = await (recording ? api.readReplaySettings() : api.readCountSettings());
      setLine(settings.line); setRegion(settings.region); setLoaded(true);
    }
    catch { setError(true); setMessage('无法读取计数设置。'); }
    finally { setBusy(false); }
  }

  async function save() {
    const api = window.buildingDesktop?.peopleCounter;
    if (!api || busy || !loaded || first) return;
    setBusy(true);
    setMessage('');
    setError(false);
    try { await (recording ? api.saveReplaySettings({ line, region }) : api.saveCountSettings({ line, region })); setMessage(`已保存。${applies}`); }
    catch { setError(true); setMessage('保存失败，请检查配置和写入权限。'); }
    finally { setBusy(false); }
  }

  function mark(point: Point) {
    if (!loaded || busy) return;
    setMessage(''); setError(false);
    if (!first) { setFirst(point); return; }
    if (mode === 'region') {
      const left = Math.min(first[0], point[0]), right = Math.max(first[0], point[0]);
      const top = Math.min(first[1], point[1]), bottom = Math.max(first[1], point[1]);
      if (right-left < .01 || bottom-top < .01) {
        setError(true); setMessage('区域太小，请重新选择对角。'); return;
      }
      setRegion({ left, top, right, bottom });
      setFirst(undefined);
      return;
    }
    if (Math.hypot(point[0] - first[0], point[1] - first[1]) < .01) {
      setError(true); setMessage('两点太近，请重新选择终点。'); return;
    }
    setLine({ a: first, b: point, forward: line?.forward ?? true });
    setFirst(undefined);
  }
  const segment = size && line && {
    ax: line.a[0] * size[0], ay: line.a[1] * size[1], bx: line.b[0] * size[0], by: line.b[1] * size[1],
  };
  const arrow = segment && line && (() => {
    const { ax, ay, bx, by } = segment;
    const factor = (line.forward ? 1 : -1) * Math.min(...size!) * .12 / Math.hypot(bx-ax, by-ay);
    return { x: (ax+bx)/2, y: (ay+by)/2, dx: (by-ay)*factor, dy: (ax-bx)*factor };
  })();

  return <>
    <button type="button" aria-haspopup="dialog" disabled={disabled} onClick={() => void open()}>
      <MoveUpRight aria-hidden="true"/>计数设置
    </button>
    <dialog ref={dialog} className="direction-dialog" aria-labelledby={`${marker}-title`}
      onCancel={event => { if (busy) event.preventDefault(); }} onClose={() => { setFrame(undefined); setSize(undefined); }}>
      <header><h3 id={`${marker}-title`}>{recording ? '录像计数设置' : '计数设置'}</h3><button type="button" disabled={busy} onClick={() => dialog.current?.close()}>关闭</button></header>
      <div className="count-modes" role="group" aria-label="设置项目">
        {(['line', 'region'] as const).map(option => <button type="button" key={option} aria-pressed={mode === option} disabled={busy} onClick={() => {
          setMode(option); setFirst(undefined); setMessage(''); setError(false);
        }}>{option === 'line' ? '方向设置' : '计数区域'}</button>)}
      </div>
      {mode === 'line'
        ? <p>{frame ? '点两处画出计数线。只统计沿箭头穿越线段的人次；设置区域后，穿线两侧也须在区域内。' : recording ? '等待录像画面出现后即可画线。' : '请先连接摄像头，待实时画面出现后再打开设置画线。'}</p>
        : <p>{frame ? '点矩形的两个对角。只有检测框底边中心落在区域内（含边界），才纳入总人流量统计。' : recording ? '等待录像画面出现后即可划区域。' : '请先连接摄像头，待实时画面出现后再打开设置画区域。'}<br/>{region ? '已划定区域。' : '未划定区域，按全画面统计。'}</p>}
      {frame && <div className="direction-preview">
        <img src={frame} alt="用于计数设置的视频画面" draggable={false} onLoad={event => setSize([event.currentTarget.naturalWidth, event.currentTarget.naturalHeight])}/>
        {size && <svg aria-label={mode === 'line' ? '计数线绘制区' : '计数区域绘制区'} data-testid="direction-canvas" viewBox={`0 0 ${size.join(' ')}`} onClick={event => {
          const r = event.currentTarget.getBoundingClientRect();
          mark([Math.max(0, Math.min(1, (event.clientX-r.left)/r.width)), Math.max(0, Math.min(1, (event.clientY-r.top)/r.height))]);
        }}>
          <defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10Z" fill="currentColor"/></marker></defs>
          {region && <rect className="count-region" x={region.left*size[0]} y={region.top*size[1]}
            width={(region.right-region.left)*size[0]} height={(region.bottom-region.top)*size[1]} vectorEffect="non-scaling-stroke"/>}
          {segment && <line x1={segment.ax} y1={segment.ay} x2={segment.bx} y2={segment.by} vectorEffect="non-scaling-stroke"/>}
          {arrow && <line x1={arrow.x} y1={arrow.y} x2={arrow.x+arrow.dx} y2={arrow.y+arrow.dy} markerEnd={`url(#${marker})`} vectorEffect="non-scaling-stroke"/>}
          {first && <circle cx={first[0]*size[0]} cy={first[1]*size[1]} r={Math.min(...size)*.014} fill="currentColor"/>}
        </svg>}
      </div>}
      <p role={error ? 'alert' : 'status'}>{message || (first ? (mode === 'line' ? '请选择终点。' : '请选择另一处对角。') : applies)}</p>
      <footer>
        {mode === 'line' ? <>
        <button type="button" disabled={busy || !loaded || !line || Boolean(first)} onClick={() => {
          setLine(current => current && { ...current, forward: !current.forward }); setMessage(''); setError(false);
        }}>反转方向</button>
        <button type="button" disabled={busy || !loaded || (!line && !first)} onClick={() => {
          setLine(null); setFirst(undefined); setMessage(''); setError(false);
        }}>清除计数线</button>
        </> : <button type="button" disabled={busy || !loaded || (!region && !first)} onClick={() => {
          setRegion(null); setFirst(undefined); setMessage(''); setError(false);
        }}>清除计数区域</button>}
        <button type="button" className="direction-save" disabled={busy || !loaded || Boolean(first)} onClick={() => void save()}>保存</button>
      </footer>
    </dialog>
  </>;
}