import { createStore } from 'zustand/vanilla';

/**
 * @typedef {import('../services/dashboard-gateway.mjs').DashboardSnapshot} Snapshot
 * @typedef {{snapshot: Snapshot|null, status: 'loading'|'ready'|'stale'|'error', message: string, refresh:()=>Promise<void>}} Feed
 * @param {ReturnType<typeof import('../services/dashboard-gateway.mjs').createDashboardGateway>} gateway
 */
export function createDashboardFeed(gateway) {
  let generation = 0;
  /** @type {AbortController|undefined} */
  let active;
  return createStore(/** @type {import('zustand/vanilla').StateCreator<Feed>} */ (set => ({
    snapshot: null,
    status: 'loading',
    message: '',
    async refresh() {
      const current = ++generation;
      const previous = active;
      const controller = new AbortController();
      active = controller;
      previous?.abort();
      set({ status: 'loading', message: '' });
      const result = await gateway.load(controller.signal);
      if (current !== generation) return;
      active = undefined;
      if (result.data) set({ snapshot: result.data, status: 'ready', message: '' });
      else set(state => ({ status: state.snapshot ? 'stale' : 'error', message: result.error?.message ?? '数据读取失败' }));
    },
  })));
}
