import { heatmapDrawing } from '../data/heatmap-drawing.mjs';
export function HeatmapPanel() {
  return <div className="heatmap-demo" role="img" aria-label="演示区域热力图，非真实楼层或人流">
    <svg viewBox="0 0 340 240">
      <defs>
        <radialGradient id="heat"><stop stopColor="#fc4337"/><stop offset=".2" stopColor="#ffa72d"/><stop offset=".4" stopColor="#d0df3f"/><stop offset=".62" stopColor="#2dc7a5"/><stop offset="1" stopColor="#1467b4" stopOpacity="0"/></radialGradient>
        <pattern id="floor-grid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" fill="none" stroke="#467ca8" strokeOpacity=".3" strokeWidth=".6"/></pattern>
        <clipPath id="floor-clip"><path d={heatmapDrawing.outline}/></clipPath>
      </defs>
      <g clipPath="url(#floor-clip)">
        <path d={heatmapDrawing.outline} fill="#144d89"/>
        {heatmapDrawing.hotspots.map((spot,index)=><ellipse key={index} cx={spot.x} cy={spot.y} rx={spot.rx} ry={spot.ry} fill="url(#heat)"/>)}
        <rect width="340" height="240" fill="url(#floor-grid)"/>
        <g fill="#163d65" stroke="#6995b5" strokeWidth="1"><rect x="123" y="185" width="16" height="17"/><rect x="150" y="185" width="16" height="17"/><rect x="177" y="185" width="16" height="17"/><rect x="206" y="185" width="16" height="17"/></g>
      </g>
      <path d={heatmapDrawing.outline} fill="none" stroke="#86acc6" strokeWidth="2"/>
      <path d={heatmapDrawing.walls} fill="none" stroke="#86acc6" strokeWidth="1.5" strokeOpacity=".8"/>
    </svg>
    <div className="heat-legend"><span>低</span><i/><span>高</span></div>
    <span>演示热力分布 · 非真实楼层</span>
  </div>;
}
