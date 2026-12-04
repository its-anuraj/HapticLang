import { Platform, Vibration } from 'react-native';
import { encodeSemanticMeaning } from '@/features/haptics/engine/encoder';
import {
  playHapticPattern,
  stopPlayback,
} from '@/features/haptics/playback/coordinator';
import { segmentsToAlternatingPattern } from '@/services/haptics/driver';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';

describe('Haptic Playback & Driver Behavior', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    usePreferencesStore.setState({ vibrationEnabled: true, vibrationStrength: 1.0 });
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
});
