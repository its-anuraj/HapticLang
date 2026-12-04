import {
  AIInterpretationSchema,
  MessageInputSchema,
  SemanticMeaningSchema,
} from '@/schemas/semantic';
import { CustomPatternFormSchema } from '@/schemas/pattern';
import { LearningSessionSchema } from '@/schemas/learning';
import { getClientEnv, isSupabaseConfigured, parseClientEnv } from '@/schemas/env';

describe('Zod Boundary Validation Schemas', () => {
  describe('MessageInputSchema', () => {
    it('trims valid messages up to 500 characters', () => {
      const parsed = MessageInputSchema.parse({
        message: '   Your cab is waiting on your left.   ',
      });
      expect(parsed.message).toBe('Your cab is waiting on your left.');
    });

    it('rejects empty or whitespace-only messages', () => {
      expect(() => MessageInputSchema.parse({ message: '' })).toThrow();
      expect(() => MessageInputSchema.parse({ message: '     \n\t  ' })).toThrow();
    });

    it('rejects messages longer than 500 characters', () => {
      const longText = 'a'.repeat(501);
      expect(() => MessageInputSchema.parse({ message: longText })).toThrow();
    });
  });

  describe('AIInterpretationSchema', () => {
    it('accepts valid structured AI output', () => {
      const parsed = AIInterpretationSchema.parse({
        eventType: 'cab_arrival',
        direction: 'left',
        urgency: 'normal',
        distance: 'near',
        confidence: 0.94,
        requiresConfirmation: false,
      });
      expect(parsed.requiresConfirmation).toBe(false);
    });

    it('forces requiresConfirmation when confidence is low (< 0.75) or eventType is unknown', () => {
      const lowConf = AIInterpretationSchema.parse({
        eventType: 'navigation',
        direction: 'left',
        urgency: 'normal',
        distance: 'near',
        confidence: 0.52,
        requiresConfirmation: false,
      });
      expect(lowConf.requiresConfirmation).toBe(true);

      const unknownEvent = AIInterpretationSchema.parse({
        eventType: 'unknown',
        direction: 'none',
        urgency: 'normal',
        distance: 'unknown',
        confidence: 0.91,
        requiresConfirmation: false,
      });
      expect(unknownEvent.requiresConfirmation).toBe(true);
    });

    it('rejects malformed or out-of-range AI JSON', () => {
      expect(() =>
        AIInterpretationSchema.parse({
          eventType: 'invalid_event',
          direction: 'left',
          urgency: 'normal',
          distance: 'near',
          confidence: 0.9,
          requiresConfirmation: false,
        })
      ).toThrow();

      expect(() =>
        AIInterpretationSchema.parse({
          eventType: 'warning',
          direction: 'none',
          urgency: 'high',
          distance: 'near',
          confidence: 1.5,
          requiresConfirmation: false,
        })
      ).toThrow();
    });
  });

  describe('SemanticMeaningSchema', () => {
    it('rejects missing fields', () => {
      expect(() =>
        SemanticMeaningSchema.parse({
          eventType: 'warning',
          direction: 'none',
        })
      ).toThrow();
    });
  });

  describe('CustomPatternFormSchema', () => {
    it('validates a well-formed custom pattern', () => {
      const parsed = CustomPatternFormSchema.parse({
        name: '  Gentle Doorbell ',
        description: 'Someone is at the door',
        category: 'Notifications',
        segments: [
          { type: 'pulse', durationMs: 160, amplitude: 180 },
          { type: 'pause', durationMs: 120, amplitude: 0 },
          { type: 'pulse', durationMs: 400, amplitude: 220 },
        ],
      });
      expect(parsed.name).toBe('Gentle Doorbell');
      expect(parsed.segments).toHaveLength(3);
    });

    it('rejects pause-only or excessively long custom patterns', () => {
      expect(() =>
        CustomPatternFormSchema.parse({
          name: 'Silent Only',
          description: 'Invalid silent sequence',
          category: 'Actions',
          segments: [{ type: 'pause', durationMs: 200, amplitude: 0 }],
        })
      ).toThrow();

      expect(() =>
        CustomPatternFormSchema.parse({
          name: 'Too Long',
          description: 'Exceeds max duration',
          category: 'Alerts',
          segments: Array.from({ length: 10 }, () => ({
            type: 'pulse' as const,
            durationMs: 1200,
            amplitude: 200,
          })),
        })
      ).toThrow();
    });
  });

  describe('LearningSessionSchema', () => {
    it('validates recorded quiz session structure', () => {
      const session = LearningSessionSchema.parse({
        id: 'session-1',
        difficulty: 'intermediate',
        totalQuestions: 2,
        correctAnswers: 1,
        incorrectAnswers: 1,
        accuracy: 50,
        durationSeconds: 18,
        answers: [
          {
            questionId: 'q1',
            patternId: 'official_left_turn',
            category: 'Navigation',
            selectedAnswer: 'Left Turn',
            correctAnswer: 'Left Turn',
            isCorrect: true,
            responseTimeMs: 2400,
          },
          {
            questionId: 'q2',
            patternId: 'official_warning',
            category: 'Alerts',
            selectedAnswer: 'Success',
            correctAnswer: 'Warning',
            isCorrect: false,
            responseTimeMs: 3100,
          },
        ],
      });
      expect(session.answers).toHaveLength(2);
    });
  });

  describe('ClientEnv', () => {
    it('accepts EXPO_PUBLIC_SUPABASE_KEY when EXPO_PUBLIC_SUPABASE_ANON_KEY is unset', () => {
      const env = parseClientEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'https://demo-project.supabase.co',
        EXPO_PUBLIC_SUPABASE_KEY: 'sb_publishable_test_key',
      });
      expect(env.EXPO_PUBLIC_SUPABASE_ANON_KEY).toBe('sb_publishable_test_key');
      expect(isSupabaseConfigured(env)).toBe(true);
    });

    it('prefers EXPO_PUBLIC_SUPABASE_ANON_KEY when both are provided', () => {
      const env = parseClientEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'https://demo-project.supabase.co',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon_primary',
        EXPO_PUBLIC_SUPABASE_KEY: 'sb_publishable_fallback',
      });
      expect(env.EXPO_PUBLIC_SUPABASE_ANON_KEY).toBe('anon_primary');
    });

    it('exposes a typed getClientEnv snapshot safely', () => {
      const env = getClientEnv();
      expect(['development', 'preview', 'production']).toContain(env.EXPO_PUBLIC_APP_ENV);
    });
  });
});
