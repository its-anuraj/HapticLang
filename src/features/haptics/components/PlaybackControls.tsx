import React from 'react';
import { Text, View } from 'react-native';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { Toast } from '@/components/ui/InteractiveControls';
import { DeviceHapticCapabilities, PlaybackStatus } from '@/types/haptics';

interface PlaybackControlsProps {
  isPlaying: boolean;
  playable: boolean;
  status: PlaybackStatus;
  statusMessage: string | null;
  capabilities: DeviceHapticCapabilities | null;
  isFavorite?: boolean;
  onPlayOrStop: () => void;
  onReplay: () => void;
  onSave?: () => void;
  onCustomize?: () => void;
  saveLabel?: string;
  saving?: boolean;
}

export function PlaybackControls({
  isPlaying,
  playable,
  status,
  statusMessage,
  capabilities,
  isFavorite = false,
  onPlayOrStop,
  onReplay,
  onSave,
  onCustomize,
  saveLabel,
  saving = false,
}: PlaybackControlsProps) {
  const toastTone =
    status === 'error'
      ? 'error'
      : status === 'unsupported'
        ? 'warning'
        : status === 'stopped'
          ? 'info'
          : 'success';
  const showToast = Boolean(
    statusMessage &&
      status !== 'idle' &&
      status !== 'validating' &&
      status !== 'stopping'
  );

  const resolvedSaveLabel = saveLabel ?? (isFavorite ? 'Saved' : 'Save');

  return (
    <View className="gap-compact">
      <PrimaryButton
        label={isPlaying ? 'Stop Playback' : 'Play Pattern'}
        icon={isPlaying ? 'stop' : 'play-arrow'}
        disabled={!playable}
        onPress={onPlayOrStop}
      />

      <View className="flex-row gap-sm">
        <View className="flex-1">
          <SecondaryButton
            label="Replay"
            icon="replay"
            compact
            disabled={!playable}
            onPress={onReplay}
          />
        </View>
        {onSave ? (
          <View className="flex-1">
            <SecondaryButton
              label={resolvedSaveLabel}
              icon={isFavorite ? 'bookmark' : 'bookmark-border'}
              compact
              disabled={saving}
              tone={isFavorite ? 'mint' : 'default'}
              onPress={onSave}
            />
          </View>
        ) : null}
        {onCustomize ? (
          <View className="flex-1">
            <SecondaryButton
              label="Customize"
              icon="tune"
              compact
              onPress={onCustomize}
            />
          </View>
        ) : null}
      </View>

      {showToast && statusMessage ? <Toast message={statusMessage} tone={toastTone} /> : null}

      <Text className="font-body text-body-sm text-on-surface-variant text-center pt-minimal">
        {capabilities?.reason ?? 'Vibration output may vary depending on your device.'}
      </Text>
    </View>
  );
}
