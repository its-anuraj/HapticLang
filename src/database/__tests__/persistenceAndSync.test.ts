import {
  clearAllLocalUserData,
  customPatternsRepository,
  favoritesRepository,
  historyRepository,
  learningRepository,
  lessonProgressRepository,
  notificationRepository,
  tombstoneRepository,
} from '@/database/repositories';
import { resetDatabaseForTesting } from '@/database/client';
import { deleteAllCloudUserData, synchronizeLocalWithCloud } from '@/services/sync/syncService';
import * as supabaseClient from '@/services/supabase/client';
import NetInfo from '@react-native-community/netinfo';

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(async () => ({ isConnected: true })),
}));

// Lightweight in-memory SQLite mock matching expo-sqlite's async API used by repositories
const mockState = {
  history: [] as Record<string, unknown>[],
  custom: [] as Record<string, unknown>[],
  favorites: [] as Record<string, unknown>[],
  sessions: [] as Record<string, unknown>[],
  answers: [] as Record<string, unknown>[],
  tombstones: [] as Record<string, unknown>[],
  notifications: [] as Record<string, unknown>[],
  lessonProgress: [] as Record<string, unknown>[],
};

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(async () => ({
    execAsync: jest.fn(async (sql: string) => {
      if (sql.includes('DELETE FROM local_translation_history')) {
        mockState.history = [];
        mockState.custom = [];
        mockState.favorites = [];
        mockState.sessions = [];
        mockState.answers = [];
        mockState.tombstones = [];
        mockState.notifications = [];
        mockState.lessonProgress = [];
      }
    }),
    runAsync: jest.fn(async (sql: string, params: unknown[] = []) => {
      if (sql.includes('INSERT INTO local_translation_history')) {
        mockState.history.unshift({
          id: params[0],
          original_message: params[1],
          event_type: params[2],
          direction: params[3],
          urgency: params[4],
          distance: params[5],
          confidence: params[6],
          pattern_id: params[7],
          codebook_version: params[8],
          created_at: params[9],
          sync_status: 'pending',
        });
      } else if (sql.includes('UPDATE local_translation_history SET sync_status')) {
        mockState.history.forEach((h) => {
          if (params.includes(h.id)) h.sync_status = 'synced';
        });
      } else if (sql.includes('INSERT OR REPLACE INTO local_custom_patterns')) {
        const idx = mockState.custom.findIndex((c) => c.id === params[0]);
        const row = {
          id: params[0],
          name: params[1],
          description: params[2],
          category: params[3],
          segments_json: params[4],
          total_duration_ms: params[5],
          created_at: params[6],
          updated_at: params[7],
          sync_status: 'pending',
        };
        if (idx >= 0) mockState.custom[idx] = row;
        else mockState.custom.unshift(row);
      } else if (sql.includes('UPDATE local_custom_patterns SET sync_status')) {
        mockState.custom.forEach((c) => {
          if (params.includes(c.id)) c.sync_status = 'synced';
        });
      } else if (sql.includes('INSERT INTO local_favorites')) {
        mockState.favorites.push({
          pattern_id: params[0],
          created_at: params[1],
          sync_status: 'pending',
        });
      } else if (sql.includes('DELETE FROM local_favorites WHERE pattern_id')) {
        mockState.favorites = mockState.favorites.filter((f) => f.pattern_id !== params[0]);
      } else if (sql.includes('UPDATE local_favorites SET sync_status')) {
        mockState.favorites.forEach((f) => {
          if (params.includes(f.pattern_id)) f.sync_status = 'synced';
        });
      } else if (sql.includes('INSERT OR REPLACE INTO local_learning_sessions')) {
        mockState.sessions.unshift({
          id: params[0],
          difficulty: params[1],
          total_questions: params[2],
          correct_answers: params[3],
          incorrect_answers: params[4],
          accuracy: params[5],
          duration_seconds: params[6],
          created_at: params[7],
          sync_status: 'pending',
        });
      } else if (sql.includes('INSERT INTO local_learning_answers')) {
        mockState.answers.push({
          id: params[0],
          session_id: params[1],
          pattern_id: params[2],
          category: params[3],
          selected_answer: params[4],
          correct_answer: params[5],
          is_correct: params[6],
          response_time_ms: params[7],
          created_at: params[8],
        });
      } else if (sql.includes('UPDATE local_learning_sessions SET sync_status')) {
        mockState.sessions.forEach((s) => {
          if (s.id === params[0]) s.sync_status = 'synced';
        });
      } else if (sql.includes('INSERT INTO sync_tombstones')) {
        const entityType = sql.includes("'favorite'")
          ? 'favorite'
          : sql.includes("'custom_pattern'")
            ? 'custom_pattern'
            : 'history';
        mockState.tombstones.push({
          id: params[0],
          entity_type: entityType,
          entity_id: params[1],
          created_at: params[2],
        });
      } else if (sql.includes('DELETE FROM sync_tombstones WHERE id IN')) {
        mockState.tombstones = mockState.tombstones.filter((t) => !params.includes(t.id));
      } else if (sql.includes('DELETE FROM sync_tombstones WHERE entity_type')) {
        const entityType = sql.includes("'favorite'")
          ? 'favorite'
          : sql.includes("'custom_pattern'")
            ? 'custom_pattern'
            : 'history';
        mockState.tombstones = mockState.tombstones.filter(
          (t) => !(t.entity_type === entityType && t.entity_id === params[0])
        );
      } else if (sql.includes('DELETE FROM sync_tombstones')) {
        mockState.tombstones = [];
      } else if (sql.includes('INSERT INTO local_notification_events')) {
        mockState.notifications.unshift({
          id: params[0],
          notification_key: params[1],
          package_name: params[2],
          app_name: params[3],
          title: params[4],
          body_preview: params[5],
          category: params[6],
          signal_id: params[7],
          confidence: params[8],
          delivery_status: params[9],
          accessible_summary: params[10],
          received_at: params[11],
        });
      } else if (sql.includes('UPDATE local_notification_events SET delivery_status')) {
        mockState.notifications.forEach((n) => {
          if (n.notification_key === params[0] && n.delivery_status !== 'dismissed') {
            n.delivery_status = 'dismissed';
          }
        });
      } else if (sql.includes('DELETE FROM local_notification_events')) {
        mockState.notifications = [];
      } else if (sql.includes('INSERT OR REPLACE INTO local_lesson_progress')) {
        const idx = mockState.lessonProgress.findIndex((p) => p.lesson_id === params[0]);
        const row = {
          lesson_id: params[0],
          level_id: params[1],
          status: params[2],
          best_score: params[3],
          attempts: params[4],
          completed_at: params[5],
          updated_at: params[6],
        };
        if (idx >= 0) mockState.lessonProgress[idx] = row;
        else mockState.lessonProgress.unshift(row);
      } else if (sql.includes('DELETE FROM local_lesson_progress')) {
        mockState.lessonProgress = [];
      }
    }),
    getAllAsync: jest.fn(async (sql: string, params: unknown[] = []) => {
      if (sql.includes('FROM local_translation_history')) return [...mockState.history];
      if (sql.includes('FROM local_custom_patterns WHERE sync_status')) {
        return mockState.custom.filter((c) => c.sync_status === 'pending');
      }
      if (sql.includes('FROM local_custom_patterns')) return [...mockState.custom];
      if (sql.includes('FROM local_favorites')) return [...mockState.favorites];
      if (sql.includes('FROM local_learning_sessions')) return [...mockState.sessions];
      if (sql.includes('FROM local_learning_answers WHERE session_id')) {
        return mockState.answers.filter((a) => a.session_id === params[0]);
      }
      if (sql.includes('FROM local_learning_answers')) return [...mockState.answers];
      if (sql.includes('FROM sync_tombstones')) return [...mockState.tombstones];
      if (sql.includes('FROM local_notification_events')) {
        const limit = typeof params[0] === 'number' ? params[0] : 100;
        return mockState.notifications.slice(0, limit);
      }
      if (sql.includes('FROM local_lesson_progress')) {
        return [...mockState.lessonProgress];
      }
      return [];
    }),
    getFirstAsync: jest.fn(async (sql: string, params: unknown[] = []) => {
      if (sql.includes('FROM local_custom_patterns')) {
        return mockState.custom.find((c) => c.id === params[0]) ?? null;
      }
      if (sql.includes('FROM local_favorites')) {
        return mockState.favorites.find((f) => f.pattern_id === params[0]) ?? null;
      }
      if (sql.includes('FROM local_lesson_progress')) {
        return mockState.lessonProgress.find((p) => p.lesson_id === params[0]) ?? null;
      }
      return null;
    }),
  })),
}));

