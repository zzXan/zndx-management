import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDashboard } from '../src/data/demo-dashboard.mjs';
test('接入入口返回隔离快照，不允许调用方修改源数据',async()=>{
 const {createDashboardGateway}=await import('../src/services/dashboard-gateway.mjs');
 const gateway=createDashboardGateway({read:async()=>demoDashboard});
 const result=await gateway.load();
 assert.equal(result.ok,true);
 result.data.regions[0].count=0;
 assert.equal(demoDashboard.regions[0].count,892);
});
test('拒绝畸形数据并返回具名错误，不静默回退演示',async()=>{
 const {createDashboardGateway}=await import('../src/services/dashboard-gateway.mjs');
 for(const mutate of [d=>d.regions[0].count=-1,d=>d.trend[0].total=null,d=>d.metrics.pop(),d=>d.source='unknown',d=>d.alerts[0].severity='critical']) {
  const data=structuredClone(demoDashboard); mutate(data);
  const result=await createDashboardGateway({read:async()=>data}).load();
  assert.equal(result.ok,false); assert.equal(result.error.code,'INVALID_DATA'); assert.ok(result.error.message.length>0);
  assert.equal('data' in result,false);
 }
});
test('源失败明确返回错误且不泄漏内部异常文本',async()=>{
 const {createDashboardGateway}=await import('../src/services/dashboard-gateway.mjs');
 const result=await createDashboardGateway({read:async()=>{throw Error('secret');}}).load();
 assert.deepEqual(result,{ok:false,error:{code:'SOURCE_UNAVAILABLE',message:'数据源读取失败'}});
});

test('无响应的数据源超时退出并收到取消信号', {timeout: 1000}, async () => {
 const { createDashboardGateway } = await import('../src/services/dashboard-gateway.mjs');
 let signal;
 const gateway = createDashboardGateway({read: s => { signal = s; return new Promise(() => {}); }}, {timeoutMs: 25});
 const result = await gateway.load();
 assert.equal(result.ok, false);
 assert.equal(result.error.code, 'SOURCE_TIMEOUT');
 assert.equal(signal?.aborted, true);
});
