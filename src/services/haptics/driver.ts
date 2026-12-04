import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  cancelNativeWaveform,
  getNativeCapabilities,
  isNativeHapticWaveformAvailable,
  playNativeWaveform,
} from '../../../modules/haptic-waveform/src';
import { DeviceHapticCapabilities, HapticSegment } from '@/types/haptics';

/**
 * Converts segments into Android React Native Vibration.vibrate() alternating array:
 * [initialWaitMs, vibrateMs, pauseMs, vibrateMs, ...].
 */
export function segmentsToAlternatingPattern(segments: HapticSegment[]): number[] {
  const result: number[] = [];
  let expectingPulse = false;
  let acc = 0;
  let initialized = false;

  for (const seg of segments) {
    if (seg.durationMs <= 0) continue;
    const isPulse = seg.type === 'pulse';

    if (!initialized) {
      initialized = true;
      if (isPulse) {
        result.push(0);
        acc = seg.durationMs;
        expectingPulse = true;
      } else {
        acc = seg.durationMs;
        expectingPulse = false;
      }
      continue;
    }

    if (isPulse === expectingPulse) {
      acc += seg.durationMs;
    } else {
      result.push(acc);
      acc = seg.durationMs;
      expectingPulse = isPulse;
    }
  }

  if (acc > 0) {
    result.push(acc);
  }

  return result;
}

export function probeDeviceHapticCapabilities(): DeviceHapticCapabilities {
  if (Platform.OS === 'web') {
    const hasWebVibrate =
      typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    return {
      platform: 'web',
      hasVibrator: hasWebVibrate,
      hasAmplitudeControl: false,
      supportsWaveform: hasWebVibrate,
      sdkInt: null,
      nativeModuleAvailable: false,
      reason: hasWebVibrate
        ? 'Browser Vibration API available (no amplitude control).'
        : 'Vibration hardware is unavailable in this browser.',
    };
  }

  if (Platform.OS === 'ios') {
    return {
      platform: 'ios',
      hasVibrator: true,
      hasAmplitudeControl: false,
      supportsWaveform: false,
      sdkInt: null,
      nativeModuleAvailable: false,
      reason:
        'iOS Taptic Engine plays discrete Haptic feedback pulses; custom continuous Android waveforms are emulated via timed impacts.',
    };
  }

  const nativeCaps = getNativeCapabilities();
  if (nativeCaps) {
    return {
      platform: 'android',
      hasVibrator: nativeCaps.hasVibrator,
      hasAmplitudeControl: nativeCaps.hasAmplitudeControl,
      supportsWaveform: nativeCaps.supportsWaveform,
      sdkInt: nativeCaps.sdkInt,
      nativeModuleAvailable: true,
      reason: !nativeCaps.hasVibrator
        ? 'This Android device reports no vibration motor.'
        : nativeCaps.hasAmplitudeControl
          ? 'Full Android waveform & amplitude control supported.'
          : 'Timing-based Android waveforms supported (device motor does not expose amplitude control).',
    };
  }

  // Running in Expo Go or without native prebuild
  return {
    platform: 'android',
    hasVibrator: true,
    hasAmplitudeControl: false,
    supportsWaveform: true,
    sdkInt: null,
    nativeModuleAvailable: false,
    reason:
      'Using React Native timing-based Vibration fallback. Build the Android development APK for native amplitude & capability inspection.',
  };
}

let iosPlaybackRunId = 0;

export async function triggerHardwarePattern(segments: HapticSegment[]): Promise<{
  started: boolean;
  unsupported?: boolean;
  error?: string;
}> {
  if (segments.length === 0 || !segments.some((s) => s.type === 'pulse')) {
    return { started: false, unsupported: true, error: 'Pattern has no vibration pulses.' };
  }

  if (Platform.OS === 'web') {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const timings = segmentsToAlternatingPattern(segments);
      const pattern = timings[0] === 0 ? timings.slice(1) : timings;
      navigator.vibrate(pattern);
      return { started: true };
    }
    return { started: false, unsupported: true, error: 'Vibration hardware is not available.' };
  }

  if (Platform.OS === 'ios') {
    const runId = ++iosPlaybackRunId;
    void playIosFallback(segments, runId);
    return { started: true };
  }

  // Android primary path: local Kotlin Expo module with VibrationEffect / VibratorManager
  if (isNativeHapticWaveformAvailable()) {
    const caps = getNativeCapabilities();
    if (caps && !caps.hasVibrator) {
      return {
        started: false,
        unsupported: true,
        error: 'This device does not have vibration hardware.',
      };
    }

    const timings = segments.map((s) => s.durationMs);
    const amplitudes = segments.map((s) => (s.type === 'pulse' ? s.amplitude : 0));
    const ok = playNativeWaveform(timings, amplitudes, -1);
    if (!ok) {
      return {
        started: false,
        unsupported: true,
        error: 'This device rejected the vibration waveform.',
      };
    }
    return { started: true };
  }

  // Fallback path (Expo Go / JS-only environment)
  try {
    const alternating = segmentsToAlternatingPattern(segments);
    Vibration.cancel();
    Vibration.vibrate(alternating, false);
    return { started: true };
  } catch (err) {
    return {
      started: false,
      error: err instanceof Error ? err.message : 'Unable to start device vibration.',
    };
  }
}

export function stopHardwarePattern(): void {
  iosPlaybackRunId += 1;
  if (Platform.OS === 'web') {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
    }
    return;
  }

  if (Platform.OS === 'android') {
    if (isNativeHapticWaveformAvailable()) {
      cancelNativeWaveform();
    }
    Vibration.cancel();
    return;
  }

  Vibration.cancel();
}

async function playIosFallback(segments: HapticSegment[], runId: number): Promise<void> {
  for (const seg of segments) {
    if (runId !== iosPlaybackRunId) break;
    if (seg.type === 'pulse') {
      const style =
        seg.durationMs >= 280
          ? Haptics.ImpactFeedbackStyle.Heavy
          : seg.durationMs >= 150
            ? Haptics.ImpactFeedbackStyle.Medium
            : Haptics.ImpactFeedbackStyle.Light;
      try {
        await Haptics.impactAsync(style);
      } catch {
        // Ignore simulator haptics errors
      }
    }
    await new Promise((resolve) => setTimeout(resolve, seg.durationMs));
    if (runId !== iosPlaybackRunId) break;
  }
}
