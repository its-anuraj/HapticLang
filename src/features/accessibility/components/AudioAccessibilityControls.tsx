import React, { useEffect, useRef } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { openSystemAccessibilityOrAppSettings } from '@/features/accessibility/accessibilityService';
import { getAccessibleTheme } from '@/features/accessibility/profiles';
import {
  cancelManagedVoiceRecognition,
  pauseSpeechPlayback,
  replayLastSpeech,
  resumeSpeechPlayback,
  speakAccessible,
  startManagedVoiceRecognition,
  stopManagedVoiceRecognition,
  stopSpeech,
} from '@/services/voice/speechService';
import { usePreferencesStore } from '@/store/preferencesStore';
import { useSpeechStore } from '@/store/speechStore';
import { Colors } from '@/theme/tokens';

interface MicrophoneButtonProps {
  ownerId: string;
  label?: string;
  compact?: boolean;
  onInterimTranscript?: (text: string) => void;
  onFinalTranscript: (text: string, confidence: number) => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  disabled?: boolean;
}

export function MicrophoneButton({
  ownerId,
  label = 'Speak',
  compact = false,
  onInterimTranscript,
  onFinalTranscript,
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
}: MicrophoneButtonProps) {
  const highContrastMode = usePreferencesStore((s) => s.highContrastMode);
  const textScale = usePreferencesStore((s) => s.textScale);
  const a11yTheme = getAccessibleTheme(highContrastMode, textScale);

  const micStatus = useSpeechStore((s) => s.micStatus);
  const activeMicOwner = useSpeechStore((s) => s.activeMicOwner);

  const cleanupRef = useRef<(() => void) | null>(null);
  const isThisOwner = activeMicOwner === ownerId;
  const isListening = isThisOwner && micStatus === 'listening';
  const isProcessing = isThisOwner && micStatus === 'processing';

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      cancelManagedVoiceRecognition(ownerId);
    };
  }, [ownerId]);

  const handlePress = async () => {
    if (disabled || isProcessing) return;
    if (isListening) {
      stopManagedVoiceRecognition(ownerId);
      return;
    }

    cleanupRef.current?.();
    cleanupRef.current = await startManagedVoiceRecognition({
      ownerId,
      onInterimTranscript,
      onFinalTranscript,
    });
  };

  const resolvedLabel = isListening
    ? 'Stop Listening'
    : isProcessing
      ? 'Processing...'
      : label;

  return (
    <Pressable
      onPress={() => void handlePress()}
      disabled={disabled || isProcessing}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? resolvedLabel}
      accessibilityHint={
        accessibilityHint ??
        (isListening
          ? 'Double tap to finish speaking.'
          : 'Double tap to activate microphone voice input.')
      }
      accessibilityState={{
        busy: isListening || isProcessing,
        disabled: disabled || isProcessing,
      }}
      style={
        highContrastMode
          ? {
              borderColor: a11yTheme.borderColor,
              borderWidth: 2,
              backgroundColor: isListening ? '#331014' : a11yTheme.cardAltBg,
            }
          : undefined
      }
      className={`${compact ? 'min-h-10 px-compact py-xs' : 'min-h-11 px-standard py-sm'} rounded-input border flex-row items-center justify-center gap-xs ${
        isListening
          ? 'bg-error border-error active:opacity-90'
          : isProcessing
            ? 'bg-soft-sky border-border opacity-80'
            : 'bg-pale-mint border-border active:bg-soft-mint'
      }`}
    >
      <MaterialIcons
        name={isListening ? 'stop-circle' : isProcessing ? 'hourglass-top' : 'mic'}
        size={compact ? 18 : 20}
        color={
          isListening
            ? Colors.pureWhite
            : highContrastMode
              ? a11yTheme.primaryBg
              : Colors.primary
        }
      />
      <Text
        numberOfLines={1}
        className={`font-label-bold ${compact ? 'text-label-sm' : 'text-label-md'} ${
          isListening ? 'text-pure-white' : 'text-on-surface'
        }`}
        style={
          highContrastMode
            ? { color: isListening ? '#FFFFFF' : a11yTheme.primaryText }
            : undefined
        }
      >
        {resolvedLabel}
      </Text>
    </Pressable>
  );
}

