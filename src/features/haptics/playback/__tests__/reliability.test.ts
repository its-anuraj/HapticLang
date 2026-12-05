import { Platform, Vibration } from 'react-native';
import { OFFICIAL_PATTERNS } from '@/constants/patterns';
import { STANDARD_SIGNALS } from '@/features/haptics/codebook/signals';
import { encodeSemanticMeaning } from '@/features/haptics/engine/encoder';
import { HapticValidationError, validatePatternSegments } from '@/features/haptics/engine/validator';
import {
  clearPlaybackDiagnostics,
  getPlaybackDiagnostics,
  playEnginePattern,
  playHapticPattern,
  playHapticSegments,
  playStandardSignal,
  refreshHardwareCapabilities,
  stopPlayback,
} from '@/features/haptics/playback/coordinator';
import { HAPTIC_CURRICULUM_LEVELS } from '@/features/learning/curriculum';
import {
  handleNotificationRemoved,
  resetNotificationProcessorState,
} from '@/features/notifications/processor';
import * as driver from '@/services/haptics/driver';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';
import { HapticSegment } from '@/types/haptics';
import * as nativeBridge from '../../../../../modules/haptic-waveform/src';

describe('Haptic Engine Reliability, Lifecycle, Isolation & Stress Suite', () => {
  const originalOs = Platform.OS;
  let vibrateSpy: jest.SpyInstance;
  let cancelSpy: jest.SpyInstance;

  const samplePatternA = encodeSemanticMeaning({
    eventType: 'navigation',
    direction: 'left',
    urgency: 'normal',
    distance: 'near',
  });

  const samplePatternB = encodeSemanticMeaning({
    eventType: 'warning',
    direction: 'right',
    urgency: 'high',
    distance: 'near',
  });

  beforeEach(() => {
    jest.useFakeTimers();
    Platform.OS = 'android';
    jest.clearAllMocks();
    resetNotificationProcessorState();
    stopPlayback('idle');
    usePlaybackStore.getState().resetPlayback();
    clearPlaybackDiagnostics();
    usePreferencesStore.setState({
      vibrationEnabled: true,
      vibrationStrength: 1.0,
      patternSpeed: 'normal',
      defaultRepetition: 1,
      quietHoursEnabled: false,
      emergencyOverrideQuietHours: true,
      soundFeedbackEnabled: false,
      speechFeedbackEnabled: false,
    });
    vibrateSpy = jest.spyOn(Vibration, 'vibrate').mockImplementation(jest.fn());
    cancelSpy = jest.spyOn(Vibration, 'cancel').mockImplementation(jest.fn());
    vibrateSpy.mockClear();
    cancelSpy.mockClear();
  });

  afterEach(() => {
    stopPlayback('idle');
    vibrateSpy.mockRestore();
    cancelSpy.mockRestore();
    jest.useRealTimers();
    Platform.OS = originalOs;
  });

  describe('Waveform Validation, Lifecycle Transitions & Error Recovery', () => {
    it('tracks complete lifecycle states idle -> validating -> playing -> completed', async () => {
      const observedStatuses: string[] = [];
      const unsub = usePlaybackStore.subscribe((state) => {
        if (observedStatuses[observedStatuses.length - 1] !== state.status) {
          observedStatuses.push(state.status);
        }
      });

      const ok = await playHapticPattern(samplePatternA, { ownerId: 'test_owner' });
      expect(ok).toBe(true);

      await jest.advanceTimersByTimeAsync(samplePatternA.totalDurationMs + 150);
      unsub();

      expect(observedStatuses).toContain('validating');
      expect(observedStatuses).toContain('playing');
      expect(observedStatuses[observedStatuses.length - 1]).toBe('completed');
      expect(usePlaybackStore.getState().activeOwnerId).toBeNull();
    });

    it('rejects empty, negative, NaN, and pause-only waveforms with INVALID_WAVEFORM without locking engine', async () => {
      const invalidInputs: HapticSegment[][] = [
        [],
        [{ type: 'pause', durationMs: 200, amplitude: 0 }],
        [{ type: 'pulse', durationMs: -50, amplitude: 200 }],
        [{ type: 'pulse', durationMs: Number.NaN, amplitude: 200 }],
        [{ type: 'pulse', durationMs: 120, amplitude: 0 }],
      ];

      for (const badSegments of invalidInputs) {
        const ok = await playHapticSegments('bad_wave', badSegments, { ownerId: 'bad_test' });
        expect(ok).toBe(false);
        expect(usePlaybackStore.getState().status).toBe('error');
        expect(usePlaybackStore.getState().lastErrorCode).toBe('INVALID_WAVEFORM');
      }

      // Immediately recovers for valid pattern
      const validOk = await playHapticPattern(samplePatternA, { ownerId: 'bad_test' });
      expect(validOk).toBe(true);
      expect(usePlaybackStore.getState().status).toBe('playing');
      expect(usePlaybackStore.getState().lastErrorCode).toBeNull();
    });

    it('reports VIBRATOR_UNAVAILABLE honestly when hardware lacks a vibrator motor', async () => {
      const availSpy = jest
        .spyOn(nativeBridge, 'isNativeHapticWaveformAvailable')
        .mockReturnValue(true);
      const capsSpy = jest.spyOn(nativeBridge, 'getNativeCapabilities').mockReturnValue({
        hasVibrator: false,
        hasAmplitudeControl: false,
        supportsWaveform: false,
        sdkInt: 34,
      });
      try {
        refreshHardwareCapabilities();

        const ok = await playHapticPattern(samplePatternA);
        expect(ok).toBe(false);
        expect(usePlaybackStore.getState().status).toBe('unsupported');
        expect(usePlaybackStore.getState().lastErrorCode).toBe('VIBRATOR_UNAVAILABLE');
      } finally {
        availSpy.mockRestore();
        capsSpy.mockRestore();
      }
    });

    it('avoids pre-vibrate cancel() binder HAL race when native HapticWaveform module handles API 26+ preemption', async () => {
      const playDetailedSpy = jest
        .spyOn(nativeBridge, 'playNativeWaveformDetailed')
        .mockReturnValue({ started: true, usedFallback: false, amplitudeControlUsed: true });
      const cancelNativeSpy = jest
        .spyOn(nativeBridge, 'cancelNativeWaveform')
        .mockReturnValue(true);
      const availSpy = jest
        .spyOn(nativeBridge, 'isNativeHapticWaveformAvailable')
        .mockReturnValue(true);
      const capsSpy = jest.spyOn(nativeBridge, 'getNativeCapabilities').mockReturnValue({
        hasVibrator: true,
        hasAmplitudeControl: true,
        supportsWaveform: true,
        sdkInt: 34,
      });
      try {
        refreshHardwareCapabilities();

        await playHapticPattern(samplePatternA);
        await playHapticPattern(samplePatternB);

        expect(playDetailedSpy).toHaveBeenCalledTimes(2);
        // Preempting A -> B on API 26+ relies on atomic Vibrator.vibrate without pre-cancel HAL race
        expect(cancelNativeSpy).not.toHaveBeenCalled();

        // Explicit stop still invokes cancelNativeWaveform once cleanly (without duplicate Vibration.cancel)
        stopPlayback('stopped');
        expect(cancelNativeSpy).toHaveBeenCalledTimes(1);
        expect(cancelSpy).not.toHaveBeenCalled();
      } finally {
        playDetailedSpy.mockRestore();
        cancelNativeSpy.mockRestore();
        availSpy.mockRestore();
        capsSpy.mockRestore();
      }
    });

    it('falls back to RN Vibration API if native waveform module throws at runtime', async () => {
      const availSpy = jest
        .spyOn(nativeBridge, 'isNativeHapticWaveformAvailable')
        .mockReturnValue(true);
      const capsSpy = jest.spyOn(nativeBridge, 'getNativeCapabilities').mockReturnValue({
        hasVibrator: true,
        hasAmplitudeControl: true,
        supportsWaveform: true,
        sdkInt: 33,
      });
      const playDetailedSpy = jest
        .spyOn(nativeBridge, 'playNativeWaveformDetailed')
        .mockReturnValue({
          started: false,
          errorCode: 'NATIVE_PLAYBACK_ERROR',
          errorMessage: 'Simulated HAL error',
        });
      try {
        refreshHardwareCapabilities();

        const ok = await playHapticPattern(samplePatternA);
        expect(ok).toBe(true);
        expect(vibrateSpy).toHaveBeenCalledTimes(1);
      } finally {
        availSpy.mockRestore();
        capsSpy.mockRestore();
        playDetailedSpy.mockRestore();
      }
    });

    it('logs privacy-safe diagnostics containing metadata only and no user message text', async () => {
      const secretText = 'Meet me at secret address 42B';
      await playHapticSegments('user_msg_1', STANDARD_SIGNALS.MESSAGE.segments, {
        source: 'user',
        ownerId: 'screen_translator_result',
      });
      const diags = getPlaybackDiagnostics();
      expect(diags.length).toBeGreaterThanOrEqual(1);
      const latest = diags[diags.length - 1];
      expect(latest.patternId).toBe('user_msg_1');
      expect(latest.source).toBe('user');
      expect(latest.validationResult).toBe('ok');
      expect(latest.startResult).toBe('started');
      expect(JSON.stringify(latest)).not.toContain(secretText);
    });
  });

  describe('Cross-Screen Ownership & Notification Isolation', () => {
    it('prevents blurred screen cleanup from stopping playback owned by another active screen', async () => {
      const started = await playEnginePattern(HAPTIC_CURRICULUM_LEVELS[0].lessons[0].primaryPattern, {
        source: 'learning',
        ownerId: 'screen_learn_level',
      });
      expect(started).toBe(true);
      expect(usePlaybackStore.getState().status).toBe('playing');

      // Previous screen (Library) blurs late and cleans up with its own ownerId
      const stoppedForeign = stopPlayback('idle', { ownerId: 'screen_pattern_library' });
      expect(stoppedForeign).toBe(false);
      expect(usePlaybackStore.getState().status).toBe('playing');
      expect(usePlaybackStore.getState().activeOwnerId).toBe('screen_learn_level');

      // Owning screen blurs -> stops cleanly
      const stoppedOwn = stopPlayback('idle', { ownerId: 'screen_learn_level' });
      expect(stoppedOwn).toBe(true);
      expect(usePlaybackStore.getState().status).toBe('idle');
    });

    it('prevents external notification dismissal from killing active user lessons or translator playback', async () => {
      await playHapticPattern(samplePatternA, {
        source: 'learning',
        ownerId: 'screen_learn_level',
      });
      expect(usePlaybackStore.getState().status).toBe('playing');

      await handleNotificationRemoved(
        {
          notificationKey: '0|com.whatsapp|99|null|100',
          packageName: 'com.whatsapp',
          category: 'call',
          removedAtMs: Date.now(),
        },
        { markDismissed: async () => undefined }
      );

      // Lesson playback remains intact
      expect(usePlaybackStore.getState().status).toBe('playing');
    });

    it('still stops active notification/navigation alerts when that alert notification is removed', async () => {
      await playStandardSignal('CALL', { source: 'notification' });
      expect(usePlaybackStore.getState().status).toBe('playing');

      await handleNotificationRemoved(
        {
          notificationKey: '0|com.android.dialer|1|null|100',
          packageName: 'com.android.dialer',
          category: 'call',
          removedAtMs: Date.now(),
        },
        { markDismissed: async () => undefined }
      );

      expect(usePlaybackStore.getState().status).toBe('stopped');
    });
  });

  describe('14 Stress & Regression Scenarios', () => {
    it('1. Start and complete a pattern 100 times sequentially with zero failures', async () => {
      for (let i = 0; i < 100; i += 1) {
        const ok = await playHapticPattern(samplePatternA, { ownerId: 'stress_100' });
        expect(ok).toBe(true);
        expect(usePlaybackStore.getState().status).toBe('playing');
        await jest.advanceTimersByTimeAsync(samplePatternA.totalDurationMs + 100);
        expect(usePlaybackStore.getState().status).toBe('completed');
      }
      expect(vibrateSpy).toHaveBeenCalledTimes(100);
    });

    it('2. Rapid 100 synchronous taps on Play button coalesce safely without race or crash', async () => {
      const results = await Promise.all(
        Array.from({ length: 100 }, () =>
          playHapticPattern(samplePatternA, { ownerId: 'rapid_tap', source: 'user' })
        )
      );

      const startedCount = results.filter(Boolean).length;
      expect(startedCount).toBe(1);
      expect(vibrateSpy).toHaveBeenCalledTimes(1);
      expect(usePlaybackStore.getState().status).toBe('playing');

      await jest.advanceTimersByTimeAsync(samplePatternA.totalDurationMs + 100);
      expect(usePlaybackStore.getState().status).toBe('completed');
    });

    it('3. Play -> Stop -> Play immediately', async () => {
      expect(await playHapticPattern(samplePatternA, { ownerId: 'play_stop_play' })).toBe(true);
      expect(usePlaybackStore.getState().status).toBe('playing');

      stopPlayback('stopped', { ownerId: 'play_stop_play' });
      expect(usePlaybackStore.getState().status).toBe('stopped');

      expect(await playHapticPattern(samplePatternA, { ownerId: 'play_stop_play' })).toBe(true);
      expect(usePlaybackStore.getState().status).toBe('playing');
    });

    it('4. Play pattern A -> immediately Play pattern B preempts cleanly with no timer bleed', async () => {
      await playHapticPattern(samplePatternA, { ownerId: 'switch_ab' });
      await playHapticPattern(samplePatternB, { ownerId: 'switch_ab' });

      expect(usePlaybackStore.getState().activePatternId).toBe(samplePatternB.patternId);
      expect(usePlaybackStore.getState().status).toBe('playing');

      // Advancing past A duration while B is still longer (or wait through B) keeps B consistent
      await jest.advanceTimersByTimeAsync(samplePatternB.totalDurationMs + 100);
      expect(usePlaybackStore.getState().status).toBe('completed');
      expect(usePlaybackStore.getState().activePatternId).toBe(samplePatternB.patternId);
    });

    it('5. Navigate away while vibration is playing stops owned screen safely', async () => {
      await playHapticSegments(OFFICIAL_PATTERNS[0].id, OFFICIAL_PATTERNS[0].segments, {
        ownerId: 'screen_pattern_detail',
      });
      await jest.advanceTimersByTimeAsync(120);
      expect(usePlaybackStore.getState().status).toBe('playing');

      // Screen unmounts/blurs mid-playback
      stopPlayback('idle', { ownerId: 'screen_pattern_detail' });
      expect(usePlaybackStore.getState().status).toBe('idle');
      expect(usePlaybackStore.getState().activePatternId).toBeNull();

      // Advance remaining old timer window — status must stay idle
      await jest.advanceTimersByTimeAsync(5000);
      expect(usePlaybackStore.getState().status).toBe('idle');
    });

    it('6. App goes to background, returns to foreground, and replays cleanly', async () => {
      await playHapticPattern(samplePatternA, {
        ownerId: 'screen_translator_result',
        source: 'user',
      });
      // Root AppState 'background' stop
      stopPlayback('stopped', { onlyIfSourceIn: ['user', 'learning'] });
      expect(usePlaybackStore.getState().status).toBe('stopped');

      // App returns to 'active'
      const caps = refreshHardwareCapabilities();
      expect(caps.hasVibrator).toBe(true);

      const replayed = await playHapticPattern(samplePatternA, {
        ownerId: 'screen_translator_result',
        source: 'user',
      });
      expect(replayed).toBe(true);
      expect(usePlaybackStore.getState().status).toBe('playing');
    });

    it('7 & 8 & 13. Recovers cleanly after invalid waveform AND simulated native exception', async () => {
      // Invalid waveform error
      const invalidOk = await playHapticSegments('corrupt', []);
      expect(invalidOk).toBe(false);
      expect(usePlaybackStore.getState().status).toBe('error');

      // Simulated native throw inside driver
      const triggerSpy = jest
        .spyOn(driver, 'triggerHardwarePattern')
        .mockRejectedValueOnce(new Error('Binder transaction failed'));
      const nativeThrowOk = await playHapticPattern(samplePatternA);
      expect(nativeThrowOk).toBe(false);
      expect(usePlaybackStore.getState().status).toBe('error');
      expect(usePlaybackStore.getState().lastErrorCode).toBe('NATIVE_PLAYBACK_ERROR');

      // Recovery on next call
      triggerSpy.mockRestore();
      const recoveredOk = await playHapticPattern(samplePatternB);
      expect(recoveredOk).toBe(true);
      expect(usePlaybackStore.getState().status).toBe('playing');
      expect(usePlaybackStore.getState().lastErrorCode).toBeNull();
    });

    it('9. Cancelling vibration mid-waveform clears remaining segment timers cleanly', async () => {
      await playStandardSignal('EMERGENCY', { source: 'user', ownerId: 'mid_cancel' });
      await jest.advanceTimersByTimeAsync(200);
      expect(usePlaybackStore.getState().status).toBe('playing');

      stopPlayback('stopped', { ownerId: 'mid_cancel' });
      expect(usePlaybackStore.getState().status).toBe('stopped');
      expect(usePlaybackStore.getState().activeSegmentIndex).toBeNull();

      await jest.advanceTimersByTimeAsync(10_000);
      expect(usePlaybackStore.getState().status).toBe('stopped');
      expect(usePlaybackStore.getState().activeSegmentIndex).toBeNull();
    });

    it('10 & 11. Repeating the same learning lesson and switching across multiple lessons reliably', async () => {
      const level1Lessons = HAPTIC_CURRICULUM_LEVELS[0].lessons;
      const lesson1 = level1Lessons[0];
      const lesson2 = level1Lessons[1];

      // Repeat lesson 1 normal -> slow -> normal
      expect(
        await playEnginePattern(lesson1.primaryPattern, {
          speed: 'normal',
          source: 'learning',
          ownerId: 'screen_learn_level',
        })
      ).toBe(true);
      expect(
        await playEnginePattern(lesson1.primaryPattern, {
          speed: 'slow',
          source: 'learning',
          ownerId: 'screen_learn_level',
        })
      ).toBe(true);
      expect(
        await playEnginePattern(lesson1.primaryPattern, {
          speed: 'normal',
          source: 'learning',
          ownerId: 'screen_learn_level',
        })
      ).toBe(true);

      // Switch to lesson 2 and optional contrast
      stopPlayback('idle', { ownerId: 'screen_learn_level' });
      expect(
        await playEnginePattern(lesson2.primaryPattern, {
          speed: 'normal',
          source: 'learning',
          ownerId: 'screen_learn_level',
        })
      ).toBe(true);
      expect(usePlaybackStore.getState().activePatternId).toBe(lesson2.primaryPattern.patternId);

      await jest.advanceTimersByTimeAsync(5000);
      expect(usePlaybackStore.getState().status).toBe('completed');
    });

    it('12 & 14. Translator <-> Library <-> Custom Editor <-> Learn transitions work 100% offline', async () => {
      const fetchSpy = jest.fn();
      const originalFetch = globalThis.fetch;
      globalThis.fetch = fetchSpy as unknown as typeof fetch;

      try {
        // 1. Translator generated pattern
        expect(
          await playHapticPattern(samplePatternA, {
            source: 'user',
            ownerId: 'screen_translator_result',
          })
        ).toBe(true);

        // Navigating forward / switching tabs while blur fires late
        stopPlayback('idle', { ownerId: 'screen_translator_result' });

        // 2. Pattern library item
        const libPattern = OFFICIAL_PATTERNS[2];
        expect(
          await playHapticSegments(libPattern.id, libPattern.segments, {
            source: 'user',
            ownerId: 'screen_pattern_library',
          })
        ).toBe(true);

        // 3. Custom pattern editor validation + playback
        const customSegments = validatePatternSegments([
          { type: 'pulse', durationMs: 140, amplitude: 210, label: 'Short' },
          { type: 'pause', durationMs: 100, amplitude: 0, label: 'Pause' },
          { type: 'pulse', durationMs: 360, amplitude: 230, label: 'Long' },
        ]);
        expect(
          await playHapticSegments('custom_editor_preview', customSegments, {
            source: 'user',
            ownerId: 'screen_custom_editor',
          })
        ).toBe(true);

        // Stale blur from pattern library must NOT interrupt custom editor preview
        expect(stopPlayback('idle', { ownerId: 'screen_pattern_library' })).toBe(false);
        expect(usePlaybackStore.getState().activePatternId).toBe('custom_editor_preview');

        // 4. Switch to Learning lesson
        const learnPattern = HAPTIC_CURRICULUM_LEVELS[0].lessons[0].primaryPattern;
        expect(
          await playEnginePattern(learnPattern, {
            source: 'learning',
            ownerId: 'screen_learn_level',
          })
        ).toBe(true);

        expect(() => validatePatternSegments([])).toThrow(HapticValidationError);
        expect(fetchSpy).not.toHaveBeenCalled();
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});
