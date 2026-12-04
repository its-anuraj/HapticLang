import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { z } from 'npm:zod@3.24.2';
import { verifyClerkTokenFromRequest } from '../_shared/auth.ts';
import { corsHeaders, jsonError, jsonSuccess } from '../_shared/http.ts';
import { findForeignOwnedIds } from '../_shared/ownership.ts';

const AnswerSchema = z.object({
  id: z.string().uuid().optional(),
  patternId: z.string().min(1).max(120),
  category: z.enum(['Navigation', 'Alerts', 'Notifications', 'Actions', 'Safety']),
  selectedAnswer: z.string().min(1).max(200),
  correctAnswer: z.string().min(1).max(200),
  isCorrect: z.boolean(),
  responseTimeMs: z.number().int().min(0).max(600000),
});

const SaveSessionSchema = z.object({
  id: z.string().uuid(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  durationSeconds: z.number().int().min(0).max(7200),
  createdAt: z.string().optional(),
  answers: z.array(AnswerSchema).min(1).max(50),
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
    return jsonError('UNAUTHORIZED', 'Authentication is required to save cloud learning results.', 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError('INVALID_INPUT', 'Request body must be valid JSON.', 400);
  }

  const parsed = SaveSessionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid learning session payload.',
      400
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonError('DATABASE_ERROR', 'Cloud storage is not configured.', 503);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const payload = parsed.data;
  const totalQuestions = payload.answers.length;
  const correctAnswers = payload.answers.filter((a) => a.isCorrect).length;
  const incorrectAnswers = totalQuestions - correctAnswers;
  const accuracy = Number(((correctAnswers / totalQuestions) * 100).toFixed(2));

  try {
    const foreignSessionIds = await findForeignOwnedIds(
      admin,
      'learning_sessions',
      [payload.id],
      verified.userId
    );
    if (foreignSessionIds.length > 0) {
      return jsonError('FORBIDDEN', 'You do not have permission to update this learning session.', 403);
    }

    const answerIds = payload.answers.map((a) => a.id).filter((id): id is string => Boolean(id));
    const foreignAnswerIds = await findForeignOwnedIds(
      admin,
      'learning_answers',
      answerIds,
      verified.userId
    );
    if (foreignAnswerIds.length > 0) {
      return jsonError('FORBIDDEN', 'You do not have permission to modify one or more answers.', 403);
    }

    const { error: sessionErr } = await admin.from('learning_sessions').upsert(
      {
        id: payload.id,
        clerk_user_id: verified.userId,
        difficulty: payload.difficulty,
        total_questions: totalQuestions,
        correct_answers: correctAnswers,
        incorrect_answers: incorrectAnswers,
        accuracy,
        duration_seconds: payload.durationSeconds,
        created_at: payload.createdAt ?? new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (sessionErr) throw sessionErr;

    const answerRows = payload.answers.map((a) => ({
      id: a.id ?? crypto.randomUUID(),
      session_id: payload.id,
      clerk_user_id: verified.userId,
      pattern_id: a.patternId,
      category: a.category,
      selected_answer: a.selectedAnswer,
      correct_answer: a.correctAnswer,
      is_correct: a.isCorrect,
      response_time_ms: a.responseTimeMs,
    }));

    const { error: ansErr } = await admin
      .from('learning_answers')
      .upsert(answerRows, { onConflict: 'id' });
    if (ansErr) throw ansErr;

    return jsonSuccess({
      sessionId: payload.id,
      savedAnswers: answerRows.length,
      accuracy,
    });
  } catch {
    return jsonError('DATABASE_ERROR', 'Failed to persist learning session.', 500);
  }
});
