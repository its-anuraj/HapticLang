import NetInfo from '@react-native-community/netinfo';
import {
  customPatternsRepository,
  favoritesRepository,
  historyRepository,
  learningRepository,
  tombstoneRepository,
} from '@/database/repositories';
import { SaveLearningSessionApiResponseSchema, SyncApiResponseSchema } from '@/schemas/api';
import { getClientEnv, isSupabaseConfigured } from '@/schemas/env';
import { createClerkSupabaseClient } from '@/services/supabase/client';
import { usePreferencesStore } from '@/store/preferencesStore';
import { PatternCategory } from '@/types/haptics';
import { PatternSegmentsSchema } from '@/schemas/pattern';

export interface SyncReport {
  status: 'synced' | 'offline' | 'unauthenticated' | 'not_configured' | 'error';
  message: string;
  syncedCounts?: {
    preferences: number;
    customPatterns: number;
    favorites: number;
    history: number;
    learningSessions: number;
  };
  timestamp?: string;
}

export async function synchronizeLocalWithCloud(options: {
  getToken: () => Promise<string | null>;
  profile?: {
    displayName: string | null;
    email: string | null;
    avatarUrl: string | null;
  };
}): Promise<SyncReport> {
  const env = getClientEnv();
  if (!isSupabaseConfigured(env)) {
    return {
      status: 'not_configured',
      message: 'Cloud sync is paused because Supabase environment variables are not set.',
    };
  }

  const net = await NetInfo.fetch();
  if (net.isConnected === false) {
    return {
      status: 'offline',
      message: 'Offline mode active. Local changes will synchronize when back online.',
    };
  }

  const token = await options.getToken();
  if (!token) {
    return {
      status: 'unauthenticated',
      message: 'Sign in to back up and synchronize your patterns and progress.',
    };
  }

  const baseUrl = env.EXPO_PUBLIC_SUPABASE_URL!.replace(/\/$/, '');
  const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

  try {
    const prefs = usePreferencesStore.getState();
    const pendingPatterns = await customPatternsRepository.listPending();
    const allFavorites = await favoritesRepository.list();
    const pendingFavorites = allFavorites.filter((f) => f.syncStatus === 'pending');
    const allHistory = await historyRepository.list(200);
    const pendingHistory = allHistory.filter((h) => h.syncStatus === 'pending');
    const tombstones = await tombstoneRepository.list();

    const deletedCustomPatternIds = tombstones
      .filter((t) => t.entityType === 'custom_pattern')
      .map((t) => t.entityId);
    const deletedHistoryIds = tombstones
      .filter((t) => t.entityType === 'history')
      .map((t) => t.entityId);
    const deletedFavoritePatternIds = tombstones
      .filter((t) => t.entityType === 'favorite')
      .map((t) => t.entityId);

    const syncRes = await fetch(`${baseUrl}/functions/v1/sync-user-data`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        profile: options.profile,
        preferences: {
          vibrationEnabled: prefs.vibrationEnabled,
          vibrationStrength: prefs.vibrationStrength,
          preferredDifficulty: prefs.preferredDifficulty,
          soundFeedbackEnabled: prefs.soundFeedbackEnabled,
          reducedMotion: prefs.reducedMotion,
          hapticPreviewEnabled: prefs.hapticPreviewEnabled,
        },
        customPatterns: pendingPatterns,
        favorites: pendingFavorites.map((f) => ({
          patternId: f.patternId,
          createdAt: f.createdAt,
        })),
        history: pendingHistory.map((h) => ({
          id: h.id,
          originalMessage: h.originalMessage,
          eventType: h.eventType,
          direction: h.direction,
          urgency: h.urgency,
          distance: h.distance,
          confidence: h.confidence,
          patternId: h.patternId,
          codebookVersion: h.codebookVersion,
          createdAt: h.createdAt,
        })),
        deletedCustomPatternIds,
        deletedHistoryIds,
        deletedFavoritePatternIds,
      }),
    });

    const syncJson = await syncRes.json();
    const parsedSync = SyncApiResponseSchema.safeParse(syncJson);
    if (!parsedSync.success || !parsedSync.data.success) {
      return {
        status: 'error',
        message:
          parsedSync.success && !parsedSync.data.success
            ? parsedSync.data.error.message
            : 'Cloud synchronization failed.',
      };
    }

    await customPatternsRepository.markSynced(pendingPatterns.map((p) => p.id));
    await favoritesRepository.markSynced(pendingFavorites.map((f) => f.patternId));
    await historyRepository.markSynced(pendingHistory.map((h) => h.id));
    await tombstoneRepository.clearAll();

    // Sync pending learning sessions via save-learning-session
    const sessions = await learningRepository.listSessions(30);
    const pendingSessions = sessions.filter((s) => s.syncStatus === 'pending');
    let syncedSessions = 0;

    for (const session of pendingSessions) {
      const answers = await learningRepository.listAnswers(session.id);
      if (answers.length === 0) continue;

      const sessRes = await fetch(`${baseUrl}/functions/v1/save-learning-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: session.id,
          difficulty: session.difficulty,
          durationSeconds: session.durationSeconds,
          createdAt: session.createdAt,
          answers: answers.map((a) => ({
            id: a.id,
            patternId: a.patternId,
            category: a.category,
            selectedAnswer: a.selectedAnswer,
            correctAnswer: a.correctAnswer,
            isCorrect: a.isCorrect,
            responseTimeMs: a.responseTimeMs,
          })),
        }),
      });

      const sessJson = await sessRes.json();
      const parsedSess = SaveLearningSessionApiResponseSchema.safeParse(sessJson);
      if (parsedSess.success && parsedSess.data.success) {
        await learningRepository.markSessionSynced(session.id);
        syncedSessions += 1;
      }
    }

    // Pull down remote patterns/favorites/history via RLS-protected Supabase client
    const supabase = createClerkSupabaseClient(options.getToken);
    if (supabase) {
      const [{ data: remotePatterns }, { data: remoteFavs }] = await Promise.all([
        supabase.from('custom_patterns').select('*').order('updated_at', { ascending: false }),
        supabase.from('favorite_patterns').select('*'),
      ]);

      if (remotePatterns) {
        const validRemote = remotePatterns
          .map((row) => {
            const segCheck = PatternSegmentsSchema.safeParse(row.segments);
            if (!segCheck.success) return null;
            return {
              id: String(row.id),
              name: String(row.name),
              description: String(row.description ?? ''),
              category: (row.category ?? 'Notifications') as PatternCategory,
              segments: segCheck.data,
              totalDurationMs: Number(row.total_duration_ms),
              createdAt: String(row.created_at),
              updatedAt: String(row.updated_at),
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);
        await customPatternsRepository.upsertSynced(validRemote);
      }

      if (remoteFavs) {
        await favoritesRepository.upsertSynced(
          remoteFavs.map((f) => ({
            patternId: String(f.pattern_id),
            createdAt: String(f.created_at),
          }))
        );
      }
    }

    return {
      status: 'synced',
      message: 'All local changes are backed up to your account.',
      syncedCounts: {
        ...parsedSync.data.data.syncedCounts,
        learningSessions: syncedSessions,
      },
      timestamp: parsedSync.data.data.serverTimestamp,
    };
  } catch {
    return {
      status: 'error',
      message: 'Could not complete cloud sync right now. Your local records are safe.',
    };
  }
}

export async function deleteAllCloudUserData(
  getToken: () => Promise<string | null>,
  clerkUserId: string
): Promise<{ success: boolean; message: string }> {
  const supabase = createClerkSupabaseClient(getToken);
  if (!supabase) {
    return { success: false, message: 'Cloud database is not configured.' };
  }

  try {
    await Promise.all([
      supabase.from('learning_answers').delete().eq('clerk_user_id', clerkUserId),
      supabase.from('learning_sessions').delete().eq('clerk_user_id', clerkUserId),
      supabase.from('translation_history').delete().eq('clerk_user_id', clerkUserId),
      supabase.from('custom_patterns').delete().eq('clerk_user_id', clerkUserId),
      supabase.from('favorite_patterns').delete().eq('clerk_user_id', clerkUserId),
      supabase.from('user_preferences').delete().eq('clerk_user_id', clerkUserId),
      supabase.from('profiles').delete().eq('clerk_user_id', clerkUserId),
    ]);
    return { success: true, message: 'Cloud records deleted.' };
  } catch {
    return { success: false, message: 'Failed to delete some cloud records. Try again online.' };
  }
}
