import * as Speech from 'expo-speech';
import { composeNavigationSignal } from '@/features/haptics/engine/hapticEngine';
import {
  NavigationStateTracker,
  parseNavigationInstruction,
} from '@/features/notifications/parser';
import {
  processIncomingNotification,
  resetNotificationProcessorState,
} from '@/features/notifications/processor';
import { NotificationEventRecord } from '@/schemas/notification';
import {
  executeVoiceNavigationCommand,
  getVoiceRecognitionAvailability,
  speakAccessible,
} from '@/services/voice/speechService';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';
import { HapticEnginePattern, PLAYBACK_PRIORITY } from '@/types/haptics';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(async () => undefined),
  isSpeakingAsync: jest.fn(async () => false),
}));

jest.mock('../../../../modules/haptic-notifications/src', () => {
  const actual = jest.requireActual('../../../../modules/haptic-notifications/src');
  return {
    ...actual,
    drainPendingNativeNotifications: jest.fn(async () => []),
    setNativeNotificationConfig: jest.fn(async () => ({
      supported: false,
      permissionGranted: false,
      serviceConnected: false,
      batteryOptimizationIgnored: false,
      monitoringEnabled: true,
      backgroundHapticsEnabled: true,
      emergencyPassThrough: true,
      monitoredPackages: [],
    })),
  };
});

describe('Phase 3 Deterministic Navigation Parser Safety & Accuracy', () => {
  it('blocks directional vibration on all negation forms including smart quotes', () => {
    const negatedPhrases = [
      'Do not turn left on 5th Ave',
      'Don’t go straight here',
      'Avoid turning right onto Maple St',
      'Never turn left at this junction',
      'No U-turn permitted ahead',
      'Cancel turn right',
    ];

    for (const phrase of negatedPhrases) {
      const parsed = parseNavigationInstruction(phrase);
      expect(parsed.negated).toBe(true);
      expect(parsed.action).toBeNull();
      expect(parsed.requiresFallback).toBe(true);
    }
  });

  it('distinguishes explicit route cancellation from directional negations', () => {
    const ended = parseNavigationInstruction('Navigation ended');
    expect(ended.negated).toBe(false);
    expect(ended.action).toBe('NAV_CANCELLED');
    expect(ended.requiresFallback).toBe(false);

    const cancelled = parseNavigationInstruction('Route cancelled by user');
    expect(cancelled.negated).toBe(false);
    expect(cancelled.action).toBe('NAV_CANCELLED');
  });

  it('handles temporal "right now" without colliding with RIGHT turn direction', () => {
    const parsed = parseNavigationInstruction('Turn left right now');
    expect(parsed.ambiguous).toBe(false);
    expect(parsed.requiresFallback).toBe(false);
    expect(parsed.action).toBe('LEFT');
    expect(parsed.timingBand).toBe('immediate');
    expect(parsed.distanceLabel).toBe('now');
  });

  it('ignores transit stop nouns like "bus stop" when evaluating STOP hazard triggers', () => {
    const nearBusStop = parseNavigationInstruction('Turn left near Central Bus Stop in 150 m');
    expect(nearBusStop.action).toBe('LEFT');
    expect(nearBusStop.timingBand).toBe('upcoming');

    const redLight = parseNavigationInstruction('Red light ahead — stop now');
    expect(redLight.action).toBe('STOP');
    expect(redLight.timingBand).toBe('immediate');
  });

  it('extracts metric and imperial units and generates distinct distance-bound waveforms', () => {
    const left200m = parseNavigationInstruction('Turn left in 200 meters');
    expect(left200m.action).toBe('LEFT');
    expect(left200m.timingBand).toBe('upcoming');
    expect(left200m.distanceMeters).toBe(200);
    expect(left200m.distanceLabel).toBe('200 m');

    const leftNow = parseNavigationInstruction('Turn left now');
    expect(leftNow.action).toBe('LEFT');
    expect(leftNow.timingBand).toBe('immediate');
    expect(leftNow.distanceLabel).toBe('now');

    const straight1km = parseNavigationInstruction('Continue straight for 1 kilometer');
    expect(straight1km.action).toBe('STRAIGHT');
    expect(straight1km.timingBand).toBe('far');
    expect(straight1km.distanceMeters).toBe(1000);
    expect(straight1km.distanceLabel).toBe('1 km');

    const keepRight150ft = parseNavigationInstruction('Keep right in 150 feet');
    expect(keepRight150ft.action).toBe('KEEP_RIGHT');
    expect(keepRight150ft.timingBand).toBe('immediate');

    const keepLeftHalfMile = parseNavigationInstruction('Keep left in 0.5 miles');
    expect(keepLeftHalfMile.action).toBe('KEEP_LEFT');
    expect(keepLeftHalfMile.timingBand).toBe('far');

    const patUpcoming = composeNavigationSignal({
      action: 'LEFT',
      timingBand: left200m.timingBand,
      distanceLabel: left200m.distanceLabel ?? undefined,
    });
    const patImmediate = composeNavigationSignal({
      action: 'LEFT',
      timingBand: leftNow.timingBand,
      distanceLabel: leftNow.distanceLabel ?? undefined,
    });

    expect(patUpcoming.patternId).not.toBe(patImmediate.patternId);
    expect(patUpcoming.totalDurationMs).not.toBe(patImmediate.totalDurationMs);
    expect(patImmediate.priority).toBe(PLAYBACK_PRIORITY.URGENT_NAVIGATION);
    expect(patUpcoming.priority).toBe(PLAYBACK_PRIORITY.NAVIGATION_CALL);
  });

  it('rejects conflicting multi-direction, hedged, or unactionable navigation cues safely', () => {
    const conflict = parseNavigationInstruction('Turn left or turn right at Oak St');
    expect(conflict.ambiguous).toBe(true);
    expect(conflict.action).toBeNull();
    expect(conflict.requiresFallback).toBe(true);

    const hedged = parseNavigationInstruction('Maybe keep left ahead');
    expect(hedged.ambiguous).toBe(true);
    expect(hedged.action).toBeNull();
    expect(hedged.requiresFallback).toBe(true);

    const vague = parseNavigationInstruction('Proceed toward Broadway Ave in 300 m');
    expect(vague.isNavigationCue).toBe(true);
    expect(vague.action).toBeNull();
    expect(vague.requiresFallback).toBe(true);
  });
});

