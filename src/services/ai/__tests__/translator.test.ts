import NetInfo from '@react-native-community/netinfo';
import {
  SupabaseGeminiTranslator,
  TranslatorServiceError,
} from '@/services/ai/translator';

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(async () => ({ isConnected: true })),
}));

describe('SupabaseGeminiTranslator Service', () => {
  const originalFetch = globalThis.fetch;
  const mockEnv = () => ({
    EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: undefined,
    EXPO_PUBLIC_SUPABASE_URL: 'https://demo-project.supabase.co',
    EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key-placeholder',
    EXPO_PUBLIC_APP_ENV: 'development' as const,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('rejects empty or whitespace messages before hitting the network', async () => {
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const translator = new SupabaseGeminiTranslator(mockEnv);
    await expect(translator.translateMessage('   ')).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails gracefully with OFFLINE when device has no connectivity', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: false });
    const translator = new SupabaseGeminiTranslator(mockEnv);
    await expect(translator.translateMessage('Cab is waiting')).rejects.toMatchObject({
      code: 'OFFLINE',
    });
  });

  it('validates legitimate AI JSON output through Zod', async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: {
          eventType: 'cab_arrival',
          direction: 'left',
          urgency: 'normal',
          distance: 'near',
          confidence: 0.94,
          requiresConfirmation: false,
        },
      }),
    })) as unknown as typeof fetch;

    const translator = new SupabaseGeminiTranslator(mockEnv);
    const res = await translator.translateMessage('Your cab is waiting on your left.');
    expect(res.eventType).toBe('cab_arrival');
    expect(res.direction).toBe('left');
    expect(res.requiresConfirmation).toBe(false);
  });

  it('rejects invalid AI semantic enums returned by the backend', async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: {
          eventType: 'unsupported_alien_event',
          direction: 'left',
          urgency: 'normal',
          distance: 'near',
          confidence: 0.9,
          requiresConfirmation: false,
        },
      }),
    })) as unknown as typeof fetch;

    const translator = new SupabaseGeminiTranslator(mockEnv);
    await expect(translator.translateMessage('Test message')).rejects.toBeInstanceOf(
      TranslatorServiceError
    );
  });

  it('handles non-JSON server errors and request aborts cleanly', async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error('SyntaxError');
      },
    })) as unknown as typeof fetch;

    const translator = new SupabaseGeminiTranslator(mockEnv);
    await expect(translator.translateMessage('Delivery here')).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });

    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    globalThis.fetch = jest.fn(async () => {
      throw abortErr;
    }) as unknown as typeof fetch;

    await expect(translator.translateMessage('Delivery here')).rejects.toMatchObject({
      code: 'TIMEOUT',
    });
  });
});
