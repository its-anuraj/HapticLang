import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';
import {
  DeviceHapticCapabilities,
  HapticErrorCode,
  HapticSegment,
} from '@/types/haptics';
import {
  cancelNativeWaveform,
  getNativeCapabilities,
  isNativeHapticWaveformAvailable,
  playNativeWaveformDetailed,
} from '../../../modules/haptic-waveform/src';

let cachedCapabilities: DeviceHapticCapabilities | null = null;
let activeIosRunId = 0;

export interface HardwareTriggerResult {
  started: boolean;
  errorCode?: HapticErrorCode;
  reason?: string;
  usedFallback?: boolean;
  nativeAvailable?: boolean;
}

/**
 * Converts segments into Android Vibration.vibrate alternating timings:
 * [wait0, vibrate0, wait1, vibrate1, ...], safely merging adjacent same-polarity segments
 * and stripping zero/negative/non-finite durations.
 */
export function segmentsToAlternatingPattern(segments: HapticSegment[]): number[] {
  if (!Array.isArray(segments) || segments.length === 0) return [];

  const timings: number[] = [];
  let expectingPulse = false;
  let hasPulse = false;

  for (const seg of segments) {
    if (!seg || !Number.isFinite(seg.durationMs)) continue;
    const duration = Math.round(seg.durationMs);
    if (duration <= 0) continue;

    const isPulse = seg.type === 'pulse';
    if (isPulse) hasPulse = true;

    if (timings.length === 0) {
      if (isPulse) {
        timings.push(0, duration);
        expectingPulse = false;
      } else {
        timings.push(duration);
        expectingPulse = true;
      }
      continue;
    }

    if (isPulse && expectingPulse) {
      timings.push(duration);
      expectingPulse = false;
    } else if (!isPulse && !expectingPulse) {
      timings.push(duration);
      expectingPulse = true;
    } else {
      timings[timings.length - 1] += duration;
    }
  }

  return hasPulse ? timings : [];
}

function normalizeAndroidWaveform(
  segments: HapticSegment[]
): { timings: number[]; amplitudes: number[] } | null {
  if (!Array.isArray(segments) || segments.length === 0) return null;

  const timings: number[] = [];
  const amplitudes: number[] = [];
  let hasPulse = false;

  for (const seg of segments) {
    if (!seg || !Number.isFinite(seg.durationMs)) return null;
    const durationMs = Math.round(seg.durationMs);
    if (durationMs < 0) return null;
    if (durationMs === 0) continue;

    if (seg.type === 'pulse') {
      const amp = Number.isFinite(seg.amplitude)
        ? Math.max(1, Math.min(255, Math.round(seg.amplitude)))
        : 180;
      timings.push(durationMs);
      amplitudes.push(amp);
      hasPulse = true;
    } else {
      timings.push(durationMs);
      amplitudes.push(0);
    }
  }

  return hasPulse && timings.length > 0 ? { timings, amplitudes } : null;
}

export function probeDeviceHapticCapabilities(
  forceRefresh = false
): DeviceHapticCapabilities {
  if (cachedCapabilities && !forceRefresh) {
    return cachedCapabilities;
  }

  const os = Platform.OS;

    if (os === 'android') {
    const sdkInt = typeof Platform.Version === 'number' ? Platform.Version : null;
    try {
      const nativeAvailable = isNativeHapticWaveformAvailable();
      const nativeCaps = nativeAvailable ? getNativeCapabilities() : null;

      if (nativeCaps) {
        const resolved: DeviceHapticCapabilities = {
          platform: 'android',
          hasVibrator: Boolean(nativeCaps.hasVibrator),
          hasAmplitudeControl: Boolean(nativeCaps.hasAmplitudeControl),
          supportsWaveform: Boolean(nativeCaps.supportsWaveform),
          sdkInt: nativeCaps.sdkInt ?? sdkInt,
          nativeModuleAvailable: true,
          reason: nativeCaps.hasVibrator
            ? nativeCaps.hasAmplitudeControl
              ? 'Hardware vibrator with amplitude control detected.'
              : 'Hardware vibrator detected (timing-only waveform mode).'
            : 'No vibration motor reported by this Android device.',
        };
        cachedCapabilities = resolved;
        return resolved;
      }

      const fallbackAndroid: DeviceHapticCapabilities = {
        platform: 'android',
        hasVibrator: true,
        hasAmplitudeControl: false,
        supportsWaveform: true,
        sdkInt,
        nativeModuleAvailable: false,
        reason:
          'Running in managed JS runtime without custom native waveform module; using timing-only Vibration API.',
      };
      cachedCapabilities = fallbackAndroid;
      return fallbackAndroid;
    } catch {
      const erroredAndroid: DeviceHapticCapabilities = {
        platform: 'android',
        hasVibrator: false,
        hasAmplitudeControl: false,
        supportsWaveform: false,
        sdkInt,
        nativeModuleAvailable: false,
        reason: 'Unable to probe Android vibrator capabilities.',
      };
      cachedCapabilities = erroredAndroid;
      return erroredAndroid;
    }
  }

  if (os === 'ios') {
    const iosCaps: DeviceHapticCapabilities = {
      platform: 'ios',
      hasVibrator: true,
      hasAmplitudeControl: false,
      supportsWaveform: false,
      sdkInt: null,
      nativeModuleAvailable: false,
      reason: 'iOS approximates tactile rhythms using Expo Haptics feedback impacts.',
    };
    cachedCapabilities = iosCaps;
    return iosCaps;
  }

  const webCaps: DeviceHapticCapabilities = {
    platform: 'web',
    hasVibrator: false,
    hasAmplitudeControl: false,
    supportsWaveform: false,
    sdkInt: null,
    nativeModuleAvailable: false,
    reason: 'Physical vibration motor unavailable in this environment.',
  };
  cachedCapabilities = webCaps;
  return webCaps;
}

