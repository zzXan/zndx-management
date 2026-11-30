import { create } from 'zustand';
export type TrendRange = 'today' | 'week' | 'month';
interface DashboardState {
  alertHistory: boolean;
  setAlertHistory: (enabled: boolean) => void;
  trendRange: TrendRange;
  setTrendRange: (range: TrendRange) => void;
}
export const useDashboardState = create<DashboardState>((set) => ({
  alertHistory: false,
  setAlertHistory: (alertHistory) => set({ alertHistory }),
  trendRange: 'today',
  setTrendRange: (trendRange) => set({ trendRange }),
}));
