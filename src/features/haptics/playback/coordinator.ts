import * as Haptics from 'expo-haptics';
import {
  adaptSegmentsForDevice,
  encodeStandardSignal,
  isQuietHoursBlocked,
  resolvePriorityTransition,
  toEnginePatternDescriptor,
} from '@/features/haptics/engine/hapticEngine';
import {
  probeDeviceHapticCapabilities,
  stopHardwarePattern,
  triggerHardwarePattern,
} from '@/services/haptics/driver';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';
import {
  HapticEnginePattern,
  HapticPattern,
  HapticSegment,
  PLAYBACK_PRIORITY,
  PlaybackPriority,
  PlaybackRequestOptions,
  StandardSignalId,
} from '@/types/haptics';

interface QueuedPlaybackRequest {
  patternId: string;
  segments: HapticSegment[];
  priority: PlaybackPriority;
  options: PlaybackRequestOptions;
}

const MAX_PENDING_QUEUE = 5;

let activeTimers: ReturnType<typeof setTimeout>[] = [];
let playbackRunId = 0;
let pendingQueue: QueuedPlaybackRequest[] = [];

function clearScheduledTimers(): void {
  for (const t of activeTimers) {
    clearTimeout(t);
  }
  activeTimers = [];
}

function enqueueSorted(item: QueuedPlaybackRequest): void {
  // Replace duplicate pending entry for same patternId so queue stays fresh
  pendingQueue = pendingQueue.filter((q) => q.patternId !== item.patternId);
  pendingQueue.push(item);
  pendingQueue.sort((a, b) => b.priority - a.priority);
  if (pendingQueue.length > MAX_PENDING_QUEUE) {
    pendingQueue = pendingQueue.slice(0, MAX_PENDING_QUEUE);
  }
  usePlaybackStore.getState().setPlaybackState({ queuedCount: pendingQueue.length });
}

export function refreshHardwareCapabilities() {
  const caps = probeDeviceHapticCapabilities();
  usePlaybackStore.getState().setCapabilities(caps);
  return caps;
}

export function getQueuedPlaybackCount(): number {
  return pendingQueue.length;
}

export function stopPlayback(reason: 'stopped' | 'idle' = 'stopped'): void {
  playbackRunId += 1;
  clearScheduledTimers();
  pendingQueue = [];
  stopHardwarePattern();
  const prev = usePlaybackStore.getState();
  usePlaybackStore.getState().setPlaybackState({
    status: prev.status === 'playing' ? reason : 'idle',
    activeSegmentIndex: null,
    activePriority: null,
    queuedCount: 0,
    statusMessage: prev.status === 'playing' && reason === 'stopped' ? 'Playback stopped.' : null,
  });
}

async function startPlaybackNow(
  patternId: string,
  segments: HapticSegment[],
  priority: PlaybackPriority,
  options: PlaybackRequestOptions
): Promise<boolean> {
  const prefs = usePreferencesStore.getState();
  const store = usePlaybackStore.getState();

  const capabilities = store.capabilities ?? refreshHardwareCapabilities();

  const isEmergency =
    Boolean(options.isEmergency) || priority >= PLAYBACK_PRIORITY.EMERGENCY;

  if (
    isQuietHoursBlocked({
      quietHoursEnabled: prefs.quietHoursEnabled,
      startHour: prefs.quietHoursStartHour,
      endHour: prefs.quietHoursEndHour,
      emergencyOverrideQuietHours: prefs.emergencyOverrideQuietHours,
      isEmergency,
      source: options.source ?? 'user',
      bypassQuietHours: options.bypassQuietHours,
    })
  ) {
    store.setPlaybackState({
      status: 'idle',
      activePatternId: patternId,
      activeSegmentIndex: null,
      activePriority: null,
      statusMessage: 'Quiet Hours active — non-emergency haptic muted.',
    });
    return false;
  }

  playbackRunId += 1;
  const currentRunId = playbackRunId;
  clearScheduledTimers();
  stopHardwarePattern();

  const speed = options.speed ?? prefs.patternSpeed;
  const repeatCount = options.repeatCount ?? prefs.defaultRepetition;

  if (!prefs.vibrationEnabled) {
    const visualOnly = adaptSegmentsForDevice(segments, {
      strength: 1,
      speed,
      repeatCount,
      capabilities,
    });
    store.setPlaybackState({
      status: 'unsupported',
      activePatternId: patternId,
      activeSegmentIndex: null,
      activePriority: priority,
      statusMessage: 'Vibration is turned off in Settings. Visual timeline preview played.',
      lastAdaptationNote: 'Vibration muted by user setting.',
    });
    runVisualOnlyTimeline(currentRunId, patternId, visualOnly.segments);
    return false;
  }

  if (segments.length === 0 || !segments.some((s) => s.type === 'pulse')) {
    store.setPlaybackState({
      status: 'unsupported',
      activePatternId: patternId,
      activeSegmentIndex: null,
      activePriority: null,
      statusMessage: 'No playable pulse segments in this pattern.',
    });
    return false;
  }

  const adapted = adaptSegmentsForDevice(segments, {
    strength: prefs.vibrationStrength,
    speed,
    repeatCount,
    capabilities,
  });

  const adaptationNote = !capabilities.hasAmplitudeControl
    ? 'Played with timing-based pulses (this device does not expose intensity scaling).'
    : speed !== 'normal'
      ? `Adapted to ${speed} pace.`
      : null;

  const result = await triggerHardwarePattern(adapted.segments);
  if (currentRunId !== playbackRunId) {
    return false;
  }

  if (!result.started) {
    store.setPlaybackState({
      status: result.unsupported ? 'unsupported' : 'error',
      activePatternId: patternId,
      activeSegmentIndex: null,
      activePriority: null,
      lastAdaptationNote: adaptationNote,
      statusMessage:
        result.error ?? 'This device may not support the selected vibration effect.',
    });
    return false;
  }

  store.setPlaybackState({
    status: 'playing',
    activePatternId: patternId,
    activeSegmentIndex: 0,
    activePriority: priority,
    queuedCount: pendingQueue.length,
    lastAdaptationNote: adaptationNote,
    statusMessage: isEmergency ? 'Playing emergency tactile alert...' : 'Playing tactile pattern...',
  });

  if (options.soundFeedback ?? prefs.soundFeedbackEnabled) {
    try {
      await Haptics.selectionAsync();
    } catch {
      // Optional confirmation feedback
    }
  }

  scheduleSegmentTimeline(currentRunId, adapted.segments, true);
  return true;
}

