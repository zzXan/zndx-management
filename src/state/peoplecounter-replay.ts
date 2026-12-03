import { useEffect } from 'react';
import { create } from 'zustand';
import type { VideoAnalysisView } from '../../electron/peoplecounter-replay.js';
import { validateDashboard, type DashboardSnapshot } from '../services/dashboard-gateway.mjs';

type Command = 'startCamera' | 'choose' | 'stop' | 'reset';
type VideoState = {
  view: Omit<VideoAnalysisView, 'snapshot' | 'cameraSnapshot'> | null;
  snapshot: DashboardSnapshot | null;
  pending: boolean;
  disconnected: boolean;
};

const pollIntervalMs = 300;
export const useVideoStore = create<VideoState>(() => ({ view: null, snapshot: null, pending: false, disconnected: false }));

export function videoIsActive(phase: VideoAnalysisView['phase'] | undefined) {
  return phase === 'starting' || phase === 'running' || phase === 'reconnecting' || phase === 'stopping';
}

export function acceptVideo({ snapshot: replaySnapshot, cameraSnapshot, ...view }: VideoAnalysisView) {
  const snapshot = (view.mode === 'replay' ? replaySnapshot : undefined) ?? cameraSnapshot;
  useVideoStore.setState(previous => {
    if (previous.view && view.revision < previous.view.revision) return previous;
    if (previous.view?.revision === view.revision) return previous.disconnected ? { disconnected: false } : previous;
    const last = previous.snapshot;
    // Preview frames need not recreate charts if the day's hourly counts are unchanged.
    const unchanged = last && snapshot && last.source === snapshot.source &&
      last.offline?.date === ('offline' in snapshot ? snapshot.offline.date : undefined) &&
      last.camera?.date === ('camera' in snapshot ? snapshot.camera.date : undefined) &&
      last.trend.length === snapshot.trend.length && last.trend.every((point, index) => point.total === snapshot.trend[index].total);
    return { view, snapshot: snapshot ? (unchanged ? last : validateDashboard(snapshot)) : null, disconnected: false };
  });
}

export function useVideoConnection() {
  const active = useVideoStore(state => videoIsActive(state.view?.phase));
  useEffect(() => {
    const bridge = window.buildingDesktop?.peopleCounter;
    if (!bridge) return;
    let disposed = false;
    let timer: number | undefined;
    async function read() {
      try {
        const view = await bridge?.read();
        if (!disposed && view) acceptVideo(view);
      } catch {
        if (!disposed) useVideoStore.setState({ disconnected: true });
      }
      if (!disposed && (active || useVideoStore.getState().disconnected)) timer = window.setTimeout(read, pollIntervalMs);
    }
    void read();
    return () => { disposed = true; window.clearTimeout(timer); };
  }, [active]);
}

export async function controlVideo(command: Command) {
  const bridge = window.buildingDesktop?.peopleCounter;
  if (!bridge || useVideoStore.getState().pending) return;
  useVideoStore.setState({ pending: true });
  try { acceptVideo(await bridge[command]()); }
  catch { useVideoStore.setState({ disconnected: true }); }
  finally { useVideoStore.setState({ pending: false }); }
}
