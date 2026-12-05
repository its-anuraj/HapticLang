import { z } from 'zod';
import { PATTERN_CATEGORIES } from '@/types/haptics';

export const LearningDifficultySchema = z.enum(['beginner', 'intermediate', 'advanced']);
export type LearningDifficulty = z.infer<typeof LearningDifficultySchema>;

export const LessonProgressStatusSchema = z.enum(['not_started', 'in_progress', 'completed']);
export type LessonProgressStatus = z.infer<typeof LessonProgressStatusSchema>;

export const LessonProgressRecordSchema = z.object({
  lessonId: z.string().min(1),
  levelId: z.string().min(1),
  status: LessonProgressStatusSchema,
  bestScore: z.number().int().min(0).max(100),
  attempts: z.number().int().min(0),
  completedAt: z.string().nullable(),
  updatedAt: z.string(),
});

export type LessonProgressRecord = z.infer<typeof LessonProgressRecordSchema>;

export const LearningAnswerInputSchema = z.object({
  questionId: z.string().min(1),
  patternId: z.string().min(1),
  category: z.enum(PATTERN_CATEGORIES),
  selectedAnswer: z.string().min(1),
  correctAnswer: z.string().min(1),
  isCorrect: z.boolean(),
  responseTimeMs: z.number().int().min(0).max(600000),
});

export const LearningSessionSchema = z.object({
  id: z.string().min(1),
  difficulty: LearningDifficultySchema,
  totalQuestions: z.number().int().min(1).max(50),
  correctAnswers: z.number().int().min(0),
  incorrectAnswers: z.number().int().min(0),
  accuracy: z.number().min(0).max(100),
  durationSeconds: z.number().int().min(0),
  answers: z.array(LearningAnswerInputSchema).min(1),
});

export type ValidatedLearningAnswer = z.infer<typeof LearningAnswerInputSchema>;
export type ValidatedLearningSession = z.infer<typeof LearningSessionSchema>;
