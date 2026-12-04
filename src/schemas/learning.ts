import { z } from 'zod';
import { PATTERN_CATEGORIES } from '@/types/haptics';

export const LearningDifficultySchema = z.enum(['beginner', 'intermediate', 'advanced']);
export type LearningDifficulty = z.infer<typeof LearningDifficultySchema>;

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
