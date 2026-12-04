import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/feedback/FeedbackStates';
import { AppHeader } from '@/components/ui/AppHeader';
import { IconButton, PrimaryButton } from '@/components/ui/Buttons';
import { ConfirmationModal } from '@/components/ui/InteractiveControls';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { PatternCard } from '@/features/haptics/components/PatternCard';
import { playHapticSegments, stopPlayback } from '@/features/haptics/playback/coordinator';
import {
  useCustomPatterns,
  useDeleteCustomPatternMutation,
  useFavoritePatternIds,
  useToggleFavoriteMutation,
} from '@/hooks/useDataQueries';
import { usePlaybackLifecycle } from '@/hooks/usePlaybackLifecycle';
import { useEditorStore } from '@/store/editorStore';
import { usePlaybackStore } from '@/store/playbackStore';

export default function CustomPatternsListScreen() {
  usePlaybackLifecycle();
  const router = useRouter();
  const { data: customPatterns = [] } = useCustomPatterns();
  const { data: favoriteIds = [] } = useFavoritePatternIds();
  const toggleFav = useToggleFavoriteMutation();
  const deleteMutation = useDeleteCustomPatternMutation();
  const loadPattern = useEditorStore((s) => s.loadPattern);

  const playbackStatus = usePlaybackStore((s) => s.status);
  const activePatternId = usePlaybackStore((s) => s.activePatternId);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const handleNew = () => {
    loadPattern(null);
    router.push('/patterns/custom/editor');
  };

  return (
    <ScreenContainer scroll={false}>
      <AppHeader
        title="Custom Patterns"
        subtitle="Personal tactile signals distinct from official codes."
        showBack
        rightSlot={
          <IconButton
            icon="add"
            accessibilityLabel="Create new custom pattern"
            onPress={handleNew}
          />
        }
      />

      <View className="px-section flex-1 gap-compact">
        <PrimaryButton label="Create Pattern" icon="add" onPress={handleNew} />

        <FlatList
          data={customPatterns}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ gap: 12, paddingBottom: 32, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <PatternCard
              pattern={item}
              isFavorite={favoriteIds.includes(item.id)}
              isPlaying={playbackStatus === 'playing' && activePatternId === item.id}
              onPress={() => {
                loadPattern(item);
                router.push('/patterns/custom/editor');
              }}
              onPlayToggle={() => {
                if (playbackStatus === 'playing' && activePatternId === item.id) {
                  stopPlayback('stopped');
                } else {
                  playHapticSegments(item.id, item.segments);
                }
              }}
              onToggleFavorite={() => toggleFav.mutate(item.id)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="tune"
              title="No custom patterns yet"
              description="Build your own vibration sequence for doorbells, timers, or personal reminders."
              actionLabel="Create Your First Pattern"
              onAction={handleNew}
            />
          }
        />
      </View>

      <ConfirmationModal
        visible={pendingDeleteId !== null}
        title="Delete Custom Pattern?"
        message="This custom pattern will be removed permanently."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (pendingDeleteId) {
            await deleteMutation.mutateAsync(pendingDeleteId);
          }
          setPendingDeleteId(null);
        }}
        onCancel={() => setPendingDeleteId(null)}
      />
    </ScreenContainer>
  );
}
