# HapticLang API Contracts (Supabase Edge Functions)

All Edge Functions live under `supabase/functions/`, return strict JSON with consistent error envelopes, enforce input validation via Zod, and never expose internal secrets or stack traces.

## Common Error Envelope

```json
{
  "success": false,
  "error": {
    "code": "INVALID_INPUT",
    "message": "Please enter a valid message."
  }
}
```

Standard codes: `INVALID_INPUT`, `UNAUTHORIZED`, `RATE_LIMITED`, `AI_UNAVAILABLE`, `AI_INVALID_RESPONSE`, `VALIDATION_ERROR`, `DATABASE_ERROR`, `INTERNAL_ERROR`.

---

## Endpoint 1: `POST /functions/v1/translate-message`

Extracts structured semantic fields from natural language using Gemini (server-side `GEMINI_API_KEY`). Does **not** generate vibration timings.

- **Auth:** Accepts authenticated Clerk JWT or guest invocations (guest rate limit stricter than authenticated users, tracked per IP/user key in memory/DB window).
- **Request:**
  ```json
  {
    "message": "Your cab is waiting on your left."
  }
  ```
  - Validated with Zod: trimmed string, `1..500` chars.
- **Success Response (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "eventType": "cab_arrival",
      "direction": "left",
      "urgency": "normal",
      "distance": "near",
      "confidence": 0.94,
      "requiresConfirmation": false
    }
  }
  ```
- **Model Validation Rules:** Output must match Zod enum schema (`eventType`, `direction`, `urgency`, `distance`, `confidence` `0..1`, `requiresConfirmation` boolean). Any confidence `< 0.75` or unknown critical fields automatically sets `requiresConfirmation: true`.

---

## Endpoint 2: `POST /functions/v1/sync-user-data`

Synchronizes eligible local records (`preferences`, `customPatterns`, `favorites`, `translationHistory`, deleted IDs) into PostgreSQL for the authenticated Clerk user.

- **Auth:** Required Clerk JWT verified via JWKS/Supabase auth; identity `sub` derived strictly from verified JWT.
- **Request:** Validated payload with bounded arrays and Zod-validated segments/semantics.
- **Idempotency:** Uses client-generated UUIDs (`upsert` with `onConflict: 'id'` and user ownership check).
- **Success Response (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "syncedCounts": {
        "preferences": 1,
        "customPatterns": 2,
        "favorites": 3,
        "history": 5
      },
      "serverTimestamp": "2026-12-04T12:00:00.000Z"
    }
  }
  ```

---

## Endpoint 3: `POST /functions/v1/save-learning-session`

Validates and saves a completed quiz session and its individual recorded answers atomically.

- **Auth:** Required Clerk JWT.
- **Server-Side Integrity Checks:** Recomputes `correctAnswers`, `incorrectAnswers`, and `accuracy` from `answers[]` on the server so forged metrics are rejected.
- **Success Response (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "sessionId": "uuid",
      "savedAnswers": 10,
      "accuracy": 80
    }
  }
  ```
