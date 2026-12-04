import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getClientEnv, isSupabaseConfigured } from '@/schemas/env';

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
