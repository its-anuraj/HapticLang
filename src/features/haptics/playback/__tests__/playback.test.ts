import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';
import { encodeSemanticMeaning } from '@/features/haptics/engine/encoder';
import {
  getQueuedPlaybackCount,
  playHapticPattern,
  playStandardSignal,
  stopPlayback,
} from '@/features/haptics/playback/coordinator';
import * as driver from '@/services/haptics/driver';
import { segmentsToAlternatingPattern } from '@/services/haptics/driver';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';
import { PLAYBACK_PRIORITY } from '@/types/haptics';

describe('Haptic Playback & Driver Behavior', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    usePreferencesStore.setState({
      vibrationEnabled: true,
      vibrationStrength: 1.0,
      patternSpeed: 'normal',
      defaultRepetition: 1,
      quietHoursEnabled: false,
    });
    usePlaybackStore.getState().resetPlayback();
  });

  afterEach(() => {
    stopPlayback('idle');
    Platform.OS = originalOs;
  });

  it('converts segment pairs into accurate alternating Android vibration arrays', () => {
    const alternating = segmentsToAlternatingPattern([
      { type: 'pulse', durationMs: 130, amplitude: 200 },
      { type: 'pause', durationMs: 100, amplitude: 0 },
      { type: 'pulse', durationMs: 360, amplitude: 230 },
    ]);

    expect(alternating).toEqual([0, 130, 100, 360]);
  });

  it('prevents overlapping playback by cancelling prior hardware calls before playing new pattern', async () => {
    const cancelSpy = jest.spyOn(Vibration, 'cancel').mockImplementation(jest.fn());
    const vibrateSpy = jest.spyOn(Vibration, 'vibrate').mockImplementation(jest.fn());

    const p1 = encodeSemanticMeaning({
      eventType: 'navigation',
      direction: 'left',
      urgency: 'normal',
      distance: 'unknown',
    });
    const p2 = encodeSemanticMeaning({
      eventType: 'warning',
      direction: 'none',
      urgency: 'high',
      distance: 'near',
    });

    await playHapticPattern(p1);
    await playHapticPattern(p2);

    expect(cancelSpy).toHaveBeenCalled();
    expect(vibrateSpy).toHaveBeenCalledTimes(2);
    expect(usePlaybackStore.getState().activePatternId).toBe(p2.patternId);
    expect(usePlaybackStore.getState().status).toBe('playing');
  });

  it('stops active playback immediately when requested', async () => {
    const cancelSpy = jest.spyOn(Vibration, 'cancel').mockImplementation(jest.fn());
    jest.spyOn(Vibration, 'vibrate').mockImplementation(jest.fn());

    const pattern = encodeSemanticMeaning({
      eventType: 'delivery_arrival',
      direction: 'none',
      urgency: 'normal',
      distance: 'near',
    });

    await playHapticPattern(pattern);
    expect(usePlaybackStore.getState().status).toBe('playing');

    stopPlayback('stopped');
    expect(usePlaybackStore.getState().status).toBe('stopped');
    expect(usePlaybackStore.getState().activeSegmentIndex).toBeNull();
    expect(cancelSpy).toHaveBeenCalled();
  });

  it('does not vibrate when user disables vibration in preferences', async () => {
    const vibrateSpy = jest.spyOn(Vibration, 'vibrate').mockImplementation(jest.fn());
    usePreferencesStore.setState({ vibrationEnabled: false });

    const pattern = encodeSemanticMeaning({
      eventType: 'success',
      direction: 'none',
      urgency: 'normal',
      distance: 'unknown',
    });

    const started = await playHapticPattern(pattern);
    expect(started).toBe(false);
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(usePlaybackStore.getState().status).toBe('unsupported');
  });

  it('blocks playback when semantic meaning is unsupported', async () => {
    const vibrateSpy = jest.spyOn(Vibration, 'vibrate').mockImplementation(jest.fn());

    const unsupported = encodeSemanticMeaning({
      eventType: 'unknown',
      direction: 'none',
      urgency: 'normal',
      distance: 'unknown',
    });

    const started = await playHapticPattern(unsupported);
    expect(started).toBe(false);
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(usePlaybackStore.getState().status).toBe('unsupported');
  });

  it('scales vibration intensity once rather than compounding preferences twice', async () => {
    usePreferencesStore.setState({ vibrationEnabled: true, vibrationStrength: 0.5 });
    usePlaybackStore.getState().setCapabilities({
      platform: 'android',
      hasVibrator: true,
      hasAmplitudeControl: true,
      supportsWaveform: true,
      sdkInt: 34,
      nativeModuleAvailable: true,
    });
    const triggerSpy = jest
      .spyOn(driver, 'triggerHardwarePattern')
      .mockResolvedValue({ started: true });

    const pattern = encodeSemanticMeaning({
      eventType: 'task_complete',
      direction: 'none',
      urgency: 'normal',
      distance: 'unknown',
    });
    const baseAmp = pattern.segments[0].amplitude; // 190

    await playHapticPattern(pattern);
    expect(triggerSpy).toHaveBeenCalledTimes(1);
    const passedSegments = triggerSpy.mock.calls[0][0];
    expect(passedSegments[0].amplitude).toBe(Math.round(baseAmp * 0.5));
    triggerSpy.mockRestore();
  });

  it('queues lower-priority notifications behind navigation and preempts on emergency alerts', async () => {
    jest.useFakeTimers();
    const triggerSpy = jest
      .spyOn(driver, 'triggerHardwarePattern')
      .mockResolvedValue({ started: true });
    usePlaybackStore.getState().setCapabilities({
      platform: 'android',
      hasVibrator: true,
      hasAmplitudeControl: true,
      supportsWaveform: true,
      sdkInt: 34,
      nativeModuleAvailable: true,
    });

    // 1. Start active navigation cue
    const startedNav = await playStandardSignal('LEFT', { source: 'navigation' });
    expect(startedNav).toBe(true);
    expect(usePlaybackStore.getState().activePriority).toBe(PLAYBACK_PRIORITY.NAVIGATION_CALL);

    // 2. Low-priority general notification must queue instead of interrupting navigation
    const startedMsg = await playStandardSignal('GENERAL_NOTIFICATION', {
      source: 'notification',
    });
    expect(startedMsg).toBe(false);
    expect(getQueuedPlaybackCount()).toBe(1);
    expect(usePlaybackStore.getState().activePatternId).toBe('hl_sig_left');

    // 3. Emergency alert must immediately interrupt and play
    const startedEmergency = await playStandardSignal('EMERGENCY', {
      source: 'notification',
      isEmergency: true,
    });
    expect(startedEmergency).toBe(true);
    expect(usePlaybackStore.getState().activePatternId).toBe('hl_sig_emergency');
    expect(usePlaybackStore.getState().activePriority).toBe(PLAYBACK_PRIORITY.EMERGENCY);

    // 4. Completing emergency automatically drains the queued general notification
    await jest.advanceTimersByTimeAsync(10_000);
    expect(getQueuedPlaybackCount()).toBe(0);
    expect(usePlaybackStore.getState().activePatternId).toBe('hl_sig_general_notification');

    triggerSpy.mockRestore();
    jest.useRealTimers();
  });

  it('respects Quiet Hours for routine notifications while permitting emergency bypass', async () => {
    const triggerSpy = jest
      .spyOn(driver, 'triggerHardwarePattern')
      .mockResolvedValue({ started: true });
    const currentHour = new Date().getHours();
    const nextHour = (currentHour + 1) % 24;

    usePreferencesStore.setState({
      quietHoursEnabled: true,
      quietHoursStartHour: currentHour,
      quietHoursEndHour: nextHour,
      emergencyOverrideQuietHours: true,
    });

    const routineOk = await playStandardSignal('MESSAGE', { source: 'notification' });
    expect(routineOk).toBe(false);
    expect(triggerSpy).not.toHaveBeenCalled();

    const emergencyOk = await playStandardSignal('EMERGENCY', {
      source: 'notification',
      isEmergency: true,
    });
    expect(emergencyOk).toBe(true);
    expect(triggerSpy).toHaveBeenCalledTimes(1);

    triggerSpy.mockRestore();
  });

  it('does not overlap iOS haptic playback after stopHardwarePattern is called', async () => {
    jest.useFakeTimers();
    Platform.OS = 'ios';
    const impactSpy = jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);

    void driver.triggerHardwarePattern([
      { type: 'pulse', durationMs: 120, amplitude: 200 },
      { type: 'pause', durationMs: 120, amplitude: 0 },
      { type: 'pulse', durationMs: 120, amplitude: 200 },
    ]);
    await Promise.resolve();
    expect(impactSpy).toHaveBeenCalledTimes(1);

    // Rapid second start cancels the previous async iOS loop
    void driver.triggerHardwarePattern([{ type: 'pulse', durationMs: 120, amplitude: 200 }]);
    await jest.advanceTimersByTimeAsync(300);

    // Only 1 pulse from run 1 + 1 pulse from run 2 (run 1's second pulse never fires)
    expect(impactSpy).toHaveBeenCalledTimes(2);
    driver.stopHardwarePattern();
    jest.useRealTimers();
  });
});
