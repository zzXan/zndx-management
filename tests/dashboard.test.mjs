import test from 'node:test';
import assert from 'node:assert/strict';
test('演示数据与UI分离且区域人数汇总一致', async () => {
  const { demoDashboard } = await import('../src/data/demo-dashboard.mjs');
  assert.equal(demoDashboard.source, 'demo');
  assert.equal(demoDashboard.regions.reduce((sum,r) => sum+r.count,0),2486);
  assert.equal(demoDashboard.distribution.length,4);
  assert.equal(demoDashboard.trend.length,7);
  const peak = demoDashboard.trend.reduce((best,row)=>row.total>best.total?row:best);
  assert.equal(peak.time,'14:00');
  for (const row of demoDashboard.trend) assert.equal(row.total,row.entry+row.exit);
});
