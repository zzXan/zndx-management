import { Building2, LayoutDashboard, Car, Users, Contact, Settings, Sun, Moon, RefreshCw } from 'lucide-react';
const navigation = [ [LayoutDashboard,'综合概览'], [Car,'违停监控'], [Users,'人流分析'], [Contact,'访客管理'], [Settings,'系统设置'] ] as const;
import { useEffect, useState } from 'react';
import { formatHeaderClock } from '../design/header-clock.mjs';
import type { DashboardSnapshot } from '../services/dashboard-gateway.mjs';
type HeaderProps = { offline?: DashboardSnapshot['offline']; camera?: DashboardSnapshot['camera']; cameraRunning: boolean;
  canRefresh: boolean; refreshing: boolean; onRefresh: () => void };

export function SystemHeader({ offline, camera, cameraRunning, canRefresh, refreshing, onRefresh }: HeaderProps) {
  const [now,setNow] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()),1000); return () => clearInterval(timer); },[]);
  const clock = formatHeaderClock(now);
  const dataLabel = camera ? `● 监控统计 · ${camera.observedHours === 0 ? '待采集' : cameraRunning ? camera.date : '上次数据'}`
    : offline ? `● ${offline.kind === 'replay' ? '录像分析' : '离线快照'} · ${offline.date}` : '● 演示数据 · 视频未接入';
  const dataHint = camera ? '本次单路监控的到访估算，不是全楼在场或进出人次'
    : offline?.kind === 'replay' ? '按分析电脑的日期和时段统计，并非录像录制时间' : undefined;
  return <header className="system-header">
    <div className="startup-brand"><Building2 aria-hidden="true" /><div><h1>中南大楼智能综合系统</h1><p>Smart Building Integrated Platform</p></div></div>
    <nav className="top-navigation" aria-label="主导航">{navigation.map(([Icon,label]) => label==='人流分析' ? <span className="selected" aria-current="page" key={label}><Icon aria-hidden="true" />{label}</span> : <button type="button" disabled title={`${label}尚未开放`} key={label}><Icon aria-hidden="true" />{label}</button>)}</nav>
    <div className="system-meta"><div className="theme-symbols"><Sun/><Moon/></div><div className="clock-block"><time>{clock.dateTime} {clock.weekday}</time><div className="header-feed">
      {canRefresh && <button className="refresh-dashboard" type="button" aria-label="刷新看板数据" title="刷新看板数据" aria-disabled={refreshing} onClick={() => { if (!refreshing) onRefresh(); }}><RefreshCw aria-hidden="true"/></button>}
      <span className="demo-status" title={dataHint}>{dataLabel}</span>
    </div></div></div>
  </header>;
}
