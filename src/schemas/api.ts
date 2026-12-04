import { z } from 'zod';
import { AIInterpretationSchema } from './semantic';

export const ApiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
});

export const TranslateSuccessResponseSchema = z.object({
  success: z.literal(true),
  data: AIInterpretationSchema,
});

export const ApiErrorResponseSchema = z.object({
  success: z.literal(false),
  error: ApiErrorSchema,
});

export const TranslateApiResponseSchema = z.union([
  TranslateSuccessResponseSchema,
  ApiErrorResponseSchema,
]);

export const SyncApiResponseSchema = z.union([
  z.object({
    success: z.literal(true),
    data: z.object({
      syncedCounts: z.object({
        preferences: z.number().int().min(0),
        customPatterns: z.number().int().min(0),
        favorites: z.number().int().min(0),
        history: z.number().int().min(0),
      }),
      serverTimestamp: z.string(),
    }),
  }),
  ApiErrorResponseSchema,
]);

export const SaveLearningSessionApiResponseSchema = z.union([
  z.object({
    success: z.literal(true),
    data: z.object({
      sessionId: z.string(),
      savedAnswers: z.number().int().min(0),
      accuracy: z.number().min(0).max(100),
    }),
  }),
  ApiErrorResponseSchema,
]);
