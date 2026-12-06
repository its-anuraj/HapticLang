import { AccessibilityInfo, Linking, Platform } from 'react-native';
import { VoiceRecognitionAvailability } from '@/services/voice/speechService';
import { usePreferencesStore } from '@/store/preferencesStore';
import { DeviceHapticCapabilities } from '@/types/haptics';

/**
 * Announces status changes to Android TalkBack and iOS VoiceOver when enabled,
 * silently ignoring unsupported test/non-native runtimes.
 */
export function announceAccessibilityMessage(
  message: string,
  options: { force?: boolean } = {}
): void {
  const clean = message.trim();
  if (!clean) return;

  const { talkBackHintsEnabled } = usePreferencesStore.getState();
  if (!options.force && !talkBackHintsEnabled) return;

  try {
    if (typeof AccessibilityInfo?.announceForAccessibility === 'function') {
      AccessibilityInfo.announceForAccessibility(clean);
    }
  } catch {
    // Non-fatal in headless runtimes
  }
}

export async function openSystemAccessibilityOrAppSettings(): Promise<boolean> {
  try {
    await Linking.openSettings();
    return true;
  } catch {
    return false;
  }
}

export interface InclusiveCapabilityReport {
  tactileReady: boolean;
  amplitudeReady: boolean;
  voiceInputReady: boolean;
  speechOutputReady: boolean;
  screenReaderLabel: string;
  honestHardwareNotes: string[];
}

export function buildInclusiveCapabilityReport(params: {
  capabilities: DeviceHapticCapabilities | null;
  voiceAvailability: VoiceRecognitionAvailability;
  screenReaderActive: boolean;
}): InclusiveCapabilityReport {
  const { capabilities, voiceAvailability, screenReaderActive } = params;
  const notes: string[] = [];

  const tactileReady = Boolean(capabilities?.hasVibrator);
  const amplitudeReady = Boolean(capabilities?.hasAmplitudeControl);
  const voiceInputReady = voiceAvailability.supported;
  const speechOutputReady = Platform.OS === 'android' || Platform.OS === 'ios' || Platform.OS === 'web';

  if (!tactileReady) {
    notes.push(
      'No vibration motor is available in this runtime; visual pulse timelines and spoken descriptions remain accessible.'
    );
  } else if (!amplitudeReady) {
    notes.push(
      'This device vibration motor does not support fine amplitude control; HapticLang automatically expresses urgency via timing rhythm.'
    );
  }

  if (!voiceInputReady) {
    notes.push(
      'Live microphone speech recognition requires a development build or APK with system speech services; typed input and manual pickers always work.'
    );
  }

  notes.push(
    'Directional cues use distinct asymmetric pulse timings on single-motor phones rather than physical stereo vibration hardware.'
  );

  return {
    tactileReady,
    amplitudeReady,
    voiceInputReady,
    speechOutputReady,
    screenReaderLabel: screenReaderActive
      ? Platform.OS === 'ios'
        ? 'VoiceOver Active'
        : 'TalkBack Active'
      : 'Screen Reader Ready',
    honestHardwareNotes: notes,
  };
}
