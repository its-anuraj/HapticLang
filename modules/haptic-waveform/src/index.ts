import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativeCapabilities {
  hasVibrator: boolean;
  hasAmplitudeControl: boolean;
  supportsWaveform: boolean;
  sdkInt: number;
}

interface HapticWaveformNativeInterface {
  getCapabilities(): NativeCapabilities;
  playWaveform(timings: number[], amplitudes: number[], repeatIndex: number): boolean;
  cancel(): boolean;
}

const NativeModule = requireOptionalNativeModule<HapticWaveformNativeInterface>('HapticWaveform');

export function isNativeHapticWaveformAvailable(): boolean {
  return NativeModule !== null;
}

export function getNativeCapabilities(): NativeCapabilities | null {
  if (!NativeModule) return null;
  try {
    return NativeModule.getCapabilities();
  } catch {
    return null;
  }
}

export function playNativeWaveform(
  timings: number[],
  amplitudes: number[],
  repeatIndex = -1
): boolean {
  if (!NativeModule) return false;
  return NativeModule.playWaveform(timings, amplitudes, repeatIndex);
}

export function cancelNativeWaveform(): boolean {
  if (!NativeModule) return false;
  try {
    return NativeModule.cancel();
  } catch {
    return false;
  }
}
