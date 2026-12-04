import * as Haptics from 'expo-haptics';
import { scalePatternIntensity } from '@/features/haptics/engine/validator';
import {
  probeDeviceHapticCapabilities,
  stopHardwarePattern,
  triggerHardwarePattern,
} from '@/services/haptics/driver';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';
import { HapticPattern, HapticSegment } from '@/types/haptics';

let activeTimers: ReturnType<typeof setTimeout>[] = [];
let playbackRunId = 0;

function clearScheduledTimers(): void {
  for (const t of activeTimers) {
    clearTimeout(t);
  }
  activeTimers = [];
}

export function refreshHardwareCapabilities() {
  const caps = probeDeviceHapticCapabilities();
  usePlaybackStore.getState().setCapabilities(caps);
  return caps;
}

export function stopPlayback(reason: 'stopped' | 'idle' = 'stopped'): void {
  playbackRunId += 1;
  clearScheduledTimers();
  stopHardwarePattern();
  const prev = usePlaybackStore.getState();
  usePlaybackStore.getState().setPlaybackState({
    status: prev.status === 'playing' ? reason : 'idle',
    activeSegmentIndex: null,
    statusMessage: prev.status === 'playing' && reason === 'stopped' ? 'Playback stopped.' : null,
  });
}

export async function playHapticSegments(
  patternId: string,
  segments: HapticSegment[],
  options?: { soundFeedback?: boolean; repeatCount?: number }
): Promise<boolean> {
  const prefs = usePreferencesStore.getState();
  const store = usePlaybackStore.getState();

  // Prevent overlapping playback: cancel any previous run before starting new one
  playbackRunId += 1;
  const currentRunId = playbackRunId;
  clearScheduledTimers();
  stopHardwarePattern();

  if (!prefs.vibrationEnabled) {
    store.setPlaybackState({
      status: 'unsupported',
      activePatternId: patternId,
      activeSegmentIndex: null,
      statusMessage: 'Vibration is turned off in Settings. Visual timeline preview played.',
    });
    runVisualOnlyTimeline(currentRunId, patternId, segments, options?.repeatCount ?? 1);
    return false;
  }

  if (segments.length === 0 || !segments.some((s) => s.type === 'pulse')) {
    store.setPlaybackState({
      status: 'unsupported',
      activePatternId: patternId,
      activeSegmentIndex: null,
      statusMessage: 'No playable pulse segments in this pattern.',
    });
    return false;
  }

  const repeat = Math.max(1, Math.min(3, options?.repeatCount ?? 1));
  const expanded: HapticSegment[] = [];
  for (let i = 0; i < repeat; i += 1) {
    if (i > 0) {
      expanded.push({ type: 'pause', durationMs: 260, amplitude: 0, label: 'Pause' });
    }
    expanded.push(...segments);
  }

  const scaled = expanded.map((seg) =>
    seg.type === 'pulse'
      ? {
          ...seg,
          amplitude: Math.max(
            35,
            Math.min(255, Math.round(seg.amplitude * prefs.vibrationStrength))
          ),
        }
      : seg
  );

  const result = await triggerHardwarePattern(scaled);
  if (currentRunId !== playbackRunId) {
    return false;
  }

  if (!result.started) {
    store.setPlaybackState({
      status: result.unsupported ? 'unsupported' : 'error',
      activePatternId: patternId,
      activeSegmentIndex: null,
      statusMessage:
        result.error ?? 'This device may not support the selected vibration effect.',
    });
    return false;
  }

  store.setPlaybackState({
    status: 'playing',
    activePatternId: patternId,
    activeSegmentIndex: 0,
    statusMessage: 'Playing tactile pattern...',
  });

  if (options?.soundFeedback ?? prefs.soundFeedbackEnabled) {
    try {
      await Haptics.selectionAsync();
    } catch {
      // Optional feedback
    }
  }

  scheduleSegmentTimeline(currentRunId, scaled, true);
  return true;
}

export async function playHapticPattern(pattern: HapticPattern): Promise<boolean> {
  if (!pattern.playable) {
    usePlaybackStore.getState().setPlaybackState({
      status: 'unsupported',
      activePatternId: pattern.patternId,
      activeSegmentIndex: null,
      statusMessage: pattern.description,
    });
    return false;
  }

  const prefs = usePreferencesStore.getState();
  const scaled = scalePatternIntensity(pattern, prefs.vibrationStrength);
  return playHapticSegments(pattern.patternId, scaled.segments);
}

function scheduleSegmentTimeline(
  runId: number,
  segments: HapticSegment[],
  markCompleted: boolean
): void {
  let elapsed = 0;
  segments.forEach((seg, index) => {
    const t = setTimeout(() => {
      if (runId !== playbackRunId) return;
      usePlaybackStore.getState().setPlaybackState({
        activeSegmentIndex: index,
      });
    }, elapsed);
    activeTimers.push(t);
    elapsed += seg.durationMs;
  });

  const endTimer = setTimeout(() => {
    if (runId !== playbackRunId) return;
    usePlaybackStore.getState().setPlaybackState({
      status: markCompleted ? 'completed' : 'unsupported',
      activeSegmentIndex: null,
      statusMessage: markCompleted
        ? 'Pattern played successfully.'
        : 'Visual preview completed (vibration disabled in Settings).',
    });
  }, elapsed + 30);

  activeTimers.push(endTimer);
}

function runVisualOnlyTimeline(
  runId: number,
  patternId: string,
  segments: HapticSegment[],
  repeatCount: number
): void {
  const expanded: HapticSegment[] = [];
  for (let i = 0; i < repeatCount; i += 1) {
    if (i > 0) {
      expanded.push({ type: 'pause', durationMs: 260, amplitude: 0, label: 'Pause' });
    }
    expanded.push(...segments);
  }
  usePlaybackStore.getState().setPlaybackState({
    activePatternId: patternId,
    activeSegmentIndex: 0,
  });
  scheduleSegmentTimeline(runId, expanded, false);
}
