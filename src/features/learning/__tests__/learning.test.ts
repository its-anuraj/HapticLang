import {
  computeOverallAnalytics,
  computePerPatternStats,
  computeSessionMetrics,
  evaluateAdvancedAnswer,
  evaluateIntermediateAnswer,
  generateAdaptiveDrillQuestions,
  generateCategoryDrillQuestions,
  generateQuizQuestions,
  selectWeakPatterns,
} from '@/features/learning/engine';
import { LearningAnswerRecord } from '@/database/repositories';
import { OFFICIAL_PATTERNS } from '@/constants/patterns';

describe('Learning & Quiz Engine', () => {
  it('generates randomized non-repeating quiz questions with 4 distinct options', () => {
    const questions = generateQuizQuestions('intermediate', 6);
    expect(questions).toHaveLength(6);

    const ids = new Set(questions.map((q) => q.pattern.id));
    expect(ids.size).toBe(6);

    for (const q of questions) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.correctAnswer);
    }
  });

  it('evaluates intermediate multiple-choice answers accurately', () => {
    const q = generateQuizQuestions('intermediate', 1)[0];
    const wrongOption = q.options.find((o) => o !== q.correctAnswer)!;

    const correctEval = evaluateIntermediateAnswer(q, q.correctAnswer);
    expect(correctEval.isCorrect).toBe(true);

    const wrongEval = evaluateIntermediateAnswer(q, wrongOption);
    expect(wrongEval.isCorrect).toBe(false);
    expect(wrongEval.correctLabel).toBe(q.correctAnswer);
  });

  it('evaluates advanced multi-field answers strictly across event, direction, and urgency', () => {
    const leftTurn = OFFICIAL_PATTERNS.find((p) => p.id === 'official_left_turn')!;
    const question = {
      questionId: 'adv-1',
      mode: 'advanced' as const,
      pattern: leftTurn,
      options: [],
      correctAnswer: leftTurn.name,
      expectedFields: {
        eventType: leftTurn.semantic.eventType,
        direction: leftTurn.semantic.direction,
        urgency: leftTurn.semantic.urgency,
      },
    };

    expect(
      evaluateAdvancedAnswer(question, {
        eventType: 'navigation',
        direction: 'left',
        urgency: 'normal',
      }).isCorrect
    ).toBe(true);

    expect(
      evaluateAdvancedAnswer(question, {
        eventType: 'navigation',
        direction: 'right',
        urgency: 'normal',
      }).isCorrect
    ).toBe(false);
  });

  it('computes honest session metrics without fabricating improvement deltas', () => {
    const metricsFirst = computeSessionMetrics([
      { category: 'Navigation', isCorrect: true, responseTimeMs: 1200 },
      { category: 'Alerts', isCorrect: false, responseTimeMs: 2400 },
    ]);

    expect(metricsFirst.totalQuestions).toBe(2);
    expect(metricsFirst.correctAnswers).toBe(1);
    expect(metricsFirst.incorrectAnswers).toBe(1);
    expect(metricsFirst.accuracy).toBe(50);
    expect(metricsFirst.averageResponseTimeMs).toBe(1800);
    expect(metricsFirst.strongestCategory).toBe('Navigation');
    expect(metricsFirst.weakestCategory).toBe('Alerts');
    expect(metricsFirst.improvementDelta).toBeNull();

    const metricsWithPrev = computeSessionMetrics(
      [
        { category: 'Navigation', isCorrect: true, responseTimeMs: 1000 },
        { category: 'Alerts', isCorrect: true, responseTimeMs: 1400 },
      ],
      [{ accuracy: 50 }]
    );

    expect(metricsWithPrev.accuracy).toBe(100);
    expect(metricsWithPrev.improvementDelta).toBe(50);
  });

  it('computes overall analytics and most confused patterns from recorded attempts', () => {
    const analytics = computeOverallAnalytics(
      [
        {
          id: 's1',
          difficulty: 'intermediate',
          totalQuestions: 2,
          correctAnswers: 1,
          incorrectAnswers: 1,
          accuracy: 50,
          durationSeconds: 10,
          createdAt: '2026-12-04T10:00:00Z',
          syncStatus: 'pending',
        },
      ],
      [
        {
          id: 'a1',
          sessionId: 's1',
          patternId: 'official_left_turn',
          category: 'Navigation',
          selectedAnswer: 'Left Turn',
          correctAnswer: 'Left Turn',
          isCorrect: true,
          responseTimeMs: 1200,
          createdAt: '2026-12-04T10:00:00Z',
        },
        {
          id: 'a2',
          sessionId: 's1',
          patternId: 'official_warning',
          category: 'Alerts',
          selectedAnswer: 'Success',
          correctAnswer: 'Warning',
          isCorrect: false,
          responseTimeMs: 2200,
          createdAt: '2026-12-04T10:00:02Z',
        },
      ]
    );

    expect(analytics.masteredPatternIds).toEqual(['official_left_turn']);
    expect(analytics.overallAccuracy).toBe(50);
    expect(analytics.averageResponseTimeMs).toBe(1700);
    expect(analytics.confusedPatterns[0]).toMatchObject({
      patternId: 'official_warning',
      missCount: 1,
    });
  });

  it('ranks weak and slow patterns first and generates targeted adaptive drills', () => {
    const sampleAnswers: LearningAnswerRecord[] = [
      {
        id: '1',
        sessionId: 's1',
        patternId: 'official_left_turn',
        category: 'Navigation',
        selectedAnswer: 'Left Turn',
        correctAnswer: 'Left Turn',
        isCorrect: true,
        responseTimeMs: 900,
        createdAt: '2026-12-05T10:00:00Z',
      },
      {
        id: '2',
        sessionId: 's1',
        patternId: 'official_left_turn',
        category: 'Navigation',
        selectedAnswer: 'Left Turn',
        correctAnswer: 'Left Turn',
        isCorrect: true,
        responseTimeMs: 1100,
        createdAt: '2026-12-05T10:01:00Z',
      },
      {
        id: '3',
        sessionId: 's1',
        patternId: 'official_right_turn',
        category: 'Navigation',
        selectedAnswer: 'Left Turn',
        correctAnswer: 'Right Turn',
        isCorrect: false,
        responseTimeMs: 2900,
        createdAt: '2026-12-05T10:02:00Z',
      },
      {
        id: '4',
        sessionId: 's1',
        patternId: 'official_right_turn',
        category: 'Navigation',
        selectedAnswer: 'Left Turn',
        correctAnswer: 'Right Turn',
        isCorrect: false,
        responseTimeMs: 3100,
        createdAt: '2026-12-05T10:03:00Z',
      },
      {
        id: '5',
        sessionId: 's1',
        patternId: 'official_rerouting',
        category: 'Navigation',
        selectedAnswer: 'Route Recalculating',
        correctAnswer: 'Route Recalculating',
        isCorrect: true,
        responseTimeMs: 5600,
        createdAt: '2026-12-05T10:04:00Z',
      },
    ];

    const stats = computePerPatternStats(sampleAnswers);
    expect(stats[0].patternId).toBe('official_right_turn');
    expect(stats[0].accuracyPct).toBe(0);
    expect(stats[0].missCount).toBe(2);

    const weak = selectWeakPatterns(sampleAnswers, 5);
    const weakIds = weak.map((w) => w.patternId);
    expect(weakIds).toContain('official_right_turn');
    expect(weakIds).toContain('official_rerouting'); // flagged due to slow >4500ms latency
    expect(weakIds).not.toContain('official_left_turn'); // fast + 100% accurate

    const adaptive = generateAdaptiveDrillQuestions(sampleAnswers, 6);
    expect(adaptive).toHaveLength(6);
    expect(adaptive[0].pattern.id).toBe('official_right_turn');
    expect(adaptive[1].pattern.id).toBe('official_rerouting');
    expect(new Set(adaptive.map((q) => q.pattern.id)).size).toBe(6);

    const navDrill = generateCategoryDrillQuestions(['Navigation'], 5);
    expect(navDrill).toHaveLength(5);
    expect(navDrill.every((q) => q.pattern.category === 'Navigation')).toBe(true);
  });
});
