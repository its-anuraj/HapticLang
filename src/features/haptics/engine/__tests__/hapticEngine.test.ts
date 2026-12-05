import { STANDARD_SIGNALS } from '@/features/haptics/codebook/signals';
import { getPatternTimingSignature } from '@/features/haptics/engine/encoder';
import {
  adaptSegmentsForDevice,
  composeNavigationSignal,
  encodeStandardSignal,
  isQuietHoursBlocked,
  resolvePriorityTransition,
} from '@/features/haptics/engine/hapticEngine';
import { OFFICIAL_PATTERNS } from '@/constants/patterns';
import { PLAYBACK_PRIORITY, STANDARD_SIGNAL_IDS } from '@/types/haptics';

describe('Centralized Haptic Engine (Phase 1)', () => {
  it('encodes all 21 standardized signals with strictly unique timing signatures', () => {
    const signatures = new Map<string, string>();

    for (const id of STANDARD_SIGNAL_IDS) {
      const pattern = encodeStandardSignal(id);
      expect(pattern.playable).toBe(true);
      expect(pattern.pulseCount).toBeGreaterThan(0);
      expect(pattern.totalDurationMs).toBeGreaterThanOrEqual(200);
      expect(pattern.accessibleDescription.length).toBeGreaterThan(10);

      const sig = getPatternTimingSignature(pattern);
      const prev = signatures.get(sig);
      if (prev) {
        throw new Error(`Collision between ${prev} and ${id}: ${sig}`);
      }
      signatures.set(sig, id);
    }

    expect(signatures.size).toBe(STANDARD_SIGNAL_IDS.length);
  });

  it('distinguishes navigation timing bands so "Turn left in 200m" differs from "Turn left now"', () => {
    const leftUpcoming = composeNavigationSignal({
      action: 'LEFT',
      timingBand: 'upcoming',
      distanceLabel: '200 m',
    });
    const leftNow = composeNavigationSignal({
      action: 'LEFT',
      timingBand: 'immediate',
      distanceLabel: 'now',
    });
    const straightFar = composeNavigationSignal({
      action: 'STRAIGHT',
      timingBand: 'far',
      distanceLabel: '1 km',
    });
    const rightNow = composeNavigationSignal({
      action: 'RIGHT',
      timingBand: 'immediate',
      distanceLabel: 'now',
    });

    const sigs = new Set([
      getPatternTimingSignature(leftUpcoming),
      getPatternTimingSignature(leftNow),
      getPatternTimingSignature(straightFar),
      getPatternTimingSignature(rightNow),
    ]);
    expect(sigs.size).toBe(4);
    expect(leftNow.priority).toBe(PLAYBACK_PRIORITY.URGENT_NAVIGATION);
    expect(leftUpcoming.priority).toBe(PLAYBACK_PRIORITY.NAVIGATION_CALL);
  });

  it('keeps expanded official pattern library completely collision-free', () => {
    const sigs = new Set(OFFICIAL_PATTERNS.map((p) => getPatternTimingSignature(p)));
    expect(sigs.size).toBe(OFFICIAL_PATTERNS.length);
  });

  it('adapts speed, repetition, and amplitude honestly based on device hardware capability', () => {
    const base = STANDARD_SIGNALS.LEFT.segments;

    const withAmp = adaptSegmentsForDevice(base, {
      strength: 0.5,
      speed: 'slow',
      repeatCount: 2,
      capabilities: {
        platform: 'android',
        hasVibrator: true,
        hasAmplitudeControl: true,
        supportsWaveform: true,
        sdkInt: 34,
        nativeModuleAvailable: true,
      },
    });
    expect(withAmp.amplitudeApplied).toBe(true);
    expect(withAmp.segments.length).toBe(base.length * 2 + 1);
    expect(withAmp.segments[0].durationMs).toBeGreaterThan(base[0].durationMs);
    expect(withAmp.segments[0].amplitude).toBe(Math.round(base[0].amplitude * 0.5));

    const timingOnly = adaptSegmentsForDevice(base, {
      strength: 0.5,
      speed: 'fast',
      repeatCount: 1,
      capabilities: {
        platform: 'android',
        hasVibrator: true,
        hasAmplitudeControl: false,
        supportsWaveform: true,
        sdkInt: 29,
        nativeModuleAvailable: true,
      },
    });
    expect(timingOnly.amplitudeApplied).toBe(false);
    expect(timingOnly.segments[0].amplitude).toBe(base[0].amplitude);
    expect(timingOnly.segments[0].durationMs).toBeLessThan(base[0].durationMs);
  });

  it('enforces Quiet Hours across overnight windows while letting emergencies bypass', () => {
    const midnight = new Date(2026, 0, 1, 23, 30, 0);
    const noon = new Date(2026, 0, 1, 12, 0, 0);

    expect(
      isQuietHoursBlocked({
        now: midnight,
        quietHoursEnabled: true,
        startHour: 22,
        endHour: 7,
        emergencyOverrideQuietHours: true,
        isEmergency: false,
        source: 'notification',
      })
    ).toBe(true);

    expect(
      isQuietHoursBlocked({
        now: midnight,
        quietHoursEnabled: true,
        startHour: 22,
        endHour: 7,
        emergencyOverrideQuietHours: true,
        isEmergency: true,
        source: 'notification',
      })
    ).toBe(false);

    expect(
      isQuietHoursBlocked({
        now: noon,
        quietHoursEnabled: true,
        startHour: 22,
        endHour: 7,
        emergencyOverrideQuietHours: true,
        isEmergency: false,
        source: 'notification',
      })
    ).toBe(false);
  });

  it('prioritizes emergency interruption over active cues and queues lower notifications', () => {
    expect(
      resolvePriorityTransition({
        isCurrentlyPlaying: true,
        activePriority: PLAYBACK_PRIORITY.NAVIGATION_CALL,
        incomingPriority: PLAYBACK_PRIORITY.EMERGENCY,
        source: 'notification',
      })
    ).toBe('interrupt_and_play');

    expect(
      resolvePriorityTransition({
        isCurrentlyPlaying: true,
        activePriority: PLAYBACK_PRIORITY.NAVIGATION_CALL,
        incomingPriority: PLAYBACK_PRIORITY.GENERAL,
        source: 'notification',
      })
    ).toBe('queue');

    expect(
      resolvePriorityTransition({
        isCurrentlyPlaying: true,
        activePriority: PLAYBACK_PRIORITY.EMERGENCY,
        incomingPriority: PLAYBACK_PRIORITY.GENERAL,
        source: 'user',
      })
    ).toBe('interrupt_and_play');
  });
});
