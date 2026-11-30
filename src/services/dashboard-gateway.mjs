/** @typedef {{date:string,observedHours:number}} Observations */
/** @typedef {{source:'demo'|'live'|'offline',camera?:Observations,offline?:Observations & {kind?:'replay'},metrics:{id:string,value:string,delta:string,color:string}[],regions:{name:string,count:number,share:string,color:string}[],trend:{time:string,total:number|null,entry:number|null,exit:number|null}[],distribution:{label:string,value:number|null,observed?:number}[],alerts:{time:string,text:string,severity:'warning'|'info'}[]}} DashboardSnapshot */
/** @param {unknown} input @returns {DashboardSnapshot} */
export function validateDashboard(input) {
 const d=/** @type {DashboardSnapshot} */(input);
 const count=(/** @type {unknown} */ n)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
 const text=(/** @type {unknown} */ s)=>typeof s==='string'&&s.length<=500;
 const fail=()=>{throw new Error('数据不符合 DashboardSnapshot v1');};
 if(!d||!['demo','live','offline'].includes(d.source)) return fail();
 const observations = (/** @type {Observations|undefined} */ value) => Boolean(value && typeof value.date === 'string' &&
   /^\d{4}-\d{2}-\d{2}$/.test(value.date) && count(value.observedHours) && value.observedHours <= 24);
 const partial = d.source === 'offline' || Boolean(d.camera);
 const sample = (/** @type {unknown} */ n) => count(n) || (partial && n === null);
 if (d.source === 'offline' ? !observations(d.offline) || (d.offline?.kind !== undefined && d.offline.kind !== 'replay') : d.offline !== undefined) return fail();
 if (d.camera !== undefined && (d.source !== 'live' || !observations(d.camera))) return fail();
 if(!Array.isArray(d.metrics)||d.metrics.length!==4||!['online','total','peak','entries'].every(id=>d.metrics.filter(m=>m?.id===id).length===1)) return fail();
 if(!d.metrics.every(m=>text(m.value)&&text(m.delta)&&/^#[0-9a-f]{6}$/i.test(m.color))) return fail();
 if(!Array.isArray(d.regions)||!d.regions.every(r=>r&&text(r.name)&&count(r.count)&&/^\d+(\.\d+)?%$/.test(r.share)&&Number.parseFloat(r.share)<=100&&/^#[0-9a-f]{6}$/i.test(r.color))) return fail();
 if(!Array.isArray(d.trend)||!d.trend.every(r=>r&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)&&sample(r.total)&&sample(r.entry)&&sample(r.exit))) return fail();
 if(!Array.isArray(d.distribution)||!d.distribution.every(r=>r&&text(r.label)&&sample(r.value))) return fail();
 if(!Array.isArray(d.alerts)||!d.alerts.every(r=>r&&text(r.time)&&text(r.text)&&['warning','info'].includes(r.severity))) return fail();
 return structuredClone(d);
}
/**
 * @param {{read:(signal:AbortSignal)=>Promise<unknown>}} adapter
 * @param {{timeoutMs?:number}} options
 */
export function createDashboardGateway(adapter, { timeoutMs = 8000 } = {}) {
 return {
  /** @param {AbortSignal} [signal] */
  async load(signal) {
   const controller = new AbortController();
   const cancel = () => controller.abort();
   if (signal?.aborted) return {ok:false,error:{code:'SOURCE_CANCELLED',message:'已取消数据读取'}};
   signal?.addEventListener('abort', cancel, {once:true});
   let timedOut = false;
   const timer = setTimeout(() => { timedOut = true; cancel(); }, timeoutMs);
   const aborted = new Promise((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(new Error('Read aborted')), {once:true});
   });
   let input;
   try {
    // Stop waiting even if an adapter ignores its signal.
    input = await Promise.race([aborted, (async () => adapter.read(controller.signal))()]);
    if (controller.signal.aborted) throw new Error('Read aborted');
   } catch {
    if (timedOut) return {ok:false,error:{code:'SOURCE_TIMEOUT',message:'数据源响应超时，请重试'}};
    if (controller.signal.aborted) return {ok:false,error:{code:'SOURCE_CANCELLED',message:'已取消数据读取'}};
    return {ok:false,error:{code:'SOURCE_UNAVAILABLE',message:'数据源读取失败'}};
   } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
   }
   try { return {ok:true,data:validateDashboard(input)}; } catch { return {ok:false,error:{code:'INVALID_DATA',message:'数据不符合 DashboardSnapshot v1'}}; }
  },
 };
}
