-- HapticLang PostgreSQL Schema & Row Level Security
-- Identity Provider: Clerk (Third-Party Auth JWT integration via auth.jwt() ->> 'sub')

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Helper for Clerk user ID extraction strictly from verified JWT sub claim
CREATE OR REPLACE FUNCTION public.current_clerk_user_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
SET search_path = ''
AS $$
  SELECT NULLIF(auth.jwt() ->> 'sub', '');
$$;

-- Table 1: profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT UNIQUE NOT NULL,
  display_name TEXT,
  email TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_profiles_clerk_user_id ON public.profiles(clerk_user_id);

-- Table 2: user_preferences
CREATE TABLE IF NOT EXISTS public.user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT UNIQUE NOT NULL,
  vibration_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  vibration_strength NUMERIC(3, 2) NOT NULL DEFAULT 1.0 CHECK (vibration_strength >= 0.35 AND vibration_strength <= 1.0),
  preferred_difficulty TEXT NOT NULL DEFAULT 'beginner' CHECK (preferred_difficulty IN ('beginner', 'intermediate', 'advanced')),
  sound_feedback_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  haptic_preview_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_user_preferences_clerk_user_id ON public.user_preferences(clerk_user_id);

-- Table 3: translation_history
CREATE TABLE IF NOT EXISTS public.translation_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT NOT NULL,
  original_message TEXT NOT NULL CHECK (char_length(original_message) BETWEEN 1 AND 500),
  event_type TEXT NOT NULL,
  direction TEXT NOT NULL,
  urgency TEXT NOT NULL,
  distance TEXT NOT NULL,
  confidence NUMERIC(4, 3) CHECK (confidence >= 0 AND confidence <= 1),
  pattern_id TEXT NOT NULL,
  codebook_version TEXT NOT NULL DEFAULT '1.0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_translation_history_user_created
  ON public.translation_history(clerk_user_id, created_at DESC);

-- Table 4: custom_patterns
CREATE TABLE IF NOT EXISTS public.custom_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT NOT NULL,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Notifications' CHECK (category IN ('Navigation', 'Alerts', 'Notifications', 'Actions', 'Safety')),
  segments JSONB NOT NULL,
  total_duration_ms INTEGER NOT NULL CHECK (total_duration_ms > 0 AND total_duration_ms <= 10000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_custom_patterns_updated_at
  BEFORE UPDATE ON public.custom_patterns
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_custom_patterns_user_updated
  ON public.custom_patterns(clerk_user_id, updated_at DESC);

-- Table 5: favorite_patterns
CREATE TABLE IF NOT EXISTS public.favorite_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT NOT NULL,
  pattern_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (clerk_user_id, pattern_id)
);

CREATE INDEX IF NOT EXISTS idx_favorite_patterns_user
  ON public.favorite_patterns(clerk_user_id);

-- Table 6: learning_sessions
CREATE TABLE IF NOT EXISTS public.learning_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  correct_answers INTEGER NOT NULL CHECK (correct_answers >= 0),
  incorrect_answers INTEGER NOT NULL CHECK (incorrect_answers >= 0),
  accuracy NUMERIC(5, 2) NOT NULL CHECK (accuracy >= 0 AND accuracy <= 100),
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_sessions_user_created
  ON public.learning_sessions(clerk_user_id, created_at DESC);

-- Table 7: learning_answers
CREATE TABLE IF NOT EXISTS public.learning_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.learning_sessions(id) ON DELETE CASCADE,
  clerk_user_id TEXT NOT NULL,
  pattern_id TEXT NOT NULL,
  category TEXT NOT NULL,
  selected_answer TEXT NOT NULL,
  correct_answer TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL,
  response_time_ms INTEGER NOT NULL CHECK (response_time_ms >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_answers_session
  ON public.learning_answers(session_id);
CREATE INDEX IF NOT EXISTS idx_learning_answers_user_created
  ON public.learning_answers(clerk_user_id, created_at DESC);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.translation_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorite_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_answers ENABLE ROW LEVEL SECURITY;

-- profiles policies
CREATE POLICY "Users read own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (clerk_user_id = (SELECT public.current_clerk_user_id()));
CREATE POLICY "Users insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (clerk_user_id = (SELECT public.current_clerk_user_id()));
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (clerk_user_id = (SELECT public.current_clerk_user_id()))
  WITH CHECK (clerk_user_id = (SELECT public.current_clerk_user_id()));
CREATE POLICY "Users delete own profile"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (clerk_user_id = (SELECT public.current_clerk_user_id()));

-- user_preferences policies
CREATE POLICY "Users manage own preferences"
  ON public.user_preferences FOR ALL
  TO authenticated
  USING (clerk_user_id = (SELECT public.current_clerk_user_id()))
  WITH CHECK (clerk_user_id = (SELECT public.current_clerk_user_id()));

-- translation_history policies
CREATE POLICY "Users manage own translation history"
  ON public.translation_history FOR ALL
  TO authenticated
  USING (clerk_user_id = (SELECT public.current_clerk_user_id()))
  WITH CHECK (clerk_user_id = (SELECT public.current_clerk_user_id()));

-- custom_patterns policies
CREATE POLICY "Users manage own custom patterns"
  ON public.custom_patterns FOR ALL
  TO authenticated
  USING (clerk_user_id = (SELECT public.current_clerk_user_id()))
  WITH CHECK (clerk_user_id = (SELECT public.current_clerk_user_id()));

-- favorite_patterns policies
CREATE POLICY "Users manage own favorites"
  ON public.favorite_patterns FOR ALL
  TO authenticated
  USING (clerk_user_id = (SELECT public.current_clerk_user_id()))
  WITH CHECK (clerk_user_id = (SELECT public.current_clerk_user_id()));

-- learning_sessions policies
CREATE POLICY "Users manage own learning sessions"
  ON public.learning_sessions FOR ALL
  TO authenticated
  USING (clerk_user_id = (SELECT public.current_clerk_user_id()))
  WITH CHECK (clerk_user_id = (SELECT public.current_clerk_user_id()));

-- learning_answers policies (enforces session ownership too)
CREATE POLICY "Users manage own learning answers"
  ON public.learning_answers FOR ALL
  TO authenticated
  USING (
    clerk_user_id = (SELECT public.current_clerk_user_id())
    AND EXISTS (
      SELECT 1 FROM public.learning_sessions s
      WHERE s.id = learning_answers.session_id
        AND s.clerk_user_id = (SELECT public.current_clerk_user_id())
    )
  )
  WITH CHECK (
    clerk_user_id = (SELECT public.current_clerk_user_id())
    AND EXISTS (
      SELECT 1 FROM public.learning_sessions s
      WHERE s.id = learning_answers.session_id
        AND s.clerk_user_id = (SELECT public.current_clerk_user_id())
    )
  );
