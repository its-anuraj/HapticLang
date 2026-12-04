import { z } from 'npm:zod@3.24.2';
import { verifyClerkTokenFromRequest } from '../_shared/auth.ts';
import { corsHeaders, jsonError, jsonSuccess } from '../_shared/http.ts';

const EVENT_TYPES = [
  'cab_arrival',
  'delivery_arrival',
  'navigation',
  'warning',
  'success',
  'notification',
  'task_complete',
  'unknown',
] as const;

const DIRECTIONS = ['left', 'right', 'forward', 'backward', 'none', 'unknown'] as const;
const URGENCIES = ['low', 'normal', 'high', 'critical', 'unknown'] as const;
const DISTANCES = ['near', 'medium', 'far', 'unknown'] as const;

const RequestSchema = z.object({
  message: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 1, 'Please enter a valid message.')
    .refine((s) => s.length <= 500, 'Message must be 500 characters or fewer.'),
});

const SemanticResponseSchema = z.object({
  eventType: z.enum(EVENT_TYPES),
  direction: z.enum(DIRECTIONS),
  urgency: z.enum(URGENCIES),
  distance: z.enum(DISTANCES),
  confidence: z.number().min(0).max(1),
  requiresConfirmation: z.boolean(),
});

// Simple per-isolate sliding-window rate limiter
const rateWindow = new Map<string, number[]>();
const WINDOW_MS = 60_000;

function isRateLimited(key: string, maxRequests: number): boolean {
  const now = Date.now();
  const timestamps = (rateWindow.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (timestamps.length >= maxRequests) {
    rateWindow.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  rateWindow.set(key, timestamps);
  return false;
}

const SYSTEM_PROMPT = `You are HapticLang's semantic interpreter.
Your ONLY job is to extract structured meaning from a short user message so a separate deterministic engine can encode it into a vibration pattern.

Rules:
1. Return ONLY valid JSON matching the schema. Do NOT generate vibration timings, pulse arrays, or code.
2. Only use the allowed enum values:
   - eventType: cab_arrival | delivery_arrival | navigation | warning | success | notification | task_complete | unknown
   - direction: left | right | forward | backward | none | unknown
   - urgency: low | normal | high | critical | unknown
   - distance: near | medium | far | unknown
3. Never invent details that are not implied by the message. Use "none" when a non-spatial event has no direction; use "unknown" when a detail is genuinely missing or ambiguous.
4. Default urgency to "normal" for neutral statements unless clearly low ("gentle", "minor"), high ("important", "urgent", "watch out"), or critical ("emergency", "danger", "immediately").
5. Set confidence between 0 and 1. Set requiresConfirmation to true whenever confidence < 0.75 or when meaning/direction is ambiguous or unknown.`;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonError('METHOD_NOT_ALLOWED', 'Only POST requests are supported.', 405);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError('INVALID_INPUT', 'Request body must be valid JSON.', 400);
  }

  const parsedInput = RequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return jsonError(
      'INVALID_INPUT',
      parsedInput.error.issues[0]?.message ?? 'Please enter a valid message.',
      400
    );
  }

  let rateKey = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'guest';
  let maxPerMin = 20;
  try {
    const verified = await verifyClerkTokenFromRequest(req);
    if (verified) {
      rateKey = `user:${verified.userId}`;
      maxPerMin = 60;
    }
  } catch {
    // Allow guest usage even if optional auth verification fails or JWKS isn't configured
  }

  if (isRateLimited(rateKey, maxPerMin)) {
    return jsonError(
      'RATE_LIMITED',
      'Too many translation requests right now. Please wait a moment and try again.',
      429
    );
  }

  const geminiKey = Deno.env.get('GEMINI_API_KEY');
  if (!geminiKey) {
    return jsonError(
      'AI_UNAVAILABLE',
      'AI semantic translator is not configured on the backend yet.',
      503
    );
  }

  const model = Deno.env.get('AI_MODEL') || 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const geminiResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: parsedInput.data.message }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              eventType: { type: 'STRING', enum: [...EVENT_TYPES] },
              direction: { type: 'STRING', enum: [...DIRECTIONS] },
              urgency: { type: 'STRING', enum: [...URGENCIES] },
              distance: { type: 'STRING', enum: [...DISTANCES] },
              confidence: { type: 'NUMBER' },
              requiresConfirmation: { type: 'BOOLEAN' },
            },
            required: [
              'eventType',
              'direction',
              'urgency',
              'distance',
              'confidence',
              'requiresConfirmation',
            ],
          },
        },
      }),
    });

    if (!geminiResponse.ok) {
      return jsonError(
        'AI_UNAVAILABLE',
        'We could not reach the semantic interpreter right now. Try again or choose the meaning manually.',
        502
      );
    }

    const payload = await geminiResponse.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== 'string') {
      return jsonError(
        'AI_INVALID_RESPONSE',
        'The semantic interpreter returned an empty response.',
        502
      );
    }

    let candidateJson: unknown;
    try {
      candidateJson = JSON.parse(rawText);
    } catch {
      return jsonError(
        'AI_INVALID_RESPONSE',
        'The semantic interpreter returned malformed JSON.',
        502
      );
    }

    const validated = SemanticResponseSchema.safeParse(candidateJson);
    if (!validated.success) {
      return jsonError(
        'AI_INVALID_RESPONSE',
        'The semantic interpreter returned unsupported fields.',
        502
      );
    }

    const normalized = {
      ...validated.data,
      requiresConfirmation:
        validated.data.requiresConfirmation ||
        validated.data.confidence < 0.75 ||
        validated.data.eventType === 'unknown',
    };

    return jsonSuccess(normalized, 200);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return jsonError(
        'AI_UNAVAILABLE',
        'Semantic translation timed out. Please retry or select the meaning manually.',
        504
      );
    }
    return jsonError(
      'AI_UNAVAILABLE',
      'Semantic translation failed unexpectedly. Try again or select manually.',
      502
    );
  } finally {
    clearTimeout(timeout);
  }
});
