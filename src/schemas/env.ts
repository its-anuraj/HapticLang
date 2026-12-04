import { z } from 'zod';

const OptionalNonEmpty = z
  .string()
  .optional()
  .transform((val) => {
    const trimmed = val?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : undefined;
  });

export const ClientEnvSchema = z.object({
  EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: OptionalNonEmpty,
  EXPO_PUBLIC_SUPABASE_URL: OptionalNonEmpty.refine(
    (v) => !v || v.startsWith('https://') || v.startsWith('http://'),
    'EXPO_PUBLIC_SUPABASE_URL must be a valid HTTP(S) URL.'
  ),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: OptionalNonEmpty,
  EXPO_PUBLIC_APP_ENV: z.enum(['development', 'preview', 'production']).default('development'),
});

export type ClientEnv = z.infer<typeof ClientEnvSchema>;

export function getClientEnv(): ClientEnv {
  const parsed = ClientEnvSchema.safeParse({
    EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY,
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV ?? 'development',
  });

  if (!parsed.success) {
    console.warn('Invalid client environment configuration:', parsed.error.flatten().fieldErrors);
    return {
      EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: undefined,
      EXPO_PUBLIC_SUPABASE_URL: undefined,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: undefined,
      EXPO_PUBLIC_APP_ENV: 'development',
    };
  }

  return parsed.data;
}

export function isClerkConfigured(env: ClientEnv = getClientEnv()): boolean {
  return Boolean(env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY);
}

export function isSupabaseConfigured(env: ClientEnv = getClientEnv()): boolean {
  return Boolean(env.EXPO_PUBLIC_SUPABASE_URL && env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
}
