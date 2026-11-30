import test from 'node:test';
import assert from 'node:assert/strict';
test('顶栏日期时间使用本地日历字段且带星期', async () => {
  const { formatHeaderClock } = await import('../src/design/header-clock.mjs');
  assert.deepEqual(formatHeaderClock(new Date(2026,10,16,20,52,36)), { dateTime:'2026-11-16 20:52:36', weekday:'星期一' });
});
