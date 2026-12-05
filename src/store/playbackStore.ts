import { create } from 'zustand';
import {
  DeviceHapticCapabilities,
  HapticErrorCode,
  PlaybackDiagnosticsEntry,
  PlaybackPriority,
  PlaybackSource,
  PlaybackStatus,
} from '@/types/haptics';

const MAX_DIAGNOSTIC_ENTRIES = 30;

interface PlaybackState {
  status: PlaybackStatus;
  activePatternId: string | null;
  activeRequestId: number | null;
  activeOwnerId: string | null;
  activeSource: PlaybackSource | null;
  lastOutcomePatternId: string | null;
  lastOutcomeOwnerId: string | null;
  activeSegmentIndex: number | null;
  activePriority: PlaybackPriority | null;
  queuedCount: number;
  statusMessage: string | null;
  lastErrorCode: HapticErrorCode | null;
  lastAdaptationNote: string | null;
  capabilities: DeviceHapticCapabilities | null;
  diagnostics: PlaybackDiagnosticsEntry[];
  setCapabilities: (caps: DeviceHapticCapabilities) => void;
  setPlaybackState: (
    patch: Partial<
      Omit<
        PlaybackState,
        'setCapabilities' | 'setPlaybackState' | 'appendDiagnostic' | 'clearDiagnostics' | 'resetPlayback'
      >
    >
  ) => void;
  appendDiagnostic: (entry: PlaybackDiagnosticsEntry) => void;
  clearDiagnostics: () => void;
  resetPlayback: () => void;
}

export const usePlaybackStore = create<PlaybackState>((set) => ({
  status: 'idle',
  activePatternId: null,
  activeRequestId: null,
  activeOwnerId: null,
  activeSource: null,
  lastOutcomePatternId: null,
  lastOutcomeOwnerId: null,
  activeSegmentIndex: null,
  activePriority: null,
  queuedCount: 0,
  statusMessage: null,
  lastErrorCode: null,
  lastAdaptationNote: null,
  capabilities: null,
  diagnostics: [],
  setCapabilities: (capabilities) => set({ capabilities }),
  setPlaybackState: (patch) => set(patch),
  appendDiagnostic: (entry) =>
    set((state) => ({
      diagnostics: [...state.diagnostics.slice(-(MAX_DIAGNOSTIC_ENTRIES - 1)), entry],
    })),
  clearDiagnostics: () => set({ diagnostics: [] }),
  resetPlayback: () =>
    set({
      status: 'idle',
      activePatternId: null,
      activeRequestId: null,
      activeOwnerId: null,
      activeSource: null,
      lastOutcomePatternId: null,
      lastOutcomeOwnerId: null,
      activeSegmentIndex: null,
      activePriority: null,
      queuedCount: 0,
      statusMessage: null,
      lastErrorCode: null,
      lastAdaptationNote: null,
    }),
}));