describe('Phase 3 Stateful Navigation Sequencer & Processor Integration', () => {
  beforeEach(() => {
    resetNotificationProcessorState();
    usePlaybackStore.getState().resetPlayback();
    usePreferencesStore.setState({
      vibrationEnabled: true,
      quietHoursEnabled: false,
      speechFeedbackEnabled: false,
    });
    jest.clearAllMocks();
  });

  it('suppresses minor distance ticks while re-triggering on urgency escalation and dropping stale/out-of-order updates', () => {
    const tracker = new NavigationStateTracker();

    const step1 = tracker.evaluate(parseNavigationInstruction('Turn left in 500 m'), {
      postTimeMs: 100_000,
      nowMs: 100_500,
    });
    expect(step1.decision).toBe('emit');
    if (step1.decision === 'emit') {
      expect(step1.pattern.patternId).toBe('hl_sig_left_upcoming');
    }

    // Repetitive Maps tick within same upcoming band -> suppressed
    const step2 = tracker.evaluate(parseNavigationInstruction('Turn left in 460 m'), {
      postTimeMs: 103_000,
      nowMs: 103_500,
    });
    expect(step2.decision).toBe('suppress_duplicate');

    // Out-of-order delayed event -> suppressed
    const outOfOrder = tracker.evaluate(parseNavigationInstruction('Turn right now'), {
      postTimeMs: 99_000,
      nowMs: 104_000,
    });
    expect(outOfOrder.decision).toBe('suppress_out_of_order');

    // Urgency escalation (upcoming -> immediate) -> emitted immediately
    const step3 = tracker.evaluate(parseNavigationInstruction('Turn left in 40 m'), {
      postTimeMs: 108_000,
      nowMs: 108_200,
    });
    expect(step3.decision).toBe('emit');
    if (step3.decision === 'emit') {
      expect(step3.pattern.patternId).toBe('hl_sig_left_immediate');
    }

    // Negation mid-navigation -> fallback_abort + stop active playback
    const negated = tracker.evaluate(parseNavigationInstruction('Do not turn left'), {
      postTimeMs: 109_000,
      nowMs: 109_100,
    });
    expect(negated.decision).toBe('fallback_abort');
    expect(negated.shouldCancelActivePlayback).toBe(true);

    // Very stale timestamp (> 60s old) -> suppressed
    const stale = tracker.evaluate(parseNavigationInstruction('Turn right now'), {
      postTimeMs: 20_000,
      nowMs: 110_000,
    });
    expect(stale.decision).toBe('suppress_stale');
  });

  it('plays composed nav pattern in processor and halts vibration safely if negated', async () => {
    const saved: NotificationEventRecord[] = [];
    const playedPatterns: HapticEnginePattern[] = [];
    const stopSpy = jest.fn();
    const speakSpy = jest.fn(async () => true);

    const deps = {
      saveEvent: async (
        entry: Omit<NotificationEventRecord, 'id' | 'receivedAt'> & { receivedAt?: string }
      ): Promise<NotificationEventRecord> => {
        const rec: NotificationEventRecord = {
          ...entry,
          id: `nav-${saved.length + 1}`,
          receivedAt: entry.receivedAt ?? new Date().toISOString(),
        };
        saved.push(rec);
        return rec;
      },
      playPattern: async (pat: HapticEnginePattern) => {
        playedPatterns.push(pat);
        return true;
      },
      stopHaptics: stopSpy,
      announce: jest.fn(),
      speak: speakSpy,
    };

    const res1 = await processIncomingNotification(
      {
        notificationKey: '0|com.google.android.apps.maps|1|nav|1000',
        packageName: 'com.google.android.apps.maps',
        appName: 'Maps',
        category: 'navigation',
        title: 'Turn left in 200 meters',
        text: 'Oak Street',
        postTime: 200_000,
        receivedAtMs: 200_100,
      },
      { ...deps, nowMs: () => 200_200 }
    );

    expect(res1.outcome).toBe('processed');
    expect(res1.navigationDecision).toBe('emit');
    expect(playedPatterns).toHaveLength(1);
    expect(playedPatterns[0].patternId).toBe('hl_sig_left_upcoming');

    // Repetitive tick suppressed cleanly
    const resDup = await processIncomingNotification(
      {
        notificationKey: '0|com.google.android.apps.maps|1|nav|1000',
        packageName: 'com.google.android.apps.maps',
        appName: 'Maps',
        category: 'navigation',
        title: 'Turn left in 190 meters',
        text: 'Oak Street',
        postTime: 203_000,
        receivedAtMs: 203_100,
      },
      { ...deps, nowMs: () => 203_200 }
    );
    expect(resDup.outcome).toBe('suppressed_navigation');
    expect(playedPatterns).toHaveLength(1);

    // Negation cancels active route playback safely
    const resNeg = await processIncomingNotification(
      {
        notificationKey: '0|com.google.android.apps.maps|1|nav|1000',
        packageName: 'com.google.android.apps.maps',
        appName: 'Maps',
        category: 'navigation',
        title: 'Do not turn left',
        text: 'Road closed',
        postTime: 205_000,
        receivedAtMs: 205_100,
      },
      { ...deps, nowMs: () => 205_200 }
    );
    expect(resNeg.outcome).toBe('processed');
    expect(resNeg.deliveryStatus).toBe('fallback_uncertain');
    expect(stopSpy).toHaveBeenCalledWith('stopped');
    expect(playedPatterns).toHaveLength(1);
  });
});

