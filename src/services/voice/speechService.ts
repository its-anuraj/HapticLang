import { AccessibilityInfo } from 'react-native';
import { EventSubscription, requireOptionalNativeModule } from 'expo-modules-core';
import * as Speech from 'expo-speech';
import type {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionOptions,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';
import { composeNavigationSignal } from '@/features/haptics/engine/hapticEngine';
import {
  normalizeParserText,
  parseNavigationInstruction,
} from '@/features/notifications/parser';
import { playEnginePattern, stopPlayback } from '@/features/haptics/playback/coordinator';
import { ParsedNavigationInstruction } from '@/schemas/notification';
import { usePreferencesStore } from '@/store/preferencesStore';
import { HapticEnginePattern, PlaybackRequestOptions } from '@/types/haptics';

const VOICE_CONFIDENCE_THRESHOLD = 0.55;

export const ANDROID_AUDIO_INTERCEPTION_LIMITATION =
  'Android does not permit NotificationListenerService to capture third-party navigation TTS audio. HapticLang instead provides opt-in push-to-talk navigation voice commands processed deterministically on-device.';

interface SpeechRecognitionNativeShape {
  start(options: ExpoSpeechRecognitionOptions): void;
  stop(): void;
  abort(): void;
  requestPermissionsAsync(): Promise<{ granted: boolean; canAskAgain?: boolean }>;
  getPermissionsAsync(): Promise<{ granted: boolean; canAskAgain?: boolean }>;
  isRecognitionAvailable(): boolean;
  supportsOnDeviceRecognition(): boolean;
  addListener(
    eventName: 'result' | 'error' | 'end' | 'start',
    listener: (payload: never) => void
  ): EventSubscription;
}

const NativeSpeechRecognizer =
  requireOptionalNativeModule<SpeechRecognitionNativeShape>('ExpoSpeechRecognition');

export interface VoiceRecognitionAvailability {
  supported: boolean;
  onDeviceSupported: boolean;
  platformLimitationNote: string;
}

export function getVoiceRecognitionAvailability(): VoiceRecognitionAvailability {
  if (!NativeSpeechRecognizer) {
    return {
      supported: false,
      onDeviceSupported: false,
      platformLimitationNote: ANDROID_AUDIO_INTERCEPTION_LIMITATION,
    };
  }

  let supported = false;
  let onDeviceSupported = false;
  try {
    supported = Boolean(NativeSpeechRecognizer.isRecognitionAvailable?.());
    onDeviceSupported = Boolean(NativeSpeechRecognizer.supportsOnDeviceRecognition?.());
  } catch {
    supported = false;
  }

  return {
    supported,
    onDeviceSupported,
    platformLimitationNote: ANDROID_AUDIO_INTERCEPTION_LIMITATION,
  };
}

export async function speakAccessible(
  rawText: string,
  options: {
    force?: boolean;
    interrupt?: boolean;
    rate?: number;
    pitch?: number;
    language?: string;
  } = {}
): Promise<boolean> {
  const speechEnabled = usePreferencesStore.getState().speechFeedbackEnabled;
  if (!options.force && !speechEnabled) {
    return false;
  }

  const text = normalizeParserText(rawText);
  if (!text) return false;

  try {
    if (options.interrupt !== false && typeof Speech.stop === 'function') {
      await Speech.stop();
    }
    if (typeof Speech.speak === 'function') {
      Speech.speak(text, {
        language: options.language ?? 'en-US',
        rate: options.rate ?? 1.0,
        pitch: options.pitch ?? 1.0,
      });
      return true;
    }
  } catch {
    // Fallback cleanly if Speech TTS backend is unavailable
  }
  return false;
}

export async function stopSpeech(): Promise<void> {
  try {
    if (typeof Speech.stop === 'function') {
      await Speech.stop();
    }
  } catch {
    // Non-fatal
  }
}

export async function requestVoiceCommandPermission(): Promise<{
  granted: boolean;
  message?: string;
}> {
  if (!NativeSpeechRecognizer) {
    return {
      granted: false,
      message:
        'Push-to-talk speech recognition requires an Android/iOS native build with microphone permissions.',
    };
  }

  try {
    const res = await NativeSpeechRecognizer.requestPermissionsAsync();
    return {
      granted: Boolean(res?.granted),
      message: res?.granted
        ? undefined
        : 'Microphone permission was not granted. Enable microphone access in Settings to use voice commands.',
    };
  } catch {
    return {
      granted: false,
      message: "We couldn't request microphone permissions right now.",
    };
  }
}

export function startPushToTalkSession(handlers: {
  locale?: string;
  onResult: (event: ExpoSpeechRecognitionResultEvent) => void;
  onError: (event: ExpoSpeechRecognitionErrorEvent) => void;
  onEnd: () => void;
}): () => void {
  if (!NativeSpeechRecognizer) {
    handlers.onError({
      error: 'service-not-allowed',
      message: 'Speech recognition native module is not available in this runtime.',
      code: -1,
    });
    return () => undefined;
  }

  const subs: EventSubscription[] = [
    NativeSpeechRecognizer.addListener('result', handlers.onResult as (p: never) => void),
    NativeSpeechRecognizer.addListener('error', handlers.onError as (p: never) => void),
    NativeSpeechRecognizer.addListener('end', handlers.onEnd as (p: never) => void),
  ];

  try {
    const preferOffline = Boolean(NativeSpeechRecognizer.supportsOnDeviceRecognition?.());
    NativeSpeechRecognizer.start({
      lang: handlers.locale ?? 'en-US',
      interimResults: true,
      maxAlternatives: 1,
      continuous: false,
      requiresOnDeviceRecognition: preferOffline,
    });
  } catch {
    for (const s of subs) s.remove();
    handlers.onError({
      error: 'unknown',
      message: 'Could not start speech recognizer.',
      code: -1,
    });
    return () => undefined;
  }

  return () => {
    for (const s of subs) {
      s.remove();
    }
  };
}

export function stopPushToTalkSession(): void {
  try {
    NativeSpeechRecognizer?.stop?.();
  } catch {
    // Non-fatal
  }
}

export function abortPushToTalkSession(): void {
  try {
    NativeSpeechRecognizer?.abort?.();
  } catch {
    // Non-fatal
  }
}

export interface VoiceNavigationResult {
  status: 'played' | 'low_confidence' | 'safety_fallback' | 'unrecognized' | 'muted';
  parsed: ParsedNavigationInstruction;
  pattern: HapticEnginePattern | null;
  message: string;
}

export interface VoiceCommandDeps {
  playPattern?: (pattern: HapticEnginePattern, options?: PlaybackRequestOptions) => Promise<boolean>;
  stopHaptics?: (reason?: 'stopped' | 'idle') => void;
  announce?: (text: string) => void;
  speak?: (text: string) => Promise<boolean>;
}

function defaultAnnounce(message: string): void {
  try {
    if (typeof AccessibilityInfo?.announceForAccessibility === 'function') {
      AccessibilityInfo.announceForAccessibility(message);
    }
  } catch {
    // Ignore when AccessibilityInfo is absent
  }
}

/**
 * Deterministically evaluates a recognized push-to-talk command (never using AI) and refuses
 * directional vibration on low speech confidence, negations, or ambiguous phrases.
 */
export async function executeVoiceNavigationCommand(
  transcript: string,
  recognitionConfidence = 1.0,
  deps: VoiceCommandDeps = {}
): Promise<VoiceNavigationResult> {
  const announce = deps.announce ?? defaultAnnounce;
  const speak = deps.speak ?? ((text) => speakAccessible(text, { force: false }));
  const playPatternFn = deps.playPattern ?? playEnginePattern;
  const stopHapticsFn = deps.stopHaptics ?? stopPlayback;

  const parsed = parseNavigationInstruction(transcript);

  // Android may return -1 when confidence metric isn't exposed by recognizer;
  // only reject when a positive low confidence score (< 0.55) is explicitly reported.
  const hasExplicitLowConfidence =
    Number.isFinite(recognitionConfidence) &&
    recognitionConfidence >= 0 &&
    recognitionConfidence < VOICE_CONFIDENCE_THRESHOLD;

  if (hasExplicitLowConfidence) {
    const message =
      'Low speech recognition confidence. Directional vibration withheld — please repeat clearly.';
    announce(message);
    await speak(message);
    return {
      status: 'low_confidence',
      parsed,
      pattern: null,
      message,
    };
  }

  if (!parsed.isNavigationCue && !parsed.action) {
    const message =
      'Command not recognized as a navigation instruction. Say phrases like "Turn left in 200 meters", "Turn right now", or "Stop".';
    announce(message);
    await speak(message);
    return {
      status: 'unrecognized',
      parsed,
      pattern: null,
      message,
    };
  }

  if (parsed.requiresFallback || !parsed.action) {
    const message = parsed.reason;
    if (parsed.negated) {
      stopHapticsFn('stopped');
    }
    announce(message);
    await speak(message);
    return {
      status: 'safety_fallback',
      parsed,
      pattern: null,
      message,
    };
  }

  const pattern = composeNavigationSignal({
    action: parsed.action,
    timingBand: parsed.timingBand,
    distanceLabel: parsed.distanceLabel ?? undefined,
  });

  if (parsed.action === 'NAV_CANCELLED') {
    stopHapticsFn('stopped');
  }

  const played = await playPatternFn(pattern, {
    source: 'notification',
    priority: pattern.priority,
    isEmergency: false,
  });

  if (!played) {
    const message = 'Navigation command recognized, but vibration is currently paused or muted.';
    announce(message);
    return {
      status: 'muted',
      parsed,
      pattern,
      message,
    };
  }

  const spokenSummary = pattern.description;
  announce(spokenSummary);
  await speak(spokenSummary);

  return {
    status: 'played',
    parsed,
    pattern,
    message: spokenSummary,
  };
}
