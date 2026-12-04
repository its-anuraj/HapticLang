import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getClientEnv, isSupabaseConfigured } from '@/schemas/env';

let cachedPublicClient: SupabaseClient | null = null;

/**
 * Shared React Native Supabase client configured with AsyncStorage persistence
 * for guest / non-Clerk operations when Supabase env variables are present.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (cachedPublicClient) {
    return cachedPublicClient;
  }

  const env = getClientEnv();
  if (!isSupabaseConfigured(env)) {
    return null;
  }

  cachedPublicClient = createClient(
    env.EXPO_PUBLIC_SUPABASE_URL!,
    env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    }
  );

  return cachedPublicClient;
}

export function createClerkSupabaseClient(
  getClerkToken: () => Promise<string | null>
): SupabaseClient | null {
  const env = getClientEnv();
  if (!isSupabaseConfigured(env)) {
    return null;
  }

  return createClient(env.EXPO_PUBLIC_SUPABASE_URL!, env.EXPO_PUBLIC_SUPABASE_ANON_KEY!, {
    accessToken: async () => {
      return (await getClerkToken()) ?? null;
    },
  });
}
