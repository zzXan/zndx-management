import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePeopleCounterCsv } from '../electron/peoplecounter-import.mjs';

const header = 'date,granularity,hour,confirmed_estimated_visitors,status';
function csv(total = 7) {
  return [header, `2026-11-26,day,,${total},有记录`, ...Array.from({length:24}, (_, h) => `2026-11-26,hour,${String(h).padStart(2,'0')}:00,${h === 8 ? '7,有记录' : h === 9 ? '0,有记录' : ',未采集'}`)].join('\r\n');
}

test('导入已确认聚合数据，区分观察为零和缺少记录', () => {
  const data = parsePeopleCounterCsv('\uFEFF' + csv());
  assert.equal(data.source, 'offline');
  assert.equal(data.offline.date, '2026-11-26');
  assert.equal(data.offline.observedHours, 2);
  assert.equal(data.metrics.find(x => x.id === 'total').value, '7');
  assert.equal(data.metrics.find(x => x.id === 'peak').value, '08:00 - 09:00');
  assert.equal(data.trend[9].total, 0);
  assert.equal(data.trend[10].total, null);
  assert.equal(data.trend[8].entry, null);
  assert.equal(data.distribution[2].value, null);
  assert.deepEqual(data.regions, []);
});

test('拒绝日小时不一致、重复时段与无效日期', () => {
  assert.throws(() => parsePeopleCounterCsv(csv(8)));
  assert.throws(() => parsePeopleCounterCsv(csv().replace('09:00,0','08:00,0')));
  assert.throws(() => parsePeopleCounterCsv(csv().replaceAll('2026-11-26','2026-11-31')));
});
