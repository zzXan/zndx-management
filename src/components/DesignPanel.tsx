import type { CSSProperties } from 'react';
import { referenceGeometry } from '../design/layout.mjs';
import { MetricCard } from './MetricCard';
import { PanelContent } from './PanelContent';
import { PanelHeading } from './PanelHeading';
interface Props { id: string; title: string; tone: string; bounds: number[] }
export function DesignPanel({ id, title, tone, bounds }: Props) {
  const [x,y,width,height] = bounds;
  const sx = referenceGeometry.canvasWidth / referenceGeometry.width;
  const sy = referenceGeometry.canvasHeight / referenceGeometry.height;
  const style = { left: x*sx, top: y*sy, width: width*sx, height: height*sy } satisfies CSSProperties;
  return <section className={`design-panel tone-${tone}`} data-testid={`panel-${id}`} style={style} aria-label={title}>
    {['online','total','peak','entries'].includes(id) ? <MetricCard id={id} title={title}/> : <><PanelHeading id={id} title={title}/><div className="panel-body"><PanelContent id={id}/></div></>}
  </section>;
}