function mapNativeErrorCode(code: string | null | undefined): HapticErrorCode {
  switch (code) {
    case 'NATIVE_MODULE_UNAVAILABLE':
      return 'NATIVE_MODULE_UNAVAILABLE';
    case 'VIBRATOR_UNAVAILABLE':
      return 'VIBRATOR_UNAVAILABLE';
    case 'INVALID_WAVEFORM':
      return 'INVALID_WAVEFORM';
    default:
      return 'NATIVE_PLAYBACK_ERROR';
  }
}

export async function triggerHardwarePattern(
  segments: HapticSegment[]
): Promise<HardwareTriggerResult> {
  const os = Platform.OS;

  if (os === 'android') {
    const waveform = normalizeAndroidWaveform(segments);
    if (!waveform) {
      return {
        started: false,
        errorCode: 'INVALID_WAVEFORM',
        reason: 'Pattern contains no valid vibration pulses.',
      };
    }

    const nativeAvailable = isNativeHapticWaveformAvailable();
    if (nativeAvailable) {
      const caps = probeDeviceHapticCapabilities();
      if (!caps.hasVibrator) {
        return {
          started: false,
          errorCode: 'VIBRATOR_UNAVAILABLE',
          reason: caps.reason ?? 'Vibration motor unavailable on this Android device.',
          nativeAvailable: true,
        };
      }

      const nativeResult = playNativeWaveformDetailed(
        waveform.timings,
        waveform.amplitudes,
        -1
      );
      if (nativeResult.started) {
        return {
          started: true,
          usedFallback: Boolean(nativeResult.usedFallback),
          nativeAvailable: true,
        };
      }

      const errorCode = mapNativeErrorCode(nativeResult.errorCode);
      if (errorCode === 'VIBRATOR_UNAVAILABLE' || errorCode === 'INVALID_WAVEFORM') {
        return {
          started: false,
          errorCode,
          reason: nativeResult.errorMessage ?? 'Android native vibrator rejected the waveform.',
          nativeAvailable: true,
        };
      }

      // Single resilient fallback to RN Vibration API if native call failed at runtime
      const fallbackTimings = segmentsToAlternatingPattern(segments);
      if (fallbackTimings.length >= 2) {
        try {
          Vibration.vibrate(fallbackTimings, false);
          return {
            started: true,
            usedFallback: true,
            nativeAvailable: true,
          };
        } catch {
          return {
            started: false,
            errorCode: 'NATIVE_PLAYBACK_ERROR',
            reason:
              nativeResult.errorMessage ?? 'Both native waveform and fallback vibration failed.',
            nativeAvailable: true,
          };
        }
      }

      return {
        started: false,
        errorCode,
        reason: nativeResult.errorMessage ?? 'Android native waveform playback did not start.',
        nativeAvailable: true,
      };
    }

    // Managed / Expo Go / test environment without native HapticWaveform module
    const alternating = segmentsToAlternatingPattern(segments);
    if (alternating.length < 2) {
      return {
        started: false,
        errorCode: 'INVALID_WAVEFORM',
        reason: 'Fallback waveform must contain at least one positive pulse.',
        nativeAvailable: false,
      };
    }

    try {
      Vibration.vibrate(alternating, false);
      return {
        started: true,
        usedFallback: true,
        nativeAvailable: false,
      };
    } catch (error) {
      return {
        started: false,
        errorCode: 'NATIVE_PLAYBACK_ERROR',
        reason:
          error instanceof Error ? error.message : 'Android fallback Vibration.vibrate failed.',
        nativeAvailable: false,
      };
    }
  }

  if (os === 'ios') {
    const valid = normalizeAndroidWaveform(segments);
    if (!valid) {
      return {
        started: false,
        errorCode: 'INVALID_WAVEFORM',
        reason: 'Pattern contains no valid tactile pulses.',
      };
    }
    const runId = ++activeIosRunId;
    void playIosFallback(segments, runId);
    return {
      started: true,
      usedFallback: true,
      nativeAvailable: false,
    };
  }

  return {
    started: false,
    errorCode: 'NATIVE_MODULE_UNAVAILABLE',
    reason: 'Physical vibration hardware is unavailable on this platform.',
    nativeAvailable: false,
  };
}

export function stopHardwarePattern(): boolean {
  activeIosRunId += 1;
  if (Platform.OS !== 'android') {
    return true;
  }

  try {
    if (isNativeHapticWaveformAvailable()) {
      return cancelNativeWaveform();
    }
    Vibration.cancel();
    return true;
  } catch {
    return false;
  }
}

async function playIosFallback(segments: HapticSegment[], runId: number): Promise<void> {
  try {
    for (const seg of segments) {
      if (runId !== activeIosRunId) return;
      const durationMs = Math.max(10, Math.round(seg.durationMs));
      if (seg.type === 'pulse') {
        const style =
          seg.amplitude >= 220
            ? Haptics.ImpactFeedbackStyle.Heavy
            : seg.amplitude >= 150
              ? Haptics.ImpactFeedbackStyle.Medium
              : Haptics.ImpactFeedbackStyle.Light;
        await Haptics.impactAsync(style);
      }
      await new Promise((resolve) => setTimeout(resolve, durationMs));
    }
  } catch {
    // Graceful stop on hardware feedback errors
  }
}
