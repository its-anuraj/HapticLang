import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/feedback/FeedbackStates';
import { AppHeader } from '@/components/ui/AppHeader';
import { IconButton, PrimaryButton, SectionHeader } from '@/components/ui/Buttons';
import { ProgressBar } from '@/components/ui/InteractiveControls';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { EXAMPLE_MESSAGES, findOfficialPatternById, OFFICIAL_PATTERNS } from '@/constants/patterns';
import { encodeSemanticMeaning } from '@/features/haptics/engine/encoder';
import { playHapticPattern, playHapticSegments, stopPlayback } from '@/features/haptics/playback/coordinator';
import {
  useCustomPatterns,
  useFavoritePatternIds,
  useLearningStats,
  useNotificationEvents,
  useTranslationHistory,
} from '@/hooks/useDataQueries';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { usePlaybackLifecycle } from '@/hooks/usePlaybackLifecycle';
import { useNotificationStore } from '@/store/notificationStore';
import { usePlaybackStore } from '@/store/playbackStore';
import { useTranslatorStore } from '@/store/translatorStore';
import { Colors } from '@/theme/tokens';
import { formatRelativeTimestamp, getGreetingByTime } from '@/utils/date';

export default function HomeScreen() {
  usePlaybackLifecycle();
  const router = useRouter();
  const { isConnected } = useNetworkStatus();
  const startDraftFromHome = useTranslatorStore((s) => s.startDraftFromHome);
  const [draft, setDraft] = useState('');
  const [sampleIdx, setSampleIdx] = useState(0);

  const playbackStatus = usePlaybackStore((s) => s.status);
  const activePatternId = usePlaybackStore((s) => s.activePatternId);
  const notificationStatus = useNotificationStore((s) => s.status);

  const { data: history = [] } = useTranslationHistory();
  const { data: customPatterns = [] } = useCustomPatterns();
  const { data: favoriteIds = [] } = useFavoritePatternIds();
  const { data: notificationEvents = [] } = useNotificationEvents(5);
  const { analytics } = useLearningStats();

  const favoritePatterns = useMemo(() => {
    const all = [...OFFICIAL_PATTERNS, ...customPatterns];
    return all.filter((p) => favoriteIds.includes(p.id)).slice(0, 4);
  }, [customPatterns, favoriteIds]);

  const handleInsertSample = () => {
    const sample = EXAMPLE_MESSAGES[sampleIdx % EXAMPLE_MESSAGES.length];
    setDraft(sample);
    setSampleIdx((i) => i + 1);
  };

  const handleTranslateNavigate = () => {
    startDraftFromHome(draft.trim() || EXAMPLE_MESSAGES[0]);
    router.push('/translator');
  };

  const handlePlayFavoriteOrPattern = async (id: string) => {
    if (playbackStatus === 'playing' && activePatternId === id) {
      stopPlayback('stopped');
      return;
    }
    const found =
      findOfficialPatternById(id) ?? customPatterns.find((c) => c.id === id);
    if (!found) return;
    await playHapticSegments(found.id, found.segments);
  };

  const handlePlayHistoryItem = async (item: (typeof history)[number]) => {
    const patternKey = item.id;
    if (playbackStatus === 'playing' && activePatternId === patternKey) {
      stopPlayback('stopped');
      return;
    }
    const encoded = encodeSemanticMeaning({
      eventType: item.eventType,
      direction: item.direction,
      urgency: item.urgency,
      distance: item.distance,
    });
    if (!encoded.playable) return;
    await playHapticPattern({ ...encoded, patternId: patternKey });
  };

  const learnedCount = analytics.masteredPatternIds.length;
  const totalOfficial = OFFICIAL_PATTERNS.length;
  const progressPct = totalOfficial > 0 ? Math.round((learnedCount / totalOfficial) * 100) : 0;

  return (
    <ScreenContainer bottomInsetPad={96}>
      <AppHeader
        showBrand
        title={getGreetingByTime()}
        subtitle="Feel the information around you."
        rightSlot={
          <View className="flex-row items-center gap-sm">
            <View
              className={`px-compact py-minimal rounded-full border ${
                isConnected
                  ? 'bg-soft-mint border-border'
                  : 'bg-soft-sky border-border'
              }`}
            >
              <Text
                className={`font-label text-label-xs ${
                  isConnected ? 'text-on-soft-mint' : 'text-on-soft-sky'
                }`}
              >
                {isConnected ? 'Ready' : 'Offline'}
              </Text>
            </View>
            <IconButton
              icon="person"
              accessibilityLabel="Profile and Settings"
              onPress={() => router.push('/profile')}
            />
          </View>
        }
      />

      <View className="px-section gap-lg">
        {/* Main Feature Card: Convert Message to Touch */}
        <View className="bg-pure-white border border-border rounded-md p-section gap-standard">
          <View className="gap-minimal">
            <Text className="font-headline text-headline-md text-on-surface">
              Convert Message to Touch
            </Text>
            <Text className="font-body text-body-sm text-on-surface-variant">
              Turn meaningful messages into simple tactile patterns.
            </Text>
          </View>

          <View className="relative">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Enter a message you want to feel..."
              placeholderTextColor={Colors.mutedText}
              multiline
              numberOfLines={3}
              maxLength={500}
              textAlignVertical="top"
              accessibilityLabel="Message to translate into a haptic pattern"
              className="w-full min-h-[88px] p-standard pr-14 rounded-input bg-surface border border-border font-body text-body-md text-on-surface"
            />
            <View className="absolute right-2 bottom-2">
              <IconButton
                icon={draft.length > 0 ? 'close' : 'auto-fix-high'}
                accessibilityLabel={draft.length > 0 ? 'Clear draft' : 'Insert sample message'}
                onPress={() => {
                  if (draft.length > 0) setDraft('');
                  else handleInsertSample();
                }}
              />
            </View>
          </View>

          <PrimaryButton
            label="Translate Message"
            icon="vibration"
            onPress={handleTranslateNavigate}
          />
        </View>

        {/* Quick Actions */}
        <View className="gap-compact">
          <SectionHeader title="Quick Actions" />
          <View className="flex-row gap-compact">
            <Pressable
              onPress={() => router.push('/patterns')}
              accessibilityRole="button"
              accessibilityLabel="Explore Patterns"
              className="flex-1 bg-pure-white border border-border rounded-md p-compact justify-between gap-compact min-h-[104px] active:bg-pale-mint"
            >
              <View className="w-9 h-9 rounded-sm bg-soft-mint items-center justify-center">
                <MaterialIcons name="grid-view" size={20} color={Colors.primary} />
              </View>
              <Text className="font-label text-label-md text-on-surface">Explore Patterns</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(tabs)/learn')}
              accessibilityRole="button"
              accessibilityLabel="Start Learning"
              className="flex-1 bg-pure-white border border-border rounded-md p-compact justify-between gap-compact min-h-[104px] active:bg-pale-mint"
            >
              <View className="w-9 h-9 rounded-sm bg-soft-sky items-center justify-center">
                <MaterialIcons name="school" size={20} color={Colors.onSoftSky} />
              </View>
              <Text className="font-label text-label-md text-on-surface">Start Learning</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/patterns/custom')}
              accessibilityRole="button"
              accessibilityLabel="Create Pattern"
              className="flex-1 bg-pure-white border border-border rounded-md p-compact justify-between gap-compact min-h-[104px] active:bg-pale-mint"
            >
              <View className="w-9 h-9 rounded-sm bg-pale-mint items-center justify-center">
                <MaterialIcons name="tune" size={20} color={Colors.primary} />
              </View>
              <Text className="font-label text-label-md text-on-surface">Create Pattern</Text>
            </Pressable>
          </View>
        </View>

        {/* Live Android Notification Alerts */}
        <Pressable
          onPress={() => router.push('/(tabs)/notifications' as never)}
          accessibilityRole="button"
          accessibilityLabel="Open Android notification tactile alerts and monitored apps"
          className="bg-pure-white border border-border rounded-md p-standard gap-sm active:bg-pale-mint"
        >
          <View className="flex-row items-center justify-between gap-compact">
            <View className="flex-row items-center gap-compact flex-1">
              <View className="w-10 h-10 rounded-sm bg-soft-mint items-center justify-center">
                <MaterialIcons
                  name={
                    notificationStatus.supported && notificationStatus.permissionGranted
                      ? 'notifications-active'
                      : 'notifications'
                  }
                  size={20}
                  color={Colors.primary}
                />
              </View>
              <View className="flex-1">
                <Text className="font-headline text-headline-sm text-on-surface">
                  Notification Alerts
                </Text>
                <Text className="font-body text-body-sm text-on-surface-variant" numberOfLines={2}>
                  {!notificationStatus.supported
                    ? 'Configure on-device alert rules and view notification history.'
                    : !notificationStatus.permissionGranted
                      ? 'Grant Android Notification Access to feel allowed alerts privately.'
                      : `${notificationStatus.monitoredPackages.length} monitored apps · ${notificationEvents.length} recent events`}
                </Text>
              </View>
            </View>
            <View
              className={`px-compact py-minimal rounded-full ${
                notificationStatus.supported && notificationStatus.permissionGranted
                  ? 'bg-soft-mint'
                  : 'bg-soft-sky'
              }`}
            >
              <Text
                className={`font-label text-label-sm ${
                  notificationStatus.supported && notificationStatus.permissionGranted
                    ? 'text-on-soft-mint'
                    : 'text-on-soft-sky'
                }`}
              >
                {!notificationStatus.supported
                  ? 'Setup Info'
                  : !notificationStatus.permissionGranted
                    ? 'Needs Access'
                    : notificationStatus.serviceConnected
                      ? 'Active'
                      : 'Rebind'}
              </Text>
            </View>
          </View>
        </Pressable>

        {/* Learning Progress Snapshot */}
        <Pressable
          onPress={() => router.push('/(tabs)/learn')}
          accessibilityRole="button"
          accessibilityLabel="View learning progress"
          className="bg-pure-white border border-border rounded-md p-standard gap-compact active:bg-pale-mint"
        >
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="font-label text-label-sm text-on-surface-variant">
                Tactile Vocabulary Progress
              </Text>
              <Text className="font-headline text-headline-sm text-on-surface">
                {learnedCount} / {totalOfficial} patterns practiced
              </Text>
            </View>
            <Text
              className="font-label-bold text-label-md text-primary"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {analytics.totalSessions > 0 ? `${analytics.overallAccuracy}% acc` : 'Start'}
            </Text>
          </View>
          <ProgressBar
            progress={progressPct}
            accessibilityLabel={`Tactile vocabulary progress ${progressPct}%`}
          />
        </Pressable>

        {/* Favourite Patterns (P1.3) */}
        {favoritePatterns.length > 0 ? (
          <View className="gap-compact">
            <SectionHeader
              title="Favourites"
              actionLabel="Library"
              onAction={() => router.push('/patterns')}
            />
            <View className="gap-sm">
              {favoritePatterns.map((p) => {
                const playing = playbackStatus === 'playing' && activePatternId === p.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => handlePlayFavoriteOrPattern(p.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Play favourite pattern ${p.name}`}
                    className="bg-pure-white border border-border rounded-md px-standard py-compact flex-row items-center justify-between gap-compact active:bg-pale-mint"
                  >
                    <View className="flex-row items-center gap-compact flex-1">
                      <View className="w-10 h-10 rounded-sm bg-soft-mint items-center justify-center">
                        <MaterialIcons name="bookmark" size={20} color={Colors.primary} />
                      </View>
                      <View className="flex-1">
                        <Text className="font-label-bold text-label-lg text-on-surface">
                          {p.name}
                        </Text>
                        <Text className="font-body text-body-sm text-on-surface-variant" numberOfLines={1}>
                          {p.category} · {p.pulseSequenceText}
                        </Text>
                      </View>
                    </View>
                    <MaterialIcons
                      name={playing ? 'stop-circle' : 'play-circle-outline'}
                      size={26}
                      color={playing ? Colors.primary : Colors.onSurfaceVariant}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Recent Activity */}
        <View className="gap-compact">
          <SectionHeader
            title="Recent Activity"
            actionLabel="View all"
            onAction={() => router.push('/(tabs)/history')}
          />
          {history.length === 0 ? (
            <EmptyState
              icon="vibration"
              title="No recent translations yet"
              description="Translate a message or explore a pattern from the library to feel it here."
              actionLabel="Explore Pattern Library"
              onAction={() => router.push('/patterns')}
            />
          ) : (
            <View className="gap-sm">
              {history.slice(0, 3).map((item) => {
                const playing = playbackStatus === 'playing' && activePatternId === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handlePlayHistoryItem(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Replay ${item.originalMessage}`}
                    className="bg-pure-white border border-border rounded-md px-standard py-compact flex-row items-center justify-between gap-compact active:bg-pale-mint"
                  >
                    <View className="flex-row items-center gap-compact flex-1">
                      <View className="w-10 h-10 rounded-sm bg-soft-mint items-center justify-center">
                        <MaterialIcons name="vibration" size={20} color={Colors.primary} />
                      </View>
                      <View className="flex-1">
                        <Text
                          className="font-label-bold text-label-lg text-on-surface"
                          numberOfLines={1}
                        >
                          {item.originalMessage}
                        </Text>
                        <Text className="font-body text-body-sm text-on-surface-variant">
                          {item.eventType.replace('_', ' ')} · {formatRelativeTimestamp(item.createdAt)}
                        </Text>
                      </View>
                    </View>
                    <MaterialIcons
                      name={playing ? 'stop-circle' : 'play-circle-outline'}
                      size={26}
                      color={playing ? Colors.primary : Colors.onSurfaceVariant}
                    />
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <Text className="font-body text-body-sm text-on-surface-variant text-center pt-sm">
          Communication beyond screens and sound.
        </Text>
      </View>
    </ScreenContainer>
  );
}
