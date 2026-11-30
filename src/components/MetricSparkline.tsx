const demoBars = [7,10,14,12,17,22,18,28,32,24,19,15,11,8];
const demoPath = 'M0 31L12 27 24 30 36 22 48 24 60 12 72 19 84 9 96 16 108 6 120 12 132 3 144 9 156 1 168 5 180 0';

type Props = { bars: boolean; color: string; samples?: (number|null)[] };

export function MetricSparkline({ bars, color, samples }: Props) {
  const points = samples?.flatMap((value, index) => value === null ? [] : [{value, index}]);
  const max = Math.max(1, ...(points ?? []).map(point=>point.value));
  const step = samples?.length ? 180 / samples.length : 0;
  const x = (index: number) => (index + 0.5) * step;
  const y = (value: number) => 33 - 30 * value / max;
  let path = '';
  let previous = -2;
  for (const point of points ?? []) {
    path += `${previous + 1 === point.index ? 'L' : 'M'}${x(point.index)} ${y(point.value)} `;
    previous = point.index;
  }

  return <svg className="sparkline" viewBox="0 0 180 35" aria-hidden="true">
    {points === undefined ? (
      bars ? demoBars.map((height,i)=><rect key={i} x={i*13} y={35-height} width="7" height={height} fill={color}/>) : <path d={demoPath}/>
    ) : !points.length ? (
      <line x1="0" y1="27" x2="180" y2="27"/>
    ) : bars ? (
      points.map(({index,value})=><rect key={index} x={x(index)-step*0.32} y={y(value)} width={step*0.64} height={33-y(value)} fill={color}/>)
    ) : <>
      <path d={path}/>
      {points.map(({index,value}, i) => points[i-1]?.index !== index-1 && points[i+1]?.index !== index+1
        ? <circle key={index} cx={x(index)} cy={y(value)} r="1.6"/> : null)}
    </>}
  </svg>;
}
