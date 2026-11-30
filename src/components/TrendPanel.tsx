import { useMemo } from 'react';
import { useDashboardSnapshot } from '../state/use-dashboard-feed';
import { Chart } from './Chart';
import { trendOption } from '../data/chart-options';
import { useDashboardState } from '../state/dashboard';
export function TrendPanel() {
  const snapshot = useDashboardSnapshot();
  const option = useMemo(() => trendOption(snapshot), [snapshot]);
  const range = useDashboardState(state=>state.trendRange);
  if (snapshot.offline || snapshot.camera) {
    if (range !== 'today') return <div className="trend-empty" role="status"><strong>暂无历史数据</strong><span>{range==='week'?'近7天':'近30天'}尚未接入历史统计</span></div>;
    return <Chart label="人流趋势" option={option}/>;
  }
  if (range !== 'today') return <div className="trend-empty" role="status"><strong>暂无历史数据</strong><span>{range==='week'?'近7天':'近30天'}尚未接入历史统计</span><small>当前仅提供今日演示曲线，不以零值替代缺失记录</small></div>;
  return <Chart label="演示人流趋势" option={option}/>;
}
