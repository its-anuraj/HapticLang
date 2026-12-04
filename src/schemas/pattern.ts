import { z } from 'zod';
import { PATTERN_CATEGORIES } from '@/types/haptics';
import { SemanticMeaningSchema } from './semantic';

export const MIN_PULSE_MS = 40;
export const MAX_PULSE_MS = 1500;
export const MIN_PAUSE_MS = 40;
export const MAX_PAUSE_MS = 2000;
export const MAX_PATTERN_SEGMENTS = 32;
export const MAX_PATTERN_TOTAL_DURATION_MS = 10000;

export const HapticSegmentSchema = z
  .object({
    type: z.enum(['pulse', 'pause']),
    durationMs: z.number().int().finite(),
    amplitude: z.number().int().min(0).max(255).default(200),
    label: z.string().max(40).optional(),
  })
  .superRefine((seg, ctx) => {
    if (seg.type === 'pulse') {
      if (seg.durationMs < MIN_PULSE_MS || seg.durationMs > MAX_PULSE_MS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Pulse duration must be between ${MIN_PULSE_MS}ms and ${MAX_PULSE_MS}ms.`,
        });
      }
      if (seg.amplitude < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Pulse amplitude must be at least 1.',
        });
      }
    } else {
      if (seg.durationMs < MIN_PAUSE_MS || seg.durationMs > MAX_PAUSE_MS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Pause duration must be between ${MIN_PAUSE_MS}ms and ${MAX_PAUSE_MS}ms.`,
        });
      }
    }
  });

export const PatternSegmentsSchema = z
  .array(HapticSegmentSchema)
  .min(1, 'Pattern must contain at least one segment.')
  .max(MAX_PATTERN_SEGMENTS, `Pattern cannot exceed ${MAX_PATTERN_SEGMENTS} segments.`)
  .refine((segs) => segs.some((s) => s.type === 'pulse'), {
    message: 'Pattern must include at least one vibration pulse.',
  })
  .refine(
    (segs) => segs.reduce((sum, s) => sum + s.durationMs, 0) <= MAX_PATTERN_TOTAL_DURATION_MS,
    {
      message: `Total pattern duration cannot exceed ${MAX_PATTERN_TOTAL_DURATION_MS / 1000} seconds.`,
    }
  );

export const HapticPatternSchema = z.object({
  codebookVersion: z.string().min(1),
  patternId: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(PATTERN_CATEGORIES),
  description: z.string(),
  pulseSequenceText: z.string(),
  semantic: SemanticMeaningSchema,
  segments: z.array(HapticSegmentSchema),
  totalDurationMs: z.number().int().min(0),
  playable: z.boolean(),
  reason: z.enum(['UNSUPPORTED_MEANING']).optional(),
  isCustom: z.boolean().optional(),
});

export const CustomPatternFormSchema = z.object({
  name: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 2, 'Pattern name must be at least 2 characters.')
    .refine((s) => s.length <= 60, 'Pattern name must be 60 characters or fewer.'),
  description: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 3, 'Please describe what this pattern communicates.')
    .refine((s) => s.length <= 200, 'Meaning description must be 200 characters or fewer.'),
  category: z.enum(PATTERN_CATEGORIES),
  segments: PatternSegmentsSchema,
});

export type ValidatedCustomPatternInput = z.infer<typeof CustomPatternFormSchema>;
