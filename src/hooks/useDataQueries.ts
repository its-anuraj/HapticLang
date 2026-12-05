import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  customPatternsRepository,
  favoritesRepository,
  historyRepository,
  learningRepository,
  lessonProgressRepository,
  notificationRepository,
} from '@/database/repositories';
import {
  computeOverallAnalytics,
  computePerPatternStats,
  selectWeakPatterns,
} from '@/features/learning/engine';
import { ValidatedLearningSession } from '@/schemas/learning';
import { HapticSegment, PatternCategory } from '@/types/haptics';

export const QueryKeys = {
  history: ['local', 'history'] as const,
  customPatterns: ['local', 'customPatterns'] as const,
  favorites: ['local', 'favorites'] as const,
  learningSessions: ['local', 'learningSessions'] as const,
  learningAnswers: ['local', 'learningAnswers'] as const,
  lessonProgress: ['local', 'lessonProgress'] as const,
  notifications: ['local', 'notifications'] as const,
};

export function useLessonProgress() {
  return useQuery({
    queryKey: QueryKeys.lessonProgress,
    queryFn: () => lessonProgressRepository.listAll(),
  });
}

export function useRecordLessonProgressMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { lessonId: string; levelId: string; passed: boolean; score?: number }) =>
      lessonProgressRepository.recordAttempt(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.lessonProgress });
    },
  });
}

export function useNotificationEvents(limit = 80) {
  return useQuery({
    queryKey: QueryKeys.notifications,
    queryFn: () => notificationRepository.list(limit),
  });
}

export function useClearNotificationEventsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationRepository.clearAll(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.notifications });
    },
  });
}

export function useTranslationHistory() {
  return useQuery({
    queryKey: QueryKeys.history,
    queryFn: () => historyRepository.list(100),
  });
}

export function useCustomPatterns() {
  return useQuery({
    queryKey: QueryKeys.customPatterns,
    queryFn: () => customPatternsRepository.list(),
  });
}

export function useFavoritePatternIds() {
  return useQuery({
    queryKey: QueryKeys.favorites,
    queryFn: async () => {
      const items = await favoritesRepository.list();
      return items.map((i) => i.patternId);
    },
  });
}

export function useLearningStats() {
  const sessionsQuery = useQuery({
    queryKey: QueryKeys.learningSessions,
    queryFn: () => learningRepository.listSessions(50),
  });
  const answersQuery = useQuery({
    queryKey: QueryKeys.learningAnswers,
    queryFn: () => learningRepository.listAnswers(),
  });

  const sessions = sessionsQuery.data;
  const answers = answersQuery.data;

  const analytics = useMemo(
    () => computeOverallAnalytics(sessions ?? [], answers ?? []),
    [sessions, answers]
  );

  const patternStats = useMemo(
    () => computePerPatternStats(answers ?? []),
    [answers]
  );

  const weakPatterns = useMemo(
    () => selectWeakPatterns(answers ?? [], 5),
    [answers]
  );

  const refetchSessions = sessionsQuery.refetch;
  const refetchAnswers = answersQuery.refetch;
  const refetch = useCallback(async () => {
    await Promise.all([refetchSessions(), refetchAnswers()]);
  }, [refetchSessions, refetchAnswers]);

  return {
    sessions: sessions ?? [],
    answers: answers ?? [],
    analytics,
    patternStats,
    weakPatterns,
    isLoading: sessionsQuery.isLoading || answersQuery.isLoading,
    refetch,
  };
}

export function useToggleFavoriteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patternId: string) => favoritesRepository.toggle(patternId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.favorites });
    },
  });
}

export function useSaveCustomPatternMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      id?: string;
      name: string;
      description: string;
      category: PatternCategory;
      segments: HapticSegment[];
    }) => customPatternsRepository.save(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.customPatterns });
    },
  });
}

export function useDeleteCustomPatternMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => customPatternsRepository.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.customPatterns });
    },
  });
}

export function useAddHistoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: historyRepository.add,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.history });
    },
  });
}

export function useDeleteHistoryItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => historyRepository.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.history });
    },
  });
}

export function useClearHistoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => historyRepository.clearAll(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.history });
    },
  });
}

export function useSaveLearningSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (session: ValidatedLearningSession) => learningRepository.saveSession(session),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.learningSessions });
      queryClient.invalidateQueries({ queryKey: QueryKeys.learningAnswers });
    },
  });
}
