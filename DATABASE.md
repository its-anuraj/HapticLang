# HapticLang Database Design (SQLite + Supabase PostgreSQL)

## 1. Identity Model

- **Authentication Provider:** Clerk (`@clerk/expo`).
- **Ownership Key:** `clerk_user_id` (`TEXT`).
- **Third-Party Auth Integration:** Supabase validates Clerk-issued JWTs via JWKS / Clerk Third-Party Auth. RLS policies read `auth.jwt()->>'sub'` directly from the verified JWT — never trusting client-passed user IDs.

## 2. PostgreSQL Tables (`supabase/migrations/001_initial_schema.sql`)

| Table | Key Columns | Purpose & Constraints |
| --- | --- | --- |
| `profiles` | `id UUID PK`, `clerk_user_id TEXT UNIQUE NOT NULL`, `display_name`, `email`, `avatar_url`, `created_at`, `updated_at` | User profile synced from Clerk |
| `user_preferences` | `id UUID PK`, `clerk_user_id TEXT UNIQUE NOT NULL`, `vibration_enabled`, `vibration_strength`, `preferred_difficulty`, `sound_feedback_enabled`, `reduced_motion`, `haptic_preview_enabled`, `created_at`, `updated_at` | Synced accessibility & haptic preferences |
| `translation_history` | `id UUID PK`, `clerk_user_id TEXT NOT NULL`, `original_message`, `event_type`, `direction`, `urgency`, `distance`, `confidence`, `pattern_id`, `codebook_version`, `created_at` | Saved semantic translation records |
| `custom_patterns` | `id UUID PK`, `clerk_user_id TEXT NOT NULL`, `name`, `description`, `category`, `segments JSONB NOT NULL`, `total_duration_ms INTEGER NOT NULL`, `created_at`, `updated_at` | User-authored custom tactile patterns |
| `favorite_patterns` | `id UUID PK`, `clerk_user_id TEXT NOT NULL`, `pattern_id TEXT NOT NULL`, `created_at` | `UNIQUE(clerk_user_id, pattern_id)` |
| `learning_sessions` | `id UUID PK`, `clerk_user_id TEXT NOT NULL`, `difficulty`, `total_questions`, `correct_answers`, `incorrect_answers`, `accuracy`, `duration_seconds`, `created_at` | Completed quiz summaries |
| `learning_answers` | `id UUID PK`, `session_id UUID FK -> learning_sessions(id) ON DELETE CASCADE`, `clerk_user_id TEXT NOT NULL`, `pattern_id`, `category`, `selected_answer`, `correct_answer`, `is_correct`, `response_time_ms`, `created_at` | Individual recorded quiz attempts |

## 3. Row Level Security (RLS)

Every table enables `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` with policies restricting `SELECT`, `INSERT`, `UPDATE`, and `DELETE` to:

```sql
(SELECT auth.jwt() ->> 'sub') = clerk_user_id
```

And `learning_answers` additionally enforces that `session_id` belongs to the authenticated `clerk_user_id`.

## 4. Local SQLite Tables (Expo SQLite)

Mirrors core tables locally (`local_translation_history`, `local_custom_patterns`, `local_favorites`, `local_learning_sessions`, `local_learning_answers`, `sync_outbox`) with `sync_status` (`pending | synced | failed`) and `deleted_at` tombstones so offline writes survive restarts and reconcile cleanly upon sign-in/reconnection.