interface ListeningIndicatorProps {
  ownerId: string;
  idlePrompt?: string;
  onRetry?: () => void;
}

export function ListeningIndicator({
  ownerId,
  idlePrompt = 'Listening — speak naturally now.',
  onRetry,
}: ListeningIndicatorProps) {
  const highContrastMode = usePreferencesStore((s) => s.highContrastMode);
  const textScale = usePreferencesStore((s) => s.textScale);
  const a11yTheme = getAccessibleTheme(highContrastMode, textScale);

  const micStatus = useSpeechStore((s) => s.micStatus);
  const activeMicOwner = useSpeechStore((s) => s.activeMicOwner);
  const micTranscript = useSpeechStore((s) => s.micTranscript);
  const micError = useSpeechStore((s) => s.micError);
  const resetMicState = useSpeechStore((s) => s.resetMicState);

  if (activeMicOwner !== ownerId || micStatus === 'idle' || micStatus === 'completed') {
    return null;
  }

  if (micStatus === 'listening' || micStatus === 'processing') {
    return (
      <View
        accessibilityLiveRegion="polite"
        style={
          highContrastMode
            ? { borderColor: a11yTheme.borderColor, borderWidth: 2 }
            : undefined
        }
        className="bg-pale-mint border border-primary rounded-input p-compact gap-sm"
      >
        <View className="flex-row items-center justify-between gap-sm">
          <View className="flex-row items-center gap-sm flex-1">
            <MaterialIcons
              name={micStatus === 'listening' ? 'graphic-eq' : 'hourglass-bottom'}
              size={18}
              color={Colors.primary}
            />
            <Text className="font-label-bold text-label-md text-primary">
              {micStatus === 'listening' ? 'Listening (Microphone Active)' : 'Processing speech...'}
            </Text>
          </View>
          <Pressable
            onPress={() => cancelManagedVoiceRecognition(ownerId)}
            accessibilityRole="button"
            accessibilityLabel="Cancel voice input"
            className="min-h-9 px-sm py-xs rounded-sm bg-pure-white border border-border flex-row items-center gap-minimal active:bg-soft-sky"
          >
            <MaterialIcons name="close" size={16} color={Colors.onSurfaceVariant} />
            <Text className="font-label text-label-sm text-on-surface-variant">Cancel</Text>
          </Pressable>
        </View>

        <Text className="font-body text-body-md text-on-surface">
          {micTranscript.trim() || idlePrompt}
        </Text>

        {micStatus === 'listening' ? (
          <Pressable
            onPress={() => stopManagedVoiceRecognition(ownerId)}
            accessibilityRole="button"
            accessibilityLabel="Done speaking"
            className="min-h-10 px-compact py-xs rounded-sm bg-primary items-center justify-center flex-row gap-xs active:opacity-90"
          >
            <MaterialIcons name="stop" size={18} color={Colors.onPrimary} />
            <Text className="font-label-bold text-label-sm text-on-primary">
              Stop & Apply Speech
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View
      accessibilityLiveRegion="polite"
      className="bg-soft-sky border border-warning rounded-input p-compact gap-sm"
    >
      <View className="flex-row items-start gap-sm">
        <MaterialIcons name="info-outline" size={18} color={Colors.onWarning} />
        <Text className="font-body text-body-sm text-on-surface flex-1">
          {micError ?? 'Voice recognition was unable to complete.'}
        </Text>
      </View>

      <View className="flex-row flex-wrap gap-sm">
        {micStatus === 'permanently_denied' ? (
          <Pressable
            onPress={() => void openSystemAccessibilityOrAppSettings()}
            accessibilityRole="button"
            accessibilityLabel="Open App Settings"
            className="min-h-10 px-compact py-xs rounded-sm bg-primary flex-row items-center gap-xs"
          >
            <MaterialIcons name="settings" size={16} color={Colors.onPrimary} />
            <Text className="font-label-bold text-label-sm text-on-primary">
              Open App Settings
            </Text>
          </Pressable>
        ) : onRetry && micStatus !== 'unavailable' ? (
          <Pressable
            onPress={() => {
              resetMicState();
              onRetry();
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry voice input"
            className="min-h-10 px-compact py-xs rounded-sm bg-primary flex-row items-center gap-xs"
          >
            <MaterialIcons name="refresh" size={16} color={Colors.onPrimary} />
            <Text className="font-label-bold text-label-sm text-on-primary">Retry</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={resetMicState}
          accessibilityRole="button"
          accessibilityLabel="Dismiss microphone notice"
          className="min-h-10 px-compact py-xs rounded-sm bg-pure-white border border-border justify-center"
        >
          <Text className="font-label text-label-sm text-on-surface">Dismiss</Text>
        </Pressable>
      </View>
    </View>
  );
}

interface SpeakerButtonProps {
  speechId: string;
  ownerId: string;
  text: string;
  label?: string;
  compact?: boolean;
  iconOnly?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

export function SpeakerButton({
  speechId,
  ownerId,
  text,
  label = 'Listen',
  compact = true,
  iconOnly = false,
  accessibilityLabel,
  accessibilityHint,
}: SpeakerButtonProps) {
  const highContrastMode = usePreferencesStore((s) => s.highContrastMode);
  const textScale = usePreferencesStore((s) => s.textScale);
  const a11yTheme = getAccessibleTheme(highContrastMode, textScale);

  const speechStatus = useSpeechStore((s) => s.speechStatus);
  const activeSpeechId = useSpeechStore((s) => s.activeSpeechId);
  const isPlayingThis = activeSpeechId === speechId && speechStatus === 'playing';

  const handlePress = () => {
    if (isPlayingThis) {
      void stopSpeech({ ownerId });
      return;
    }
    void speakAccessible(text, {
      id: speechId,
      ownerId,
      force: true,
    });
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={!text.trim()}
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel ?? (isPlayingThis ? `Stop reading ${label}` : label)
      }
      accessibilityHint={
        accessibilityHint ??
        (isPlayingThis ? 'Double tap to stop spoken audio.' : 'Double tap to listen aloud.')
      }
      accessibilityState={{ busy: isPlayingThis, disabled: !text.trim() }}
      style={
        highContrastMode
          ? {
              borderColor: a11yTheme.borderColor,
              borderWidth: 2,
              backgroundColor: isPlayingThis ? a11yTheme.primaryBg : a11yTheme.cardBg,
            }
          : undefined
      }
      className={`${
        iconOnly
          ? 'w-11 h-11 rounded-full'
          : compact
            ? 'min-h-10 px-compact py-xs rounded-input'
            : 'min-h-11 px-standard py-sm rounded-input'
      } border flex-row items-center justify-center gap-xs ${
        isPlayingThis
          ? 'bg-primary border-primary'
          : 'bg-pure-white border-border active:bg-pale-mint'
      } ${!text.trim() ? 'opacity-50' : ''}`}
    >
      <MaterialIcons
        name={isPlayingThis ? 'stop' : 'volume-up'}
        size={compact ? 18 : 20}
        color={
          isPlayingThis
            ? Colors.onPrimary
            : highContrastMode
              ? a11yTheme.primaryBg
              : Colors.primary
        }
      />
      {!iconOnly ? (
        <Text
          numberOfLines={1}
          className={`font-label-bold ${compact ? 'text-label-sm' : 'text-label-md'} ${
            isPlayingThis ? 'text-on-primary' : 'text-on-surface'
          }`}
        >
          {isPlayingThis ? 'Stop' : label}
        </Text>
      ) : null}
    </Pressable>
  );
}

interface SpeechPlaybackControlsProps {
  speechId: string;
  ownerId: string;
  text: string;
  playLabel?: string;
}

export function SpeechPlaybackControls({
  speechId,
  ownerId,
  text,
  playLabel = 'Read Aloud',
}: SpeechPlaybackControlsProps) {
  const speechStatus = useSpeechStore((s) => s.speechStatus);
  const activeSpeechId = useSpeechStore((s) => s.activeSpeechId);
  const speechError = useSpeechStore((s) => s.speechError);

  const isThis = activeSpeechId === speechId;
  const isPlaying = isThis && speechStatus === 'playing';
  const isPaused = isThis && speechStatus === 'paused';

  useEffect(() => {
    return () => {
      void stopSpeech({ ownerId });
    };
  }, [ownerId]);

  return (
    <View className="gap-xs">
      <View className="flex-row flex-wrap items-center gap-sm">
        <Pressable
          onPress={() => {
            if (isPlaying) {
              void pauseSpeechPlayback();
            } else if (isPaused) {
              void resumeSpeechPlayback();
            } else {
              void speakAccessible(text, { id: speechId, ownerId, force: true });
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={
            isPlaying
              ? Platform.OS === 'ios'
                ? 'Pause spoken audio'
                : 'Pause reading'
              : isPaused
                ? Platform.OS === 'ios'
                  ? 'Resume spoken audio'
                  : 'Restart spoken audio'
                : playLabel
          }
          className="flex-1 min-h-11 px-compact py-sm rounded-input bg-pale-mint border border-border flex-row items-center justify-center gap-xs active:bg-soft-mint"
        >
          <MaterialIcons
            name={isPlaying ? 'pause' : isPaused ? 'play-arrow' : 'volume-up'}
            size={18}
            color={Colors.primary}
          />
          <Text className="font-label-bold text-label-sm text-on-surface" numberOfLines={1}>
            {isPlaying ? 'Pause' : isPaused ? (Platform.OS === 'ios' ? 'Resume' : 'Replay') : playLabel}
          </Text>
        </Pressable>

        {isPlaying || isPaused ? (
          <Pressable
            onPress={() => void stopSpeech({ ownerId })}
            accessibilityRole="button"
            accessibilityLabel="Stop spoken audio"
            className="min-h-11 px-compact py-sm rounded-input bg-pure-white border border-border flex-row items-center justify-center gap-xs active:bg-soft-sky"
          >
            <MaterialIcons name="stop" size={18} color={Colors.onSurfaceVariant} />
            <Text className="font-label-bold text-label-sm text-on-surface-variant">Stop</Text>
          </Pressable>
        ) : null}

        {isThis && speechStatus === 'completed' ? (
          <Pressable
            onPress={() => void replayLastSpeech({ ownerId })}
            accessibilityRole="button"
            accessibilityLabel="Replay spoken audio"
            className="min-h-11 px-compact py-sm rounded-input bg-pure-white border border-border flex-row items-center justify-center gap-xs active:bg-pale-mint"
          >
            <MaterialIcons name="replay" size={18} color={Colors.primary} />
            <Text className="font-label-bold text-label-sm text-primary">Replay</Text>
          </Pressable>
        ) : null}
      </View>

      {isThis && (speechStatus === 'playing' || speechStatus === 'paused' || speechStatus === 'error') ? (
        <Text
          accessibilityLiveRegion="polite"
          className={`font-body text-body-sm ${
            speechStatus === 'error' ? 'text-error' : 'text-on-surface-variant'
          }`}
        >
          {speechStatus === 'playing'
            ? 'Speaking content aloud...'
            : speechStatus === 'paused'
              ? Platform.OS === 'ios'
                ? 'Speech paused.'
                : 'Speech paused cleanly (tap Replay to hear again).'
              : speechError ?? 'Unable to play spoken audio.'}
        </Text>
      ) : null}
    </View>
  );
}
