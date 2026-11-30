import { useId, useRef, useState } from 'react';
import { MoveUpRight } from 'lucide-react';
import type { DirectionLine, Point } from '../../electron/direction-settings.mjs';
import { useVideoStore } from '../state/peoplecounter-replay';

export function DirectionSettings() {
  const dialog = useRef<HTMLDialogElement>(null);
  const marker = useId();
  const [frame, setFrame] = useState<string>();
  const [size, setSize] = useState<Point>();
  const [line, setLine] = useState<DirectionLine | null>(null);
  const [first, setFirst] = useState<Point>();
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  async function open() {
    const { view, disconnected } = useVideoStore.getState();
    setFrame(!disconnected && view?.mode === 'camera' ? view.preview : undefined);
    setSize(undefined);
    setLine(null);
    setFirst(undefined);
    setMessage('');
    setError(false);
    setLoaded(false);
    dialog.current?.showModal();
    const api = window.buildingDesktop?.peopleCounter;
    if (!api || !view?.cameraConfigured) return;
    setBusy(true);
    try { setLine(await api.readDirection()); setLoaded(true); }
    catch { setError(true); setMessage('无法读取方向计数设置，请检查本机摄像头配置。'); }
    finally { setBusy(false); }
  }

  async function save() {
    const api = window.buildingDesktop?.peopleCounter;
    if (!api || busy || !loaded || first) return;
    setBusy(true);
    setMessage('');
    setError(false);
    try { await api.saveDirection(line); setMessage('已保存。下次启动监控时生效。'); }
    catch { setError(true); setMessage('保存失败，请检查配置和写入权限。'); }
    finally { setBusy(false); }
  }

  function mark(point: Point) {
    if (!loaded || busy) return;
    setMessage(''); setError(false);
    if (!first) { setFirst(point); return; }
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
    <button type="button" className="panel-more panel-link direction-entry" aria-haspopup="dialog" onClick={() => void open()}>
      <MoveUpRight aria-hidden="true"/>方向计数
    </button>
    <dialog ref={dialog} className="direction-dialog" aria-labelledby={`${marker}-title`}
      onCancel={event => { if (busy) event.preventDefault(); }} onClose={() => { setFrame(undefined); setSize(undefined); }}>
      <header><h3 id={`${marker}-title`}>方向计数设置</h3><button type="button" disabled={busy} onClick={() => dialog.current?.close()}>关闭</button></header>
      <p>{frame ? '在当前捕获画面上点两处画出计数线。只统计沿箭头方向穿越线段的人次。' : '请先连接摄像头，待实时画面出现后再打开设置画线。'}</p>
      {frame && <div className="direction-preview">
        <img src={frame} alt="用于画线的监控画面" draggable={false} onLoad={event => setSize([event.currentTarget.naturalWidth, event.currentTarget.naturalHeight])}/>
        {size && <svg aria-label="计数线绘制区" data-testid="direction-canvas" viewBox={`0 0 ${size.join(' ')}`} onClick={event => {
          const r = event.currentTarget.getBoundingClientRect();
          mark([Math.max(0, Math.min(1, (event.clientX-r.left)/r.width)), Math.max(0, Math.min(1, (event.clientY-r.top)/r.height))]);
        }}>
          <defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10Z" fill="currentColor"/></marker></defs>
          {segment && <line x1={segment.ax} y1={segment.ay} x2={segment.bx} y2={segment.by} vectorEffect="non-scaling-stroke"/>}
          {arrow && <line x1={arrow.x} y1={arrow.y} x2={arrow.x+arrow.dx} y2={arrow.y+arrow.dy} markerEnd={`url(#${marker})`} vectorEffect="non-scaling-stroke"/>}
          {first && <circle cx={first[0]*size[0]} cy={first[1]*size[1]} r={Math.min(...size)*.014} fill="currentColor"/>}
        </svg>}
      </div>}
      <p role={error ? 'alert' : 'status'}>{message || (first ? '请选择终点。' : '保存后，下次启动监控时生效。')}</p>
      <footer>
        <button type="button" disabled={busy || !loaded || !line || Boolean(first)} onClick={() => {
          setLine(current => current && { ...current, forward: !current.forward }); setMessage(''); setError(false);
        }}>反转方向</button>
        <button type="button" disabled={busy || !loaded || (!line && !first)} onClick={() => {
          setLine(null); setFirst(undefined); setMessage(''); setError(false);
        }}>清除计数线</button>
        <button type="button" className="direction-save" disabled={busy || !loaded || Boolean(first)} onClick={() => void save()}>保存</button>
      </footer>
    </dialog>
  </>;
}
