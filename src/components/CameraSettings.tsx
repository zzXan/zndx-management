import { useRef, useState, type FormEvent } from 'react';
import { Settings2 } from 'lucide-react';
import { acceptVideo } from '../state/peoplecounter-replay';

export function CameraSettings({ disabled }: { disabled: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [address, setAddress] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [hasPassword, setHasPassword] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState(false);
  const api = window.buildingDesktop?.peopleCounter;

  async function open() {
    if (!api) return;
    setAddress(''); setUsername(''); setPassword(''); setHasPassword(false); setLegacy(false);
    setNote(''); setError(false); setReady(false); setBusy(true);
    dialog.current?.showModal();
    try {
      const saved = await api.readCameraSettings();
      setAddress(saved.address); setUsername(saved.username); setHasPassword(saved.hasPassword); setLegacy(saved.legacy); setReady(true);
    } catch { setError(true); setNote('无法读取监控设置。'); }
    finally { setBusy(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!api || !ready || busy) return;
    setBusy(true); setError(false); setNote('');
    try {
      const result = await api.saveCameraSettings({ address, username, password });
      acceptVideo(result.view);
      setHasPassword((await api.readCameraSettings()).hasPassword);
      setPassword(''); setLegacy(false);
      setNote(result.persistent ? '已保存，点击「连接监控」生效。' : '系统密钥服务不可用，仅本次运行有效。点击「连接监控」生效。');
    } catch { setError(true); setNote('保存失败。请检查 RTSP/RTSPS 地址、账号及本机存储。'); }
    finally { setBusy(false); }
  }

  return <>
    <button type="button" disabled={disabled || !api} aria-haspopup="dialog" onClick={() => void open()}><Settings2 aria-hidden="true"/>监控设置</button>
    <dialog ref={dialog} className="direction-dialog camera-dialog" aria-labelledby="camera-dialog-title"
      onCancel={event => { if (busy) event.preventDefault(); }} onClose={() => setPassword('')}>
      <form onSubmit={save} autoComplete="off">
        <header><h3 id="camera-dialog-title">监控连接设置</h3><button type="button" disabled={busy} onClick={() => dialog.current?.close()}>关闭</button></header>
        <p>支持 RTSP / RTSPS。地址中不要填写账号或密码。</p>
        {legacy && <p>当前使用本机配置文件；在此保存后将优先使用新设置。</p>}
        <div className="camera-fields">
          <label>监控地址<input autoFocus required type="text" spellCheck={false} maxLength={2048} disabled={!ready || busy} placeholder="rtsp://摄像头地址:554/视频路径" value={address} onChange={event => setAddress(event.target.value)}/></label>
          <label>账号<input type="text" maxLength={256} disabled={!ready || busy} value={username} onChange={event => setUsername(event.target.value)}/></label>
          <label>密码<input type="password" autoComplete="new-password" maxLength={512} disabled={!ready || busy} placeholder={hasPassword ? '地址和账号不变时，留空保留已保存密码' : '没有密码时可留空'} value={password} onChange={event => setPassword(event.target.value)}/></label>
        </div>
        <p role={error ? 'alert' : 'status'}>{note || '密码不会回显。'}</p>
        <footer><button className="direction-save" type="submit" disabled={!ready || busy}>保存设置</button></footer>
      </form>
    </dialog>
  </>;
}
