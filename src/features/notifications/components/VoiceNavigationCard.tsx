import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Switch, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { PrimaryButton, SecondaryButton, SectionHeader } from '@/components/ui/Buttons';
import { Toast } from '@/components/ui/InteractiveControls';
import {
  abortPushToTalkSession,
  ANDROID_AUDIO_INTERCEPTION_LIMITATION,
  executeVoiceNavigationCommand,
  getVoiceRecognitionAvailability,
  requestVoiceCommandPermission,
  speakAccessible,
  startPushToTalkSession,
  stopPushToTalkSession,
  stopSpeech,
  VoiceNavigationResult,
} from '@/services/voice/speechService';
import { usePreferencesStore } from '@/store/preferencesStore';
import { Colors } from '@/theme/tokens';

export function VoiceNavigationCard() {
  const speechFeedbackEnabled = usePreferencesStore((s) => s.speechFeedbackEnabled);
  const updatePreferences = usePreferencesStore((s) => s.updatePreferences);

  const availability = useMemo(() => getVoiceRecognitionAvailability(), []);

  const [listening, setListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [manualPhrase, setManualPhrase] = useState('');
  const [lastResult, setLastResult] = useState<VoiceNavigationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const cleanupRef = useRef<(() => void) | null>(null);
  const latestTranscriptRef = useRef('');
  const latestConfidenceRef = useRef(1.0);
  const handledFinalRef = useRef(false);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      abortPushToTalkSession();
      void stopSpeech();
    };
  }, []);

  const finishWithTranscript = async (text: string, confidence: number) => {
    if (!text.trim()) return;
    const outcome = await executeVoiceNavigationCommand(text, confidence);
    setLastResult(outcome);
  };

  const handleStartListening = async () => {
    setErrorMessage(null);
    setLastResult(null);

    if (!availability.supported) {
      setErrorMessage(
        'Push-to-talk speech recognition is unavailable on this runtime. Use the Deterministic Nav Phrase Check below or run on an Android dev build/APK with Google Speech services.'
      );
      return;
    }

    const perm = await requestVoiceCommandPermission();
    if (!perm.granted) {
      setErrorMessage(perm.message ?? 'Microphone permission required for voice commands.');
      return;
    }

    cleanupRef.current?.();
    latestTranscriptRef.current = '';
    latestConfidenceRef.current = 1.0;
    handledFinalRef.current = false;
    setLiveTranscript('');
    setListening(true);

    cleanupRef.current = startPushToTalkSession({
      locale: 'en-US',
      onResult: (event) => {
        const top = event.results?.[0];
        if (!top) return;
        const transcript = top.transcript ?? '';
        const conf = typeof top.confidence === 'number' ? top.confidence : -1;
        latestTranscriptRef.current = transcript;
        latestConfidenceRef.current = conf;
        setLiveTranscript(transcript);

        if (event.isFinal && !handledFinalRef.current) {
          handledFinalRef.current = true;
          void finishWithTranscript(transcript, conf);
        }
      },
      onError: (err) => {
        setListening(false);
        setErrorMessage(
          err?.message
            ? `Voice recognition stopped: ${err.message}`
            : 'Could not capture voice command. Please try again.'
        );
      },
      onEnd: () => {
        setListening(false);
        if (!handledFinalRef.current && latestTranscriptRef.current.trim()) {
          handledFinalRef.current = true;
          void finishWithTranscript(latestTranscriptRef.current, latestConfidenceRef.current);
        }
      },
    });
  };

  const handleStopListening = () => {
    stopPushToTalkSession();
  };

  const handleCancelListening = () => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    handledFinalRef.current = true;
    abortPushToTalkSession();
    setListening(false);
    setLiveTranscript('');
  };

  const handleCheckManualPhrase = async () => {
    setErrorMessage(null);
    const trimmed = manualPhrase.trim();
    if (!trimmed) {
      setErrorMessage('Enter a navigation instruction phrase to test deterministic safety parsing.');
      return;
    }
    const outcome = await executeVoiceNavigationCommand(trimmed, 1.0);
    setLastResult(outcome);
  };

  const resultTone: 'success' | 'info' | 'warning' | 'error' = !lastResult
    ? 'info'
    : lastResult.status === 'played'
      ? 'success'
      : lastResult.status === 'safety_fallback' || lastResult.status === 'low_confidence'
        ? 'warning'
        : 'info';

  return (
    <View className="bg-pure-white border border-border rounded-md p-standard gap-standard">
      <SectionHeader title="Voice & Spoken Safety" />

      {/* Accessible TTS Toggle */}
      <View className="flex-row items-center justify-between gap-compact">
        <View className="flex-1 gap-minimal">
          <Text className="font-label-bold text-label-md text-on-surface">
            Spoken Feedback & Fallback (TTS)
          </Text>
          <Text className="font-body text-body-sm text-on-surface-variant">
            Speak notification summaries and uncertain navigation warnings aloud via expo-speech.
          </Text>
        </View>
        <Switch
          value={speechFeedbackEnabled}
          onValueChange={(val) => void updatePreferences({ speechFeedbackEnabled: val })}
          trackColor={{ false: Colors.border, true: Colors.sageGreen }}
          thumbColor={speechFeedbackEnabled ? Colors.primary : Colors.pureWhite}
          accessibilityLabel="Spoken Feedback and Fallback"
        />
      </View>

      <SecondaryButton
        label="Test Spoken Description"
        icon="record-voice-over"
        tone="mint"
        compact
        onPress={() =>
          void speakAccessible('Turn left upcoming, two hundred meters ahead.', { force: true })
        }
      />

      {/* Explicit Push-to-Talk & Android Restriction Explanation */}
      <View className="pt-sm border-t border-border gap-compact">
        <View className="bg-soft-sky border border-border rounded-input p-compact flex-row items-start gap-sm">
          <MaterialIcons name="privacy-tip" size={18} color={Colors.onSoftSky} />
          <Text className="font-body text-body-sm text-on-soft-sky flex-1">
            {ANDROID_AUDIO_INTERCEPTION_LIMITATION}
          </Text>
        </View>

        {listening ? (
          <View
            className="bg-pale-mint border border-primary rounded-input p-compact gap-sm"
            accessibilityLiveRegion="polite"
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-sm">
                <MaterialIcons name="mic" size={18} color={Colors.primary} />
                <Text className="font-label-bold text-label-md text-primary">
                  Listening — speak a navigation command
                </Text>
              </View>
            </View>
            <Text className="font-body text-body-md text-on-surface">
              {liveTranscript || 'Waiting for speech... (e.g. "Turn left in 200 meters")'}
            </Text>
            <View className="flex-row gap-sm">
              <View className="flex-1">
                <PrimaryButton label="Done" icon="check" onPress={handleStopListening} />
              </View>
              <View className="flex-1">
                <SecondaryButton
                  label="Cancel"
                  icon="close"
                  tone="danger"
                  compact
                  onPress={handleCancelListening}
                />
              </View>
            </View>
          </View>
        ) : (
          <PrimaryButton
            label={
              availability.supported
                ? 'Start Push-to-Talk Voice Command'
                : 'Push-to-Talk Unavailable on Runtime'
            }
            icon="mic"
            onPress={() => void handleStartListening()}
          />
        )}

        {/* Deterministic Phrase Safety Verification */}
        <View className="gap-sm pt-minimal">
          <Text className="font-label-bold text-label-sm text-on-surface-variant">
            Deterministic Nav Phrase Check (No AI)
          </Text>
          <View className="flex-row gap-sm items-center">
            <TextInput
              value={manualPhrase}
              onChangeText={setManualPhrase}
              placeholder='Try "Turn left in 200 m" or "Do not turn left"'
              placeholderTextColor={Colors.onSurfaceVariant}
              accessibilityLabel="Enter a navigation phrase to test deterministic parser"
              className="flex-1 bg-surface border border-border rounded-input px-standard py-sm font-body text-body-sm text-on-surface"
            />
            <SecondaryButton
              label="Test"
              icon="play-arrow"
              compact
              onPress={() => void handleCheckManualPhrase()}
            />
          </View>
        </View>

        {errorMessage ? <Toast message={errorMessage} tone="warning" /> : null}
        {lastResult ? (
          <Toast
            message={`${lastResult.message}${
              lastResult.parsed.action
                ? ` [${lastResult.parsed.action} · ${lastResult.parsed.timingBand}]`
                : ' [No directional vibration emitted]'
            }`}
            tone={resultTone}
          />
        ) : null}
      </View>
    </View>
  );
}