export async function playHapticSegments(
  patternId: string,
  segments: HapticSegment[],
  options: PlaybackRequestOptions = {}
): Promise<boolean> {
  const store = usePlaybackStore.getState();
  const source = options.source ?? 'user';
  const priority =
    options.priority ??
    (options.isEmergency ? PLAYBACK_PRIORITY.EMERGENCY : PLAYBACK_PRIORITY.GENERAL);

  const decision = resolvePriorityTransition({
    isCurrentlyPlaying: store.status === 'playing',
    activePriority: store.activePriority,
    incomingPriority: priority,
    source,
  });

  if (decision === 'queue') {
    enqueueSorted({ patternId, segments, priority, options });
    store.setPlaybackState({
      statusMessage: 'Queued behind an active priority signal.',
    });
    return false;
  }

  // Interactive user action clears stale background queue so UI playback reflects intent cleanly
  if (source === 'user' || source === 'learning') {
    pendingQueue = [];
  }

  return startPlaybackNow(patternId, segments, priority, options);
}

export async function playHapticPattern(
  pattern: HapticPattern,
  options: PlaybackRequestOptions = {}
): Promise<boolean> {
  if (!pattern.playable) {
    usePlaybackStore.getState().setPlaybackState({
      status: 'unsupported',
      activePatternId: pattern.patternId,
      activeSegmentIndex: null,
      activePriority: null,
      statusMessage: pattern.description,
    });
    return false;
  }

  const descriptor = toEnginePatternDescriptor(pattern);
  return playHapticSegments(descriptor.patternId, descriptor.segments, {
    priority: options.priority ?? descriptor.priority,
    isEmergency: options.isEmergency ?? descriptor.urgency === 'critical',
    ...options,
  });
}

export async function playEnginePattern(
  pattern: HapticEnginePattern,
  options: PlaybackRequestOptions = {}
): Promise<boolean> {
  if (!pattern.playable) {
    usePlaybackStore.getState().setPlaybackState({
      status: 'unsupported',
      activePatternId: pattern.patternId,
      activeSegmentIndex: null,
      activePriority: null,
      statusMessage: pattern.description,
    });
    return false;
  }

  return playHapticSegments(pattern.patternId, pattern.segments, {
    priority: options.priority ?? pattern.priority,
    repeatCount: options.repeatCount ?? pattern.repetition,
    isEmergency: options.isEmergency ?? pattern.urgency === 'critical',
    ...options,
  });
}

export async function playStandardSignal(
  signalId: StandardSignalId,
  options: PlaybackRequestOptions = {}
): Promise<boolean> {
  const pattern = encodeStandardSignal(signalId);
  return playEnginePattern(pattern, options);
}

function drainNextQueuedPlayback(): void {
  const next = pendingQueue.shift();
  usePlaybackStore.getState().setPlaybackState({ queuedCount: pendingQueue.length });
  if (!next) return;
  void startPlaybackNow(next.patternId, next.segments, next.priority, next.options);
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
      activePriority: null,
      statusMessage: markCompleted
        ? 'Pattern played successfully.'
        : 'Visual preview completed (vibration disabled in Settings).',
    });
    if (markCompleted && pendingQueue.length > 0) {
      drainNextQueuedPlayback();
    }
  }, elapsed + 30);

  activeTimers.push(endTimer);
}

function runVisualOnlyTimeline(
  runId: number,
  patternId: string,
  segments: HapticSegment[]
): void {
  usePlaybackStore.getState().setPlaybackState({
    activePatternId: patternId,
    activeSegmentIndex: 0,
  });
  scheduleSegmentTimeline(runId, segments, false);
}
