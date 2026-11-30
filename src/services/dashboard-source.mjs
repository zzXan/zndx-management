import { createDashboardGateway } from './dashboard-gateway.mjs';

export const dashboardGateway = createDashboardGateway({
  async read(signal) {
    if (window.buildingDesktop || window.location.protocol === 'file:') {
      // A missing or failing desktop bridge is an error, never a demo fallback.
      if (!window.buildingDesktop) throw new Error('Desktop bridge unavailable');
      return window.buildingDesktop.readDashboard();
    }
    const { demoDashboard } = await import('../data/demo-dashboard.mjs');
    signal.throwIfAborted();
    return demoDashboard;
  },
});
