import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ErrorState } from '@/components/feedback/FeedbackStates';
import { AppHeader } from '@/components/ui/AppHeader';
import { PrimaryButton, SecondaryButton, SectionHeader } from '@/components/ui/Buttons';
import { ProgressBar, QuizOption, Toast } from '@/components/ui/InteractiveControls';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { PulseTimeline } from '@/features/haptics/components/PulseTimeline';
import {
  playEnginePattern,
  stopPlayback,
} from '@/features/haptics/playback/coordinator';
import {
  computeLevelProgressSummary,
  getCurriculumLevelById,
  HAPTIC_CURRICULUM_LEVELS,
} from '@/features/learning/curriculum';
import {
  useLessonProgress,
  useRecordLessonProgressMutation,
} from '@/hooks/useDataQueries';
import { usePlaybackLifecycle } from '@/hooks/usePlaybackLifecycle';
import { speakAccessible, stopSpeech } from '@/services/voice/speechService';
import { usePlaybackStore } from '@/store/playbackStore';
import { Colors } from '@/theme/tokens';

export default function LessonDetailScreen() {
  const playbackOwnerId = usePlaybackLifecycle('screen_learn_level');
  const router = useRouter();
  const { levelId = 'level-1', lessonId } = useLocalSearchParams<{
    levelId?: string;
    lessonId?: string;
  }>();

  const level = useMemo(() => getCurriculumLevelById(levelId), [levelId]);
  const { data: progressRecords = [] } = useLessonProgress();
  const recordAttemptMutation = useRecordLessonProgressMutation();

  const playbackStatus = usePlaybackStore((s) => s.status);
  const activePatternId = usePlaybackStore((s) => s.activePatternId);
  const activeSegmentIndex = usePlaybackStore((s) => s.activeSegmentIndex);
  const statusMessage = usePlaybackStore((s) => s.statusMessage);

  const initialIdx = useMemo(() => {
    if (!level || !lessonId) return 0;
    const found = level.lessons.findIndex((l) => l.lessonId === lessonId);
    return found >= 0 ? found : 0;
  }, [level, lessonId]);

  const routeKey = `${levelId}:${lessonId ?? ''}`;
  const [uiState, setUiState] = useState<{
    routeKey: string;
    lessonIndex: number;
    selectedChoiceIdx: number | null;
    submittedChoiceIdx: number | null;
  }>({
    routeKey,
    lessonIndex: initialIdx,
    selectedChoiceIdx: null,
    submittedChoiceIdx: null,
  });

  const isSameRoute = uiState.routeKey === routeKey;
  const lessonIndex = isSameRoute ? uiState.lessonIndex : initialIdx;
  const selectedChoiceIdx = isSameRoute ? uiState.selectedChoiceIdx : null;
  const submittedChoiceIdx = isSameRoute ? uiState.submittedChoiceIdx : null;

  useEffect(() => {
    return () => {
      void stopSpeech();
    };
  }, []);

  if (!level) {
    return (
      <ScreenContainer>
        <AppHeader title="Lesson Unavailable" showBack />
        <View className="px-section">
          <ErrorState
            message="We could not find that curriculum level. Choose a level from the Learn tab."
            retryLabel="Back to Learn"
            onRetry={() => router.replace('/(tabs)/learn')}
          />
        </View>
      </ScreenContainer>
    );
  }

  const lesson = level.lessons[lessonIndex] ?? level.lessons[0];
  const levelSummary = computeLevelProgressSummary(level, progressRecords);
  const progressMap = new Map(progressRecords.map((r) => [r.lessonId, r]));
  const currentProgress = progressMap.get(lesson.lessonId);

  const isPlayingPrimary =
    playbackStatus === 'playing' && activePatternId === lesson.primaryPattern.patternId;
  const isPlayingContrast =
    playbackStatus === 'playing' &&
    lesson.contrastPattern !== null &&
    activePatternId === lesson.contrastPattern.patternId;

  const activeTimelineIndex = isPlayingPrimary ? activeSegmentIndex : null;
  const chosenOption =
    submittedChoiceIdx !== null ? lesson.choices[submittedChoiceIdx] ?? null : null;

  const handleSelectLesson = (idx: number) => {
    stopPlayback('idle', { ownerId: playbackOwnerId });
    void stopSpeech();
    setUiState({
      routeKey,
      lessonIndex: idx,
      selectedChoiceIdx: null,
      submittedChoiceIdx: null,
    });
  };

  const handlePlayNormal = async () => {
    if (isPlayingPrimary) {
      stopPlayback('stopped', { ownerId: playbackOwnerId });
      return;
    }
    await playEnginePattern(lesson.primaryPattern, {
      speed: 'normal',
      source: 'learning',
      ownerId: playbackOwnerId,
    });
  };

  const handlePlaySlow = async () => {
    await playEnginePattern(lesson.primaryPattern, {
      speed: 'slow',
      source: 'learning',
      ownerId: playbackOwnerId,
    });
  };

  const handlePlayContrast = async () => {
    if (!lesson.contrastPattern) return;
    if (isPlayingContrast) {
      stopPlayback('stopped', { ownerId: playbackOwnerId });
      return;
    }
    await playEnginePattern(lesson.contrastPattern, {
      speed: 'normal',
      source: 'learning',
      ownerId: playbackOwnerId,
    });
  };

  const handleSpeakLesson = async () => {
    await speakAccessible(
      `${lesson.spokenScript} ${lesson.feelingHint}`,
      { force: true }
    );
  };

  const handleSubmitChoice = async (choiceIndex: number) => {
    const choice = lesson.choices[choiceIndex];
    if (!choice) return;

    setUiState({
      routeKey,
      lessonIndex,
      selectedChoiceIdx: choiceIndex,
      submittedChoiceIdx: choiceIndex,
    });

    AccessibilityInfo.announceForAccessibility?.(choice.feedback);
    void speakAccessible(choice.feedback, { force: false });

    await recordAttemptMutation.mutateAsync({
      lessonId: lesson.lessonId,
      levelId: level.id,
      passed: choice.isCorrect,
      score: choice.isCorrect ? 100 : 40,
    });
  };

  const handleNextStep = () => {
    stopPlayback('idle', { ownerId: playbackOwnerId });
    void stopSpeech();
    if (lessonIndex + 1 < level.lessons.length) {
      handleSelectLesson(lessonIndex + 1);
      return;
    }
    const nextLevel = HAPTIC_CURRICULUM_LEVELS.find(
      (lvl) => lvl.levelNumber === level.levelNumber + 1
    );
    if (nextLevel) {
      router.replace(`/learn/${nextLevel.id}` as never);
    } else {
      router.replace('/(tabs)/learn');
    }
  };

  return (
    <ScreenContainer bottomInsetPad={40}>
      <AppHeader
        title={`Level ${level.levelNumber}: ${level.shortTitle}`}
        subtitle={level.title}
        showBack
        badgeText={`${levelSummary.completedLessons}/${levelSummary.totalLessons}`}
        badgeTone={levelSummary.status === 'completed' ? 'mint' : 'sky'}
      />

      <View className="px-section gap-standard">
        {/* Level Progress & Lesson Stepper */}
        <View className="bg-pure-white border border-border rounded-md p-standard gap-compact">
          <View className="flex-row items-center justify-between">
            <Text className="font-label-bold text-label-md text-on-surface">
              Lesson {lessonIndex + 1} of {level.lessons.length}
            </Text>
            <Text className="font-label text-label-sm text-primary">
              {levelSummary.percentComplete}% complete
            </Text>
          </View>
          <ProgressBar
            progress={levelSummary.percentComplete}
            accessibilityLabel={`Level ${level.levelNumber} progress ${levelSummary.percentComplete}%`}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingTop: 4 }}
          >
            {level.lessons.map((item, idx) => {
              const rec = progressMap.get(item.lessonId);
              const isCompleted = rec?.status === 'completed';
              const active = idx === lessonIndex;
              return (
                <Pressable
                  key={item.lessonId}
                  onPress={() => handleSelectLesson(idx)}
                  accessibilityRole="button"
                  accessibilityLabel={`Lesson ${idx + 1}: ${item.title}${isCompleted ? ', completed' : ''}`}
                  accessibilityState={{ selected: active }}
                  className={`min-h-11 px-standard py-sm rounded-full border flex-row items-center gap-xs ${
                    active
                      ? 'bg-primary border-primary'
                      : isCompleted
                        ? 'bg-soft-mint border-border'
                        : 'bg-pure-white border-border'
                  }`}
                >
                  {isCompleted ? (
                    <MaterialIcons
                      name="check-circle"
                      size={16}
                      color={active ? Colors.onPrimary : Colors.primary}
                    />
                  ) : null}
                  <Text
                    className={`font-label text-label-sm ${
                      active ? 'text-on-primary' : 'text-on-surface'
                    }`}
                  >
                    Lesson {idx + 1}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Lesson Teaching Card */}
        <View className="bg-pure-white border border-border rounded-md p-standard gap-compact">
          <View className="flex-row items-center justify-between gap-sm">
            <Text className="font-headline text-headline-sm text-on-surface flex-1">
              {lesson.title}
            </Text>
            {currentProgress?.status === 'completed' ? (
              <View className="px-sm py-minimal rounded-full bg-soft-mint flex-row items-center gap-minimal">
                <MaterialIcons name="verified" size={14} color={Colors.primary} />
                <Text className="font-label text-label-sm text-on-soft-mint">Done</Text>
              </View>
            ) : null}
          </View>

          <Text className="font-body text-body-md text-on-surface-variant">
            {lesson.conceptExplanation}
          </Text>

          <View className="bg-pale-mint border border-border rounded-input p-compact gap-minimal">
            <Text className="font-label-bold text-label-sm text-on-surface">
              How It Feels ({lesson.primaryPattern.pulseSequenceText})
            </Text>
            <Text className="font-body text-body-sm text-on-surface">
              {lesson.primaryPattern.accessibleDescription}
            </Text>
            <Text className="font-body text-body-sm text-on-surface-variant">
              Tip: {lesson.feelingHint}
            </Text>
          </View>

          <Text className="font-body text-body-sm text-on-surface-variant">
            Real-world use: {lesson.realWorldUseCase}
          </Text>

          <PulseTimeline
            segments={lesson.primaryPattern.segments}
            activeSegmentIndex={activeTimelineIndex}
          />

          <PrimaryButton
            label={isPlayingPrimary ? 'Stop Vibration' : `Feel "${lesson.primaryPattern.name}"`}
            icon={isPlayingPrimary ? 'stop' : 'vibration'}
            onPress={() => void handlePlayNormal()}
          />

          <View className="flex-row gap-sm">
            <View className="flex-1">
              <SecondaryButton
                label="Repeat Slower"
                icon="slow-motion-video"
                tone="mint"
                compact
                onPress={() => void handlePlaySlow()}
              />
            </View>
            <View className="flex-1">
              <SecondaryButton
                label="Speak Guide"
                icon="record-voice-over"
                compact
                onPress={() => void handleSpeakLesson()}
              />
            </View>
          </View>

          {statusMessage &&
          playbackStatus !== 'idle' &&
          playbackStatus !== 'validating' &&
          playbackStatus !== 'stopping' ? (
            <Toast
              message={statusMessage}
              tone={
                playbackStatus === 'error'
                  ? 'error'
                  : playbackStatus === 'unsupported'
                    ? 'info'
                    : 'success'
              }
            />
          ) : null}
        </View>

        {/* Contrast Pair Comparison */}
        {lesson.contrastPattern && lesson.contrastExplanation ? (
          <View className="bg-pure-white border border-border rounded-md p-standard gap-compact">
            <SectionHeader title={`Compare Contrast: ${lesson.contrastPattern.name}`} />
            <Text className="font-body text-body-sm text-on-surface-variant">
              {lesson.contrastExplanation}
            </Text>
            <View className="flex-row items-center justify-between gap-compact bg-surface border border-border rounded-input px-standard py-sm">
              <View className="flex-1 gap-minimal">
                <Text className="font-label-bold text-label-md text-on-surface">
                  {lesson.contrastPattern.name}
                </Text>
                <Text className="font-body text-body-sm text-on-surface-variant">
                  {lesson.contrastPattern.pulseSequenceText}
                </Text>
              </View>
              <PulseTimeline segments={lesson.contrastPattern.segments} compact />
            </View>
            <SecondaryButton
              label={
                isPlayingContrast
                  ? 'Stop Contrast'
                  : `Feel Contrast (${lesson.contrastPattern.name})`
              }
              icon={isPlayingContrast ? 'stop' : 'compare-arrows'}
              compact
              onPress={() => void handlePlayContrast()}
            />
          </View>
        ) : null}

        {/* Interactive Mini Check Exercise */}
        <View className="bg-pure-white border border-border rounded-md p-standard gap-compact">
          <SectionHeader title="Practice Check" />
          <Text className="font-body text-body-md text-on-surface">{lesson.questionPrompt}</Text>

          <SecondaryButton
            label={isPlayingPrimary ? 'Stop Check Pulse' : 'Play Check Vibration'}
            icon={isPlayingPrimary ? 'stop' : 'play-arrow'}
            tone="mint"
            onPress={() => void handlePlayNormal()}
          />

          <View className="gap-sm pt-minimal">
            {lesson.choices.map((choice, idx) => {
              let optionState: 'idle' | 'selected' | 'correct' | 'incorrect' = 'idle';
              if (submittedChoiceIdx !== null) {
                if (choice.isCorrect && (submittedChoiceIdx === idx || !lesson.choices[submittedChoiceIdx]?.isCorrect)) {
                  optionState = 'correct';
                } else if (submittedChoiceIdx === idx && !choice.isCorrect) {
                  optionState = 'incorrect';
                }
              } else if (selectedChoiceIdx === idx) {
                optionState = 'selected';
              }

              return (
                <QuizOption
                  key={`${lesson.lessonId}-opt-${idx}`}
                  label={choice.label}
                  state={optionState}
                  onPress={() => void handleSubmitChoice(idx)}
                />
              );
            })}
          </View>

          {chosenOption ? (
            <Toast
              message={chosenOption.feedback}
              tone={chosenOption.isCorrect ? 'success' : 'warning'}
            />
          ) : null}
        </View>

        {/* Bottom Stepper Actions */}
        <View className="flex-row gap-sm">
          <View className="flex-1">
            <SecondaryButton
              label="Previous"
              icon="arrow-back"
              disabled={lessonIndex === 0}
              onPress={() => handleSelectLesson(Math.max(0, lessonIndex - 1))}
            />
          </View>
          <View className="flex-1">
            <PrimaryButton
              label={
                lessonIndex + 1 < level.lessons.length
                  ? 'Next Lesson'
                  : level.levelNumber < 5
                    ? `Start Level ${level.levelNumber + 1}`
                    : 'Finish Curriculum'
              }
              icon="arrow-forward"
              onPress={handleNextStep}
            />
          </View>
        </View>
      </View>
    </ScreenContainer>
  );
}
