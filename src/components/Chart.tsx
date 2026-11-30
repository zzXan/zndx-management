import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
export function Chart({ option, label }: { option: EChartsOption; label: string }) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!element.current) return;
    let disposed = false;
    const chart = echarts.init(element.current, undefined, { renderer: 'canvas' });
    void document.fonts.ready.then(() => {
      if (disposed) return;
      chart.setOption(option);
      if (label === '演示人流趋势') chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: 4 });
    });
    const observer = new ResizeObserver(() => chart.resize()); observer.observe(element.current);
    return () => { disposed = true; observer.disconnect(); chart.dispose(); };
  }, [option]);
  return <div className="echart" ref={element} role="img" aria-label={label}/>;
}
