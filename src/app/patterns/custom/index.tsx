import React from 'react';
import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/feedback/FeedbackStates';
import { AppHeader } from '@/components/ui/AppHeader';
import { IconButton, PrimaryButton } from '@/components/ui/Buttons';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { PatternCard } from '@/features/haptics/components/PatternCard';
import { playHapticSegments, stopPlayback } from '@/features/haptics/playback/coordinator';
import {
  useCustomPatterns,
  useFavoritePatternIds,
  useToggleFavoriteMutation,
} from '@/hooks/useDataQueries';
import { usePlaybackLifecycle } from '@/hooks/usePlaybackLifecycle';
import { useEditorStore } from '@/store/editorStore';
import { usePlaybackStore } from '@/store/playbackStore';

export default function CustomPatternsListScreen() {
  const playbackOwnerId = usePlaybackLifecycle('screen_custom_patterns');
  const router = useRouter();
  const { data: customPatterns = [] } = useCustomPatterns();
  const { data: favoriteIds = [] } = useFavoritePatternIds();
  const toggleFav = useToggleFavoriteMutation();
  const loadPattern = useEditorStore((s) => s.loadPattern);

  const playbackStatus = usePlaybackStore((s) => s.status);
  const activePatternId = usePlaybackStore((s) => s.activePatternId);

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
                  stopPlayback('stopped', { ownerId: playbackOwnerId });
                } else {
                  void playHapticSegments(item.id, item.segments, {
                    ownerId: playbackOwnerId,
                    source: 'user',
                  });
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

    </ScreenContainer>
  );
}
