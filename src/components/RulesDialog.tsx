import { useEffect, useRef, useState } from 'react';
import { useDashboardSnapshot } from '../state/use-dashboard-feed';
import { defaultRules, ruleKey, validateRules, saveRules } from '../services/rules.mjs';
export function RulesDialog({onClose}:{onClose:()=>void}) {
  const dashboardSnapshot = useDashboardSnapshot();
 const lobby = dashboardSnapshot.regions.find(region => region.name === '大堂');
 const dialog=useRef<HTMLDialogElement>(null);
 const thresholdInput=useRef<HTMLInputElement>(null);
 const [enabled,setEnabled]=useState(false);
 const [threshold,setThreshold]=useState('800');
 const [message,setMessage]=useState('');
 const value = Number(threshold);
 const validThreshold = Number.isSafeInteger(value) && value >= 1 && value <= 1000000;
 useEffect(()=>{
  dialog.current?.showModal();
  thresholdInput.current?.focus();
  try { const raw=localStorage.getItem(ruleKey); if(raw){const r=validateRules(JSON.parse(raw));setEnabled(r.enabled);setThreshold(String(r.threshold));} }
  catch {setMessage('本地配置损坏或不可读取，已载入默认草稿；尚未覆盖保存');}
 },[]);
 const save=()=>{
  try {const r=validateRules({enabled,threshold:threshold.trim()===''?NaN:Number(threshold)});saveRules(localStorage,r);setMessage('已保存，仅用于本机演示预览，不会下发设备');}
  catch(e){setMessage(e instanceof DOMException?'本地保存失败，请检查存储权限；原配置未更新':e instanceof Error?e.message:'本地保存失败');}
 };
 return <dialog ref={dialog} className="rules-dialog" aria-labelledby="rules-title" onCancel={onClose}>
  <h2 id="rules-title">本地演示规则</h2>
  <p>仅预览区域人数阈值，不改变历史告警，不下发设备。</p>
  <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>启用本机阈值预览</label>
  <label>区域人数阈值<input ref={thresholdInput} type="number" min="1" max="1000000" step="1" value={threshold} onChange={e=>setThreshold(e.target.value)}/></label>
  <p>{lobby ? <>当前大堂演示人数 {lobby.count}：{enabled ? (validThreshold ? (lobby.count > value ? '超过阈值' : '未超过阈值') : '请输入有效阈值') : '预览已关闭'}</> : '暂无大堂演示人数'}</p>
  <p role="status">{message}</p>
  <div className="rule-actions"><button onClick={()=>{setEnabled(defaultRules.enabled);setThreshold(String(defaultRules.threshold));setMessage('已恢复默认草稿，点击保存后生效');}}>恢复默认</button><button onClick={save}>保存规则</button><button onClick={onClose}>关闭</button></div>
 </dialog>;
}
