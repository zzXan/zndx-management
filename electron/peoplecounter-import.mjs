const header = 'date,granularity,hour,confirmed_estimated_visitors,status';
const hourLabel = (/** @type {number} */ hour) => `${String(hour).padStart(2, '0')}:00`;
const format = (/** @type {number} */ n) => n.toLocaleString('en-US');

/** Parse the fixed, aggregate-only PeopleCounter interchange format. @param {string} csv */
export function parsePeopleCounterCsv(csv) {
  const fail = () => { throw new Error('PeopleCounter 聚合 CSV 格式或汇总不一致'); };
  if (csv.length > 256 * 1024) return fail();
  const [columns, ...lines] = csv.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  if (columns !== header) return fail();
  /** @type {Map<string,{total?: number|null, hours: Map<string,number|null>}>} */
  const days = new Map();
  for (const line of lines) {
    const [date, grain, hour, value, status, extra] = line.split(',');
    if (extra !== undefined || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail();
    const ms = Date.parse(date);
    if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) return fail();
    const count = status === '未采集' && value === '' ? null : Number(value);
    if (count !== null && (status !== '有记录' || !/^\d+$/.test(value) || !Number.isSafeInteger(count))) return fail();
    const day = days.get(date) ?? {total: undefined, hours: new Map()};
    days.set(date, day);
    if (grain === 'day' && hour === '' && day.total === undefined) day.total = count;
    else if (grain === 'hour' && /^([01]\d|2[0-3]):00$/.test(hour) && !day.hours.has(hour)) day.hours.set(hour, count);
    else return fail();
  }
  for (const day of days.values()) {
    const observed = [...day.hours.values()].filter(n => n !== null);
    if (day.hours.size !== 24 || day.total !== (observed.length ? observed.reduce((a,b) => a+b, 0) : null)) return fail();
  }
  const date = [...days].filter(([, day]) => day.total !== null).map(([key]) => key).sort().at(-1);
  if (!date) return fail();
  const day = days.get(date);
  if (!day || day.total == null) return fail();
  const hours = Array.from({length:24}, (_, h) => day.hours.get(hourLabel(h)) ?? null);
  return buildPeopleCounterSnapshot(date, day.total, hours);
}

/** Map validated aggregates to the dashboard. @param {string} date @param {number|null} total @param {(number|null)[]} hours @param {'replay'|'camera'} [kind] */
export function buildPeopleCounterSnapshot(date, total, hours, kind) {
  const trend = hours.map((value, h) => ({time:hourLabel(h),total:value,entry:null,exit:null}));
  const observed = trend.filter(row => row.total !== null);
  const peak = observed.length ? observed.reduce((best, row) => (row.total ?? -1) > (best.total ?? -1) ? row : best) : undefined;
  const distribution = [0, 6, 12, 18].map(start => {
    const values = trend.slice(start,start+6).flatMap(row => row.total === null ? [] : [row.total]);
    return {label:`${start}-${start+6}时`,value:values.length ? values.reduce((a,b)=>a+b,0) : null,observed:values.length};
  });
  return {
    ...(kind === 'camera'
      ? { source: /** @type {const} */ ('live'), camera: { date, observedHours: observed.length } }
      : { source: /** @type {const} */ ('offline'), offline: { date, observedHours: observed.length, ...(kind ? { kind } : {}) } }),
    metrics:[
      {id:'online',value:'—',delta:'',color:'#278bff'},
      {id:'total',value:total === null ? '—' : format(total),delta:'',color:'#20d7ad'},
      {id:'peak',value: peak?.total ? `${peak.time} - ${hourLabel(Number(peak.time.slice(0,2))+1)}` : '—',delta:'',color:'#8582ff'},
      {id:'entries',value:'—',delta:'',color:'#ffad45'},
    ], trend, distribution, regions:[], alerts:[],
  };
}
