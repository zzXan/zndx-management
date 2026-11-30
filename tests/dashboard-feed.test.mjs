import test from 'node:test';
import assert from 'node:assert/strict';
import { createDashboardGateway } from '../src/services/dashboard-gateway.mjs';
import { demoDashboard } from '../src/data/demo-dashboard.mjs';

test('读取失败不显示演示替代数据，重试后发布已校验快照', async () => {
  const { createDashboardFeed } = await import('../src/state/dashboard-feed.mjs');
  let available = false;
  const feed = createDashboardFeed(createDashboardGateway({ read: async () => {
    if (!available) throw Error('not available');
    return demoDashboard;
  } }));
  assert.equal(feed.getState().snapshot, null);
  await feed.getState().refresh();
  assert.equal(feed.getState().status, 'error');
  assert.equal(feed.getState().snapshot, null);
  available = true;
  await feed.getState().refresh();
  assert.equal(feed.getState().status, 'ready');
  assert.equal(feed.getState().snapshot.regions[0].count, 892);
});

test('旧请求不能覆盖新快照；刷新失败时保留并标为旧数据', async () => {
  const { createDashboardFeed } = await import('../src/state/dashboard-feed.mjs');
  const requests = [];
  const feed = createDashboardFeed(createDashboardGateway({ read: () => new Promise(resolve => requests.push(resolve)) }));
  const first = feed.getState().refresh();
  const second = feed.getState().refresh();
  const newer = structuredClone(demoDashboard);
  newer.regions[0].count = 900;
  requests[1](newer);
  await second;
  requests[0](demoDashboard);
  await first;
  assert.equal(feed.getState().snapshot.regions[0].count, 900);
  const failure = feed.getState().refresh();
  requests[2](null);
  await failure;
  assert.equal(feed.getState().status, 'stale');
  assert.equal(feed.getState().snapshot.regions[0].count, 900);
});

test('新刷新取消上次读取，即使旧数据源不响应取消', async () => {
  const { createDashboardFeed } = await import('../src/state/dashboard-feed.mjs');
  const signals = [];
  const gateway = createDashboardGateway({ read: signal => {
    signals.push(signal);
    return signals.length === 1 ? new Promise(() => {}) : Promise.resolve(demoDashboard);
  } });
  const feed = createDashboardFeed(gateway);
  const old = feed.getState().refresh();
  await feed.getState().refresh();
  assert.equal(signals[0]?.aborted, true);
  await old;
  assert.equal(feed.getState().status, 'ready');
});
