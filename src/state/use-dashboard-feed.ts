import { useStore } from 'zustand';
import { dashboardGateway } from '../services/dashboard-source.mjs';
import { createDashboardFeed } from './dashboard-feed.mjs';
import { useVideoStore } from './peoplecounter-replay';

const feed = createDashboardFeed(dashboardGateway);
export const refreshDashboard = () => feed.getState().refresh();
export const useDashboardFeed = () => useStore(feed);
export function useDashboardSnapshot() {
  const baseSnapshot = useStore(feed, state => state.snapshot);
  const snapshot = useVideoStore(state => state.snapshot) ?? baseSnapshot;
  if (!snapshot) throw new Error('Dashboard snapshot is not loaded');
  return snapshot;
}
