import { create } from 'zustand';
import { DeviceHapticCapabilities, PlaybackStatus } from '@/types/haptics';

interface PlaybackState {
  status: PlaybackStatus;
  activePatternId: string | null;
  activeSegmentIndex: number | null;
  statusMessage: string | null;
  capabilities: DeviceHapticCapabilities | null;
  setCapabilities: (caps: DeviceHapticCapabilities) => void;
  setPlaybackState: (patch: Partial<Omit<PlaybackState, 'setCapabilities' | 'setPlaybackState' | 'resetPlayback'>>) => void;
  resetPlayback: () => void;
}

export const usePlaybackStore = create<PlaybackState>((set) => ({
  status: 'idle',
  activePatternId: null,
  activeSegmentIndex: null,
  statusMessage: null,
  capabilities: null,
  setCapabilities: (capabilities) => set({ capabilities }),
  setPlaybackState: (patch) => set(patch),
  resetPlayback: () =>
    set({
      status: 'idle',
      activePatternId: null,
      activeSegmentIndex: null,
      statusMessage: null,
    }),
}));
