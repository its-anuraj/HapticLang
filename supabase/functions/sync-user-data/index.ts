import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { z } from 'npm:zod@3.24.2';
import { verifyClerkTokenFromRequest } from '../_shared/auth.ts';
import { corsHeaders, jsonError, jsonSuccess } from '../_shared/http.ts';
import { findForeignOwnedIds } from '../_shared/ownership.ts';

const SegmentSchema = z.object({
  type: z.enum(['pulse', 'pause']),
  durationMs: z.number().int().min(40).max(2000),
  amplitude: z.number().int().min(0).max(255),
  label: z.string().max(40).optional(),
});

const SyncPayloadSchema = z.object({
  preferences: z
    .object({
      vibrationEnabled: z.boolean(),
      vibrationStrength: z.number().min(0.35).max(1),
      preferredDifficulty: z.enum(['beginner', 'intermediate', 'advanced']),
      soundFeedbackEnabled: z.boolean(),
      reducedMotion: z.boolean(),
      hapticPreviewEnabled: z.boolean(),
    })
    .optional(),
  customPatterns: z
    .array(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(2).max(60),
        description: z.string().max(200),
        category: z.enum(['Navigation', 'Alerts', 'Notifications', 'Actions', 'Safety']),
        segments: z.array(SegmentSchema).min(1).max(32),
        totalDurationMs: z.number().int().min(40).max(10000),
        createdAt: z.string(),
        updatedAt: z.string(),
      })
    )
    .max(100)
    .default([]),
  favorites: z.array(z.object({ patternId: z.string().min(1).max(120), createdAt: z.string() })).max(200).default([]),
  history: z
    .array(
      z.object({
        id: z.string().uuid(),
        originalMessage: z.string().min(1).max(500),
        eventType: z.string().min(1),
        direction: z.string().min(1),
        urgency: z.string().min(1),
        distance: z.string().min(1),
        confidence: z.number().min(0).max(1).nullable().optional(),
        patternId: z.string().min(1),
        codebookVersion: z.string().min(1),
        createdAt: z.string(),
      })
    )
    .max(200)
    .default([]),
  deletedCustomPatternIds: z.array(z.string().uuid()).max(100).default([]),
  deletedHistoryIds: z.array(z.string().uuid()).max(200).default([]),
  deletedFavoritePatternIds: z.array(z.string().min(1).max(120)).max(200).default([]),
  profile: z
    .object({
      displayName: z.string().max(120).nullable().optional(),
      email: z.string().email().nullable().optional(),
      avatarUrl: z.string().url().nullable().optional(),
    })
    .optional(),
});

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonError('METHOD_NOT_ALLOWED', 'Only POST requests are supported.', 405);
  }

  let verified: { userId: string } | null = null;
  try {
    verified = await verifyClerkTokenFromRequest(req);
  } catch {
    return jsonError('UNAUTHORIZED', 'Authentication verification failed.', 401);
  }

  if (!verified) {
    return jsonError('UNAUTHORIZED', 'Please sign in to synchronize your cloud data.', 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError('INVALID_INPUT', 'Request body must be valid JSON.', 400);
  }

  const parsed = SyncPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Sync payload failed validation.',
      400
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonError('DATABASE_ERROR', 'Cloud storage is not configured on the backend.', 503);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const userId = verified.userId;
  const data = parsed.data;

  try {
    if (data.profile) {
      const { error: profileErr } = await admin.from('profiles').upsert(
        {
          clerk_user_id: userId,
          display_name: data.profile.displayName ?? null,
          email: data.profile.email ?? null,
          avatar_url: data.profile.avatarUrl ?? null,
        },
        { onConflict: 'clerk_user_id' }
      );
      if (profileErr) throw profileErr;
    }

    let prefCount = 0;
    if (data.preferences) {
      const { error } = await admin.from('user_preferences').upsert(
        {
          clerk_user_id: userId,
          vibration_enabled: data.preferences.vibrationEnabled,
          vibration_strength: data.preferences.vibrationStrength,
          preferred_difficulty: data.preferences.preferredDifficulty,
          sound_feedback_enabled: data.preferences.soundFeedbackEnabled,
          reduced_motion: data.preferences.reducedMotion,
          haptic_preview_enabled: data.preferences.hapticPreviewEnabled,
        },
        { onConflict: 'clerk_user_id' }
      );
      if (error) throw error;
      prefCount = 1;
    }

    if (data.deletedCustomPatternIds.length > 0) {
      const { error: delCustomErr } = await admin
        .from('custom_patterns')
        .delete()
        .eq('clerk_user_id', userId)
        .in('id', data.deletedCustomPatternIds);
      if (delCustomErr) throw delCustomErr;
    }

    if (data.customPatterns.length > 0) {
      const foreignPatternIds = await findForeignOwnedIds(
        admin,
        'custom_patterns',
        data.customPatterns.map((p) => p.id),
        userId
      );
      if (foreignPatternIds.length > 0) {
        return jsonError('FORBIDDEN', 'You do not have permission to modify one or more patterns.', 403);
      }

      const rows = data.customPatterns.map((p) => ({
        id: p.id,
        clerk_user_id: userId,
        name: p.name,
        description: p.description,
        category: p.category,
        segments: p.segments,
        total_duration_ms: p.totalDurationMs,
        created_at: p.createdAt,
        updated_at: p.updatedAt,
      }));
      const { error } = await admin.from('custom_patterns').upsert(rows, { onConflict: 'id' });
      if (error) throw error;
    }

    if (data.deletedFavoritePatternIds.length > 0) {
      const { error: delFavErr } = await admin
        .from('favorite_patterns')
        .delete()
        .eq('clerk_user_id', userId)
        .in('pattern_id', data.deletedFavoritePatternIds);
      if (delFavErr) throw delFavErr;
    }

    if (data.favorites.length > 0) {
      const favRows = data.favorites.map((f) => ({
        clerk_user_id: userId,
        pattern_id: f.patternId,
        created_at: f.createdAt,
      }));
      const { error } = await admin
        .from('favorite_patterns')
        .upsert(favRows, { onConflict: 'clerk_user_id,pattern_id' });
      if (error) throw error;
    }

    if (data.deletedHistoryIds.length > 0) {
      const { error: delHistErr } = await admin
        .from('translation_history')
        .delete()
        .eq('clerk_user_id', userId)
        .in('id', data.deletedHistoryIds);
      if (delHistErr) throw delHistErr;
    }

    if (data.history.length > 0) {
      const foreignHistoryIds = await findForeignOwnedIds(
        admin,
        'translation_history',
        data.history.map((h) => h.id),
        userId
      );
      if (foreignHistoryIds.length > 0) {
        return jsonError('FORBIDDEN', 'You do not have permission to modify one or more history records.', 403);
      }

      const histRows = data.history.map((h) => ({
        id: h.id,
        clerk_user_id: userId,
        original_message: h.originalMessage,
        event_type: h.eventType,
        direction: h.direction,
        urgency: h.urgency,
        distance: h.distance,
        confidence: h.confidence ?? null,
        pattern_id: h.patternId,
        codebook_version: h.codebookVersion,
        created_at: h.createdAt,
      }));
      const { error } = await admin
        .from('translation_history')
        .upsert(histRows, { onConflict: 'id' });
      if (error) throw error;
    }

    return jsonSuccess({
      syncedCounts: {
        preferences: prefCount,
        customPatterns: data.customPatterns.length,
        favorites: data.favorites.length,
        history: data.history.length,
      },
      serverTimestamp: new Date().toISOString(),
    });
  } catch {
    return jsonError('DATABASE_ERROR', 'Unable to sync records to cloud storage.', 500);
  }
});
