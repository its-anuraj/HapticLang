import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativeHapticCapabilities {
  hasVibrator: boolean;
  hasAmplitudeControl: boolean;
  supportsWaveform: boolean;
  sdkInt: number;
}

export interface NativeWaveformPlaybackResult {
  started: boolean;
  usedFallback?: boolean;
  amplitudeControlUsed?: boolean;
  errorCode?: string | null;
  errorMessage?: string | null;
}

interface HapticWaveformNativeInterface {
  getCapabilities(): NativeHapticCapabilities;
  playWaveform(timings: number[], amplitudes: number[], repeatIndex: number): boolean;
  playWaveformDetailed?: (
    timings: number[],
    amplitudes: number[],
    repeatIndex: number
  ) => NativeWaveformPlaybackResult;
  cancel(): boolean;
}

const NativeModule = requireOptionalNativeModule<HapticWaveformNativeInterface>('HapticWaveform');

export function isNativeHapticWaveformAvailable(): boolean {
  return NativeModule !== null && NativeModule !== undefined;
}

export function getNativeCapabilities(): NativeHapticCapabilities | null {
  if (!NativeModule) return null;
  try {
    return NativeModule.getCapabilities();
  } catch {
    return null;
  }
}

export function playNativeWaveformDetailed(
  timings: number[],
  amplitudes: number[],
  repeatIndex = -1
): NativeWaveformPlaybackResult {
  if (!NativeModule) {
    return {
      started: false,
      errorCode: 'NATIVE_MODULE_UNAVAILABLE',
      errorMessage: 'Native HapticWaveform module is not linked in this runtime.',
    };
  }

  try {
    if (typeof NativeModule.playWaveformDetailed === 'function') {
      const detailed = NativeModule.playWaveformDetailed(timings, amplitudes, repeatIndex);
      if (detailed && typeof detailed.started === 'boolean') {
        return detailed;
      }
    }

    const started = Boolean(NativeModule.playWaveform(timings, amplitudes, repeatIndex));
    return {
      started,
      usedFallback: false,
      errorCode: started ? null : 'NATIVE_PLAYBACK_ERROR',
      errorMessage: started ? null : 'Native waveform playback returned false.',
    };
  } catch (error) {
    return {
      started: false,
      errorCode: 'NATIVE_PLAYBACK_ERROR',
      errorMessage:
        error instanceof Error ? error.message : 'Native waveform invocation threw an error.',
    };
  }
}

export function playNativeWaveform(
  timings: number[],
  amplitudes: number[],
  repeatIndex = -1
): boolean {
  return playNativeWaveformDetailed(timings, amplitudes, repeatIndex).started;
}

export function cancelNativeWaveform(): boolean {
  if (!NativeModule) return false;
  try {
    return Boolean(NativeModule.cancel());
  } catch {
    return false;
  }
}