describe('Phase 3 Speech Feedback & Push-to-Talk Deterministic Voice Safety', () => {
  beforeEach(() => {
    usePreferencesStore.setState({ speechFeedbackEnabled: false });
    jest.clearAllMocks();
  });

  it('respects speechFeedbackEnabled toggle unless force is true', async () => {
    expect(await speakAccessible('Turn left ahead')).toBe(false);
    expect(Speech.speak).not.toHaveBeenCalled();

    usePreferencesStore.setState({ speechFeedbackEnabled: true });
    expect(await speakAccessible('Turn left ahead')).toBe(true);
    expect(Speech.stop).toHaveBeenCalledTimes(1);
    expect(Speech.speak).toHaveBeenCalledWith('Turn left ahead', expect.any(Object));
  });

  it('safely loads voice availability outside native Android without throwing', () => {
    const info = getVoiceRecognitionAvailability();
    expect(info.supported).toBe(false);
    expect(info.platformLimitationNote).toContain('NotificationListenerService');
  });

  it('rejects low speech confidence and negations without vibrating', async () => {
    const playPattern = jest.fn(async () => true);
    const stopHaptics = jest.fn();
    const announce = jest.fn();
    const speak = jest.fn(async () => true);

    const lowConf = await executeVoiceNavigationCommand('Turn left now', 0.41, {
      playPattern,
      stopHaptics,
      announce,
      speak,
    });
    expect(lowConf.status).toBe('low_confidence');
    expect(playPattern).not.toHaveBeenCalled();
    expect(announce).toHaveBeenCalledTimes(1);

    const negatedVoice = await executeVoiceNavigationCommand('Do not turn right', 0.94, {
      playPattern,
      stopHaptics,
      announce,
      speak,
    });
    expect(negatedVoice.status).toBe('safety_fallback');
    expect(playPattern).not.toHaveBeenCalled();
    expect(stopHaptics).toHaveBeenCalledWith('stopped');

    const validVoice = await executeVoiceNavigationCommand('Turn right in 200 meters', 0.91, {
      playPattern,
      stopHaptics,
      announce,
      speak,
    });
    expect(validVoice.status).toBe('played');
    expect(validVoice.pattern?.patternId).toBe('hl_sig_right_upcoming');
    expect(playPattern).toHaveBeenCalledTimes(1);
  });
});
