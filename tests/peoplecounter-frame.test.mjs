import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReplayFrame } from '../electron/peoplecounter-frame.mjs';
import { createDashboardReport } from '../src/services/export.mjs';
import { validateDashboard } from '../src/services/dashboard-gateway.mjs';
import { buildPeopleCounterSnapshot } from '../electron/peoplecounter-import.mjs';

const frame = {
  date: '2026-11-26', hours: [0, 2, ...Array(22).fill(null)], total: 2,
  jpeg: Buffer.from([0xff, 0xd8, 0xff, 0x01, 0xff, 0xd9]).toString('base64'),
};

test('实时预览统计与录像来源区分，不能当作全楼在场', () => {
  const { snapshot } = parseReplayFrame(JSON.stringify(frame), 'camera');
  assert.equal(snapshot.source, 'live');
  assert.equal(snapshot.offline, undefined);
  assert.deepEqual(snapshot.camera, { date: frame.date, observedHours: 2 });
  assert.deepEqual(validateDashboard(snapshot), snapshot);
  assert.equal(snapshot.metrics.find(metric => metric.id === 'online').value, '—');
  assert.match(createDashboardReport(snapshot).disclaimer, /实时监控.*本次.*估算/);
});

test('监控等待首帧时留下空值，而不是生成演示统计或零人', () => {
  const blank = validateDashboard(buildPeopleCounterSnapshot(frame.date, null, Array(24).fill(null), 'camera'));
  assert.equal(blank.camera.observedHours, 0);
  assert.ok(blank.metrics.every(metric => metric.value === '—'));
  assert.ok(blank.trend.every(point => point.total === null));
  assert.throws(() => validateDashboard({ ...blank, source: 'demo' }));
});

test('录像聚合保留零值和缺失，排除无关身份字段', () => {
  const { snapshot, preview } = parseReplayFrame(JSON.stringify({ ...frame, identities: [1], sourcePath: 'private' }));
  assert.equal(snapshot.offline.kind, 'replay');
  assert.deepEqual(snapshot.trend.slice(0, 3).map(row => row.total), [0, 2, null]);
  assert.equal(snapshot.metrics.find(metric => metric.id === 'total').value, '2');
  assert.equal(snapshot.metrics.find(metric => metric.id === 'peak').value, '01:00 - 02:00');
  assert.ok(preview.startsWith('data:image/jpeg;base64,'));
  assert.ok(!JSON.stringify(snapshot).includes('identities'));
  assert.ok(!JSON.stringify(snapshot).includes('private'));
});

test('录像聚合拒绝畸形日期、统计与预览', () => {
  for (const patch of [
    { date: '2026-11-31' }, { total: 3 }, { hours: Array(24).fill(null), total: 0 },
    { hours: [-1, 3, ...Array(22).fill(null)] }, { jpeg: 'data:text/html;base64,QQ==' },
    { jpeg: Buffer.alloc(520 * 1024).toString('base64') },
  ]) assert.throws(() => parseReplayFrame(JSON.stringify({ ...frame, ...patch })));
});

test('报表标注录像分析而非现场计数，不包含预览', () => {
  const { snapshot } = parseReplayFrame(JSON.stringify(frame));
  const report = createDashboardReport(snapshot);
  assert.equal(report.offline.kind, 'replay');
  assert.match(report.disclaimer, /录像分析.*分析电脑.*非.*实时/);
  assert.ok(!JSON.stringify(report).includes(frame.jpeg));
});
