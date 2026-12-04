import { z } from 'zod';
import { DIRECTIONS, DISTANCES, EVENT_TYPES, URGENCIES } from '@/types/haptics';

export const EventTypeSchema = z.enum(EVENT_TYPES);
export const DirectionSchema = z.enum(DIRECTIONS);
export const UrgencySchema = z.enum(URGENCIES);
export const DistanceSchema = z.enum(DISTANCES);

export const SemanticMeaningSchema = z.object({
  eventType: EventTypeSchema,
  direction: DirectionSchema,
  urgency: UrgencySchema,
  distance: DistanceSchema,
});

export const AIInterpretationSchema = SemanticMeaningSchema.extend({
  confidence: z.number().min(0).max(1),
  requiresConfirmation: z.boolean(),
}).transform((val) => ({
  ...val,
  requiresConfirmation:
    val.requiresConfirmation || val.confidence < 0.75 || val.eventType === 'unknown',
}));

export const MessageInputSchema = z.object({
  message: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 1, {
      message: 'Please enter a message before translating.',
    })
    .refine((s) => s.length <= 500, {
      message: 'Message must be 500 characters or fewer.',
    }),
});

export type ValidatedMessageInput = z.infer<typeof MessageInputSchema>;
export type ValidatedSemanticMeaning = z.infer<typeof SemanticMeaningSchema>;
export type ValidatedAIInterpretation = z.infer<typeof AIInterpretationSchema>;
