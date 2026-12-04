import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/feedback/FeedbackStates';
import { AppHeader } from '@/components/ui/AppHeader';
import { SecondaryButton } from '@/components/ui/Buttons';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Toast } from '@/components/ui/InteractiveControls';
import {
  DIRECTION_LABELS,
  DISTANCE_LABELS,
  URGENCY_LABELS,
} from '@/features/haptics/codebook/v1';
import { PlaybackControls } from '@/features/haptics/components/PlaybackControls';
import { PulseTimeline } from '@/features/haptics/components/PulseTimeline';
import { getNavigationIconName } from '@/features/haptics/engine/encoder';
import { formatDurationCompact } from '@/features/haptics/engine/validator';
import { playHapticPattern, stopPlayback } from '@/features/haptics/playback/coordinator';
import {
  useAddHistoryMutation,
  useFavoritePatternIds,
  useToggleFavoriteMutation,
} from '@/hooks/useDataQueries';
import { usePlaybackLifecycle } from '@/hooks/usePlaybackLifecycle';
import { useEditorStore } from '@/store/editorStore';
import { usePlaybackStore } from '@/store/playbackStore';
import { useTranslatorStore } from '@/store/translatorStore';
import { Colors } from '@/theme/tokens';

export default function HapticResultScreen() {
  usePlaybackLifecycle();
  const router = useRouter();
  const { generatedPattern, messageInput, aiResult } = useTranslatorStore();
  const { loadPattern } = useEditorStore();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const status = usePlaybackStore((s) => s.status);
  const activePatternId = usePlaybackStore((s) => s.activePatternId);
  const activeSegmentIndex = usePlaybackStore((s) => s.activeSegmentIndex);
  const statusMessage = usePlaybackStore((s) => s.statusMessage);
  const capabilities = usePlaybackStore((s) => s.capabilities);

  const { data: favoriteIds = [] } = useFavoritePatternIds();
  const toggleFav = useToggleFavoriteMutation();
  const addHistory = useAddHistoryMutation();

  if (!generatedPattern) {
    return (
      <ScreenContainer>
        <AppHeader title="Your Haptic Pattern" showBack />
        <View className="px-section pt-lg">
          <EmptyState
            icon="vibration"
            title="No pattern generated yet"
            description="Enter a message or pick semantic parameters first to compile a deterministic vibration waveform."
            actionLabel="Translate a Message"
            onAction={() => router.replace('/(tabs)/create')}
          />
        </View>
      </ScreenContainer>
    );
  }

  const isThisPlaying =
    status === 'playing' && activePatternId === generatedPattern.patternId;
  const isFav = favoriteIds.includes(generatedPattern.patternId);

  const handlePlayToggle = async () => {
    if (isThisPlaying) {
      stopPlayback('stopped');
      return;
    }
    await playHapticPattern(generatedPattern);
  };

  const handleSaveHistory = async () => {
    const cleanMsg = messageInput.trim() || generatedPattern.description;
    await addHistory.mutateAsync({
      originalMessage: cleanMsg,
      eventType: generatedPattern.semantic.eventType,
      direction: generatedPattern.semantic.direction,
      urgency: generatedPattern.semantic.urgency,
      distance: generatedPattern.semantic.distance,
      confidence: aiResult?.confidence ?? null,
      patternId: generatedPattern.patternId,
      codebookVersion: generatedPattern.codebookVersion,
    });
    if (generatedPattern.playable) {
      await toggleFav.mutateAsync(generatedPattern.patternId);
    }
    setSavedNotice(`${generatedPattern.name} saved to your local history.`);
  };

  const handleCustomize = () => {
    loadPattern({
      id: generatedPattern.patternId,
      name: generatedPattern.name,
      category: generatedPattern.category,
      meaning: generatedPattern.description,
      description: generatedPattern.description,
      semantic: generatedPattern.semantic,
      codebookVersion: generatedPattern.codebookVersion,
      segments:
        generatedPattern.segments.length > 0
          ? generatedPattern.segments
          : [{ type: 'pulse', durationMs: 180, amplitude: 200, label: 'Short' }],
      totalDurationMs: generatedPattern.totalDurationMs,
      pulseSequenceText: generatedPattern.pulseSequenceText,
      isCustom: false,
      iconName: 'tune',
    });
    router.push('/patterns/custom/editor');
  };

  return (
    <ScreenContainer bottomInsetPad={40}>
      <AppHeader
        title="Your Haptic Pattern"
        showBack
        backLabel="Back to Create Haptic Message"
        badgeText={generatedPattern.playable ? `v${generatedPattern.codebookVersion}` : 'Unsupported'}
        badgeTone={generatedPattern.playable ? 'mint' : 'warning'}
      />

      <View className="px-section gap-section">
        {/* Pattern Identity & Semantic Attributes */}
        <View className="bg-pure-white border border-border rounded-md p-section gap-standard">
          <View className="flex-row items-start justify-between gap-compact">
            <View className="flex-1 gap-minimal">
              <Text className="font-label text-label-sm text-primary">
                {generatedPattern.category}
              </Text>
              <Text className="font-headline text-headline-lg text-on-surface">
                {generatedPattern.name}
              </Text>
              <Text className="font-body text-body-sm text-on-surface-variant">
                {generatedPattern.description}
              </Text>
            </View>
            <View className="w-12 h-12 rounded-md bg-soft-mint items-center justify-center">
              <MaterialIcons
                name={getNavigationIconName(generatedPattern.semantic) as never}
                size={24}
                color={Colors.primary}
              />
            </View>
          </View>

          <View className="flex-row gap-sm pt-sm border-t border-border">
            <View className="flex-1 bg-pale-mint rounded-sm p-compact gap-minimal">
              <Text className="font-label text-label-sm text-on-surface-variant">Direction</Text>
              <Text className="font-label-bold text-label-lg text-on-surface">
                {DIRECTION_LABELS[generatedPattern.semantic.direction]}
              </Text>
            </View>
            <View className="flex-1 bg-pale-mint rounded-sm p-compact gap-minimal">
              <Text className="font-label text-label-sm text-on-surface-variant">Distance</Text>
              <Text className="font-label-bold text-label-lg text-on-surface">
                {DISTANCE_LABELS[generatedPattern.semantic.distance]}
              </Text>
            </View>
            <View className="flex-1 bg-pale-mint rounded-sm p-compact gap-minimal">
              <Text className="font-label text-label-sm text-on-surface-variant">Urgency</Text>
              <Text className="font-label-bold text-label-lg text-on-surface">
                {URGENCY_LABELS[generatedPattern.semantic.urgency]}
              </Text>
            </View>
          </View>
        </View>

        {/* Pulse Timeline Card */}
        <View className="bg-pure-white border border-border rounded-md p-section gap-standard">
          <View className="flex-row items-center justify-between gap-compact">
            <Text className="font-headline text-headline-sm text-on-surface">Pulse Timeline</Text>
            <Text
              className="font-label text-label-sm text-on-surface-variant"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {formatDurationCompact(generatedPattern.totalDurationMs)} total
            </Text>
          </View>

          <PulseTimeline
            segments={generatedPattern.segments}
            activeSegmentIndex={isThisPlaying ? activeSegmentIndex : null}
          />

          <View className="bg-pale-mint rounded-sm px-standard py-compact">
            <Text className="font-body text-body-md text-on-surface">
              {generatedPattern.pulseSequenceText}
            </Text>
          </View>
        </View>

        {generatedPattern.playable ? (
          <PlaybackControls
            isPlaying={isThisPlaying}
            playable={generatedPattern.playable}
            status={activePatternId === generatedPattern.patternId ? status : 'idle'}
            statusMessage={
              activePatternId === generatedPattern.patternId ? statusMessage : null
            }
            capabilities={capabilities}
            isFavorite={isFav}
            onPlayOrStop={handlePlayToggle}
            onReplay={() => playHapticPattern(generatedPattern)}
            onSave={handleSaveHistory}
            onCustomize={handleCustomize}
            saveLabel="Save"
          />
        ) : (
          <View className="gap-compact">
            <Toast
              tone="warning"
              message="No vibration was generated because the event meaning is currently set to Unsupported. Edit the semantic fields to pick a supported meaning."
            />
            <SecondaryButton
              label="Edit Semantic Meaning"
              icon="edit"
              onPress={() => router.back()}
            />
          </View>
        )}

        {savedNotice ? <Toast message={savedNotice} tone="success" /> : null}
      </View>
    </ScreenContainer>
  );
}
