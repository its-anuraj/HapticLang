import {
  computeCurriculumOverview,
  computeLevelProgressSummary,
  getCurriculumLevelById,
  HAPTIC_CURRICULUM_LEVELS,
} from '@/features/learning/curriculum';
import { LessonProgressRecord } from '@/schemas/learning';

describe('Phase 4 Haptic Language 5-Level Curriculum', () => {
  it('defines progressive levels 1 through 5 in exact sequence', () => {
    expect(HAPTIC_CURRICULUM_LEVELS).toHaveLength(5);
    expect(HAPTIC_CURRICULUM_LEVELS.map((l) => l.levelNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(HAPTIC_CURRICULUM_LEVELS.map((l) => l.id)).toEqual([
      'level-1',
      'level-2',
      'level-3',
      'level-4',
      'level-5',
    ]);
    expect(getCurriculumLevelById('level-3')?.title).toContain('Distance');
    expect(getCurriculumLevelById('invalid-level')).toBeUndefined();
  });

  it('validates every lesson pattern, unique ID, single correct choice, and distinguishable contrast pair', () => {
    const seenLessonIds = new Set<string>();

    for (const level of HAPTIC_CURRICULUM_LEVELS) {
      expect(level.lessons.length).toBeGreaterThanOrEqual(3);

      for (const lesson of level.lessons) {
        expect(seenLessonIds.has(lesson.lessonId)).toBe(false);
        seenLessonIds.add(lesson.lessonId);

        expect(lesson.levelId).toBe(level.id);
        expect(lesson.primaryPattern.playable).toBe(true);
        expect(lesson.primaryPattern.segments.length).toBeGreaterThan(0);
        expect(lesson.spokenScript.trim().length).toBeGreaterThan(10);
        expect(lesson.feelingHint.trim().length).toBeGreaterThan(5);
        expect(lesson.realWorldUseCase.trim().length).toBeGreaterThan(5);

        const correctCount = lesson.choices.filter((c) => c.isCorrect).length;
        expect(correctCount).toBe(1);
        expect(lesson.choices.length).toBeGreaterThanOrEqual(3);

        if (lesson.contrastPattern) {
          expect(lesson.contrastPattern.playable).toBe(true);
          expect(lesson.contrastPattern.patternId).not.toBe(lesson.primaryPattern.patternId);
          expect(lesson.contrastExplanation).toBeTruthy();

          const primarySig = lesson.primaryPattern.segments
            .map((s) => `${s.type}:${s.durationMs}`)
            .join('|');
          const contrastSig = lesson.contrastPattern.segments
            .map((s) => `${s.type}:${s.durationMs}`)
            .join('|');
          expect(primarySig).not.toBe(contrastSig);
        }
      }
    }
  });

  it('computes accurate curriculum overview and recommends the first incomplete lesson', () => {
    const emptyOverview = computeCurriculumOverview([]);
    expect(emptyOverview.completedLessons).toBe(0);
    expect(emptyOverview.totalLessons).toBe(17);
    expect(emptyOverview.percentComplete).toBe(0);
    expect(emptyOverview.recommendedLevelId).toBe('level-1');
    expect(emptyOverview.recommendedLessonId).toBe('l1_confirmation');

    const level1 = getCurriculumLevelById('level-1')!;
    const records: LessonProgressRecord[] = level1.lessons.map((lesson) => ({
      lessonId: lesson.lessonId,
      levelId: 'level-1',
      status: 'completed',
      bestScore: 100,
      attempts: 1,
      completedAt: '2026-12-05T10:00:00.000Z',
      updatedAt: '2026-12-05T10:00:00.000Z',
    }));

    records.push({
      lessonId: 'l2_left_turn',
      levelId: 'level-2',
      status: 'in_progress',
      bestScore: 40,
      attempts: 1,
      completedAt: null,
      updatedAt: '2026-12-05T10:05:00.000Z',
    });

    const partial = computeCurriculumOverview(records);
    expect(partial.completedLessons).toBe(3);
    expect(partial.byLevel['level-1'].status).toBe('completed');
    expect(partial.byLevel['level-1'].percentComplete).toBe(100);
    expect(partial.byLevel['level-2'].status).toBe('in_progress');
    expect(partial.byLevel['level-2'].inProgressLessons).toBe(1);
    expect(partial.recommendedLevelId).toBe('level-2');
    expect(partial.recommendedLessonId).toBe('l2_left_turn');

    const lvl2Summary = computeLevelProgressSummary(
      getCurriculumLevelById('level-2')!,
      records
    );
    expect(lvl2Summary.completedLessons).toBe(0);
    expect(lvl2Summary.inProgressLessons).toBe(1);
    expect(lvl2Summary.totalLessons).toBe(4);
  });
});
