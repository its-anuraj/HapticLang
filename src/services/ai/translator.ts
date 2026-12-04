import NetInfo from '@react-native-community/netinfo';
import { TranslateApiResponseSchema } from '@/schemas/api';
import { ClientEnv, getClientEnv, isSupabaseConfigured } from '@/schemas/env';
import { MessageInputSchema } from '@/schemas/semantic';
import { AIInterpretation } from '@/types/haptics';

export type TranslatorErrorCode =
  | 'INVALID_INPUT'
  | 'OFFLINE'
  | 'NOT_CONFIGURED'
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'INVALID_RESPONSE'
  | 'PROVIDER_ERROR';

export class TranslatorServiceError extends Error {
  readonly code: TranslatorErrorCode;

  constructor(code: TranslatorErrorCode, message: string) {
    super(message);
    this.name = 'TranslatorServiceError';
    this.code = code;
  }
}

export interface SemanticTranslatorProvider {
  translateMessage(
    rawMessage: string,
    options?: { authToken?: string | null }
  ): Promise<AIInterpretation>;
}

export class SupabaseGeminiTranslator implements SemanticTranslatorProvider {
  constructor(private readonly resolveEnv: () => ClientEnv = getClientEnv) {}

  async translateMessage(
    rawMessage: string,
    options?: { authToken?: string | null }
  ): Promise<AIInterpretation> {
    const validatedInput = MessageInputSchema.safeParse({ message: rawMessage });
    if (!validatedInput.success) {
      throw new TranslatorServiceError(
        'INVALID_INPUT',
        validatedInput.error.issues[0]?.message ?? 'Please enter a valid message.'
      );
    }

    const netState = await NetInfo.fetch();
    if (netState.isConnected === false) {
      throw new TranslatorServiceError(
        'OFFLINE',
        "You're offline. Select the semantic meaning manually or open your saved patterns."
      );
    }

    const env = this.resolveEnv();
    if (!isSupabaseConfigured(env)) {
      throw new TranslatorServiceError(
        'NOT_CONFIGURED',
        'Cloud AI backend is not configured yet. Configure Supabase & Gemini in .env or select the semantic meaning manually below.'
      );
    }

    const endpoint = `${env.EXPO_PUBLIC_SUPABASE_URL!.replace(/\/$/, '')}/functions/v1/translate-message`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        apikey: env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
      };
      if (options?.authToken) {
        headers.Authorization = `Bearer ${options.authToken}`;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({ message: validatedInput.data.message }),
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new TranslatorServiceError(
          'INVALID_RESPONSE',
          'Received an unreadable response from the semantic translator.'
        );
      }

      const parsed = TranslateApiResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new TranslatorServiceError(
          'INVALID_RESPONSE',
          'We received an unexpected response format. Please retry or select manually.'
        );
      }

      if (!parsed.data.success) {
        if (response.status === 429 || parsed.data.error.code === 'RATE_LIMITED') {
          throw new TranslatorServiceError('RATE_LIMITED', parsed.data.error.message);
        }
        throw new TranslatorServiceError(
          parsed.data.error.code === 'AI_INVALID_RESPONSE' ? 'INVALID_RESPONSE' : 'PROVIDER_ERROR',
          parsed.data.error.message
        );
      }

      return parsed.data.data;
    } catch (err) {
      if (err instanceof TranslatorServiceError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new TranslatorServiceError(
          'TIMEOUT',
          'The translation request timed out. Please retry or select the meaning manually.'
        );
      }
      throw new TranslatorServiceError(
        'PROVIDER_ERROR',
        "We couldn't understand that message right now. Try again or select the meaning manually."
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

export const defaultTranslatorProvider: SemanticTranslatorProvider =
  new SupabaseGeminiTranslator();
