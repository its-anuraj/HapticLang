import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.1';

/**
 * Verifies that none of the client-supplied UUID primary keys already belong
 * to a different Clerk user before executing a service-role upsert.
 */
export async function findForeignOwnedIds(
  admin: SupabaseClient,
  table: 'custom_patterns' | 'translation_history' | 'learning_sessions' | 'learning_answers',
  ids: string[],
  expectedUserId: string
): Promise<string[]> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  const { data, error } = await admin
    .from(table)
    .select('id, clerk_user_id')
    .in('id', uniqueIds);

  if (error) {
    throw error;
  }

  return (data ?? [])
    .filter((row: { id: string; clerk_user_id: string }) => row.clerk_user_id !== expectedUserId)
    .map((row: { id: string }) => row.id);
}