describe('Local Persistence & Cloud Synchronization Integration', () => {
  beforeEach(async () => {
    await resetDatabaseForTesting();
    await clearAllLocalUserData();
    jest.clearAllMocks();
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
  });

  it('persists history, custom patterns, favorites, and learning sessions locally', async () => {
    const savedHistory = await historyRepository.add({
      originalMessage: 'Your cab is waiting on your left.',
      eventType: 'cab_arrival',
      direction: 'left',
      urgency: 'normal',
      distance: 'near',
      confidence: 0.94,
      patternId: 'hl_v1_cab_arrival_left_normal_near',
      codebookVersion: '1.0',
    });
    expect(savedHistory.syncStatus).toBe('pending');

    const savedCustom = await customPatternsRepository.save({
      name: 'Morning Bell',
      description: 'Door notification',
      category: 'Notifications',
      segments: [
        { type: 'pulse', durationMs: 160, amplitude: 200, label: 'Short' },
        { type: 'pause', durationMs: 120, amplitude: 0, label: 'Pause' },
        { type: 'pulse', durationMs: 360, amplitude: 220, label: 'Long' },
      ],
    });
    expect(savedCustom.totalDurationMs).toBe(640);

    const favAdded = await favoritesRepository.toggle(savedCustom.id);
    expect(favAdded).toBe(true);

    await learningRepository.saveSession({
      id: '11111111-1111-4111-8111-111111111111',
      difficulty: 'intermediate',
      totalQuestions: 1,
      correctAnswers: 1,
      incorrectAnswers: 0,
      accuracy: 100,
      durationSeconds: 12,
      answers: [
        {
          questionId: 'q1',
          patternId: 'official_left_turn',
          category: 'Navigation',
          selectedAnswer: 'Left Turn',
          correctAnswer: 'Left Turn',
          isCorrect: true,
          responseTimeMs: 1500,
        },
      ],
    });

    expect(await historyRepository.list()).toHaveLength(1);
    expect(await customPatternsRepository.list()).toHaveLength(1);
    expect(await favoritesRepository.list()).toHaveLength(1);
    expect(await learningRepository.listSessions()).toHaveLength(1);
  });

  it('reports not_configured cleanly when Supabase keys are unset during sync', async () => {
    const report = await synchronizeLocalWithCloud({
      getToken: async () => 'jwt-token',
    });
    expect(report.status).toBe('not_configured');
  });

  it('removes only targeted tombstone IDs and clears favorite tombstone on re-add', async () => {
    await favoritesRepository.toggle('official_left_turn');
    await favoritesRepository.toggle('official_left_turn');
    let tombstones = await tombstoneRepository.list();
    expect(tombstones).toHaveLength(1);
    const firstTombId = tombstones[0].id;

    // Re-favoriting clears stale delete tombstone cleanly
    await favoritesRepository.toggle('official_left_turn');
    expect(await tombstoneRepository.list()).toHaveLength(0);

    // Unfavorite twice across two patterns and remove only first tombstone
    await favoritesRepository.toggle('official_left_turn');
    await favoritesRepository.toggle('official_warning');
    await favoritesRepository.toggle('official_warning');
    tombstones = await tombstoneRepository.list();
    expect(tombstones.length).toBeGreaterThanOrEqual(2);
    const keptId = tombstones[1].id;
    await tombstoneRepository.removeByIds([tombstones[0].id]);
    const remaining = await tombstoneRepository.list();
    expect(remaining.some((t) => t.id === keptId)).toBe(true);
    expect(firstTombId).toBeTruthy();
  });

  it('persists, updates dismissal status, and clears notification event logs locally', async () => {
    const saved = await notificationRepository.add({
      notificationKey: '0|com.google.android.dialer|101|null|1000',
      packageName: 'com.google.android.dialer',
      appName: 'Phone',
      title: 'Incoming Call',
      bodyPreview: 'Alex is calling',
      category: 'incoming_call',
      signalId: 'CALL',
      confidence: 0.95,
      deliveryStatus: 'played',
      accessibleSummary: 'Incoming call from Alex.',
    });
    expect(saved.deliveryStatus).toBe('played');
    expect(await notificationRepository.list()).toHaveLength(1);

    await notificationRepository.markDismissedByKey(saved.notificationKey);
    const updated = await notificationRepository.list();
    expect(updated[0].deliveryStatus).toBe('dismissed');

    await notificationRepository.clearAll();
    expect(await notificationRepository.list()).toHaveLength(0);
  });

  it('tracks guided curriculum lesson attempts and completion status locally', async () => {
    const firstTry = await lessonProgressRepository.recordAttempt({
      lessonId: 'l2_left_turn',
      levelId: 'level-2',
      passed: false,
      score: 40,
    });
    expect(firstTry.status).toBe('in_progress');
    expect(firstTry.attempts).toBe(1);
    expect(firstTry.bestScore).toBe(40);
    expect(firstTry.completedAt).toBeNull();

    const secondTry = await lessonProgressRepository.recordAttempt({
      lessonId: 'l2_left_turn',
      levelId: 'level-2',
      passed: true,
      score: 100,
    });
    expect(secondTry.status).toBe('completed');
    expect(secondTry.attempts).toBe(2);
    expect(secondTry.bestScore).toBe(100);
    expect(secondTry.completedAt).toBeTruthy();

    // Missing after completion stays completed with preserved bestScore
    const reviewTry = await lessonProgressRepository.recordAttempt({
      lessonId: 'l2_left_turn',
      levelId: 'level-2',
      passed: false,
      score: 40,
    });
    expect(reviewTry.status).toBe('completed');
    expect(reviewTry.bestScore).toBe(100);
    expect(reviewTry.attempts).toBe(3);

    expect(await lessonProgressRepository.listAll()).toHaveLength(1);
    await lessonProgressRepository.clearAll();
    expect(await lessonProgressRepository.listAll()).toHaveLength(0);
  });

  it('surfaces error when cloud user deletion fails on any table', async () => {
    const spy = jest.spyOn(supabaseClient, 'createClerkSupabaseClient').mockReturnValue({
      from: () => ({
        delete: () => ({
          eq: async () => ({ error: { message: 'RLS failure' } }),
        }),
      }),
    } as never);

    const res = await deleteAllCloudUserData(async () => 'token', 'user_123');
    expect(res.success).toBe(false);
    spy.mockRestore();
  });
});
