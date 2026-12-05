# HapticLang Architecture

## 1. Architectural Principles

- **Android-First Native Precision, Cross-Platform Cleanliness:** Business logic, Zod validation, and the deterministic haptic encoder are 100% pure TypeScript modules independent of React and Android APIs.
- **Strict Separation of Concerns:**
  - **AI Layer** (`services/ai`, Supabase `translate-message` Edge Function) extracts structured semantic JSON only. It never touches hardware APIs or generates pulse timings.
  - **Deterministic Engine** (`features/haptics/engine`) compiles validated `SemanticMeaning` into `HapticPattern` using versioned `Codebook v1.0`.
  - **Playback Abstraction** (`services/haptics`, `modules/haptic-waveform`) detects device capabilities, executes hardware waveforms (`VibrationEffect.createWaveform` via Kotlin local Expo module on Android, fallback to RN `Vibration` / `expo-haptics`), prevents overlapping playback, and stops cleanly on backgrounding/navigation.
  - **Local-First Persistence** (`database/`) stores preferences, translation history, custom patterns, favourites, learning sessions/answers, and sync queue in Expo SQLite (+ lightweight UI flags in AsyncStorage).
  - **Cloud & Identity** (`services/supabase`, `services/sync`, `@clerk/expo`) integrates Clerk identity with Supabase JWT verification & PostgreSQL RLS without blocking Guest Mode.

## 2. Folder Structure

```
HapticLang/
├── modules/
│   ├── haptic-waveform/             # Local Expo Kotlin module (VibratorManager + VibrationEffect)
│   └── haptic-notifications/        # Local Expo Kotlin module (NotificationListenerService + allowlist + background fallback)
├── supabase/
│   ├── migrations/                  # PostgreSQL schema + RLS policies + triggers
│   └── functions/                   # Edge Functions: translate-message, sync-user-data, save-learning-session
├── src/
│   ├── app/                         # Expo Router screens & layouts
│   │   ├── _layout.tsx              # Providers: Clerk (if configured), QueryClient, SQLite bootstrap, SafeArea
│   │   ├── index.tsx                # Branded splash / onboarding gate
│   │   ├── (onboarding)/            # welcome.tsx, permissions.tsx
│   │   ├── (tabs)/                  # 5 primary tabs: index (Home), notifications, learn, practice, settings (+ hidden create, history)
│   │   ├── translator/              # index.tsx, result.tsx
│   │   ├── patterns/                # index.tsx, [patternId].tsx, custom/index.tsx, custom/editor.tsx
│   │   ├── notifications.tsx        # Deep route rendering NotificationsView
│   │   ├── learn/[levelId].tsx      # Guided interactive 5-level lesson player & contrast drills
│   │   ├── quiz/                    # index.tsx, session.tsx, results.tsx
│   │   ├── profile/                 # index.tsx, settings.tsx, account.tsx
│   │   └── auth/                    # sign-in.tsx, sign-up.tsx
│   ├── components/
│   │   ├── ui/                      # AppHeader, ScreenContainer, PrimaryButton, SecondaryButton, IconButton, InputField, CategoryChip, ProgressBar, ConfirmationModal, Toast
│   │   ├── feedback/                # EmptyState, ErrorState, LoadingState, OfflineBanner
│   │   └── layout/                  # SectionHeader
│   ├── constants/                   # Codebook constants, official pattern catalog seed, copy
│   ├── database/                    # SQLite schema, migrations, typed repositories (history, customPatterns, favorites, learning, syncQueue)
│   ├── features/
│   │   ├── accessibility/           # Sensory profiles, contrast/scale tokens, TalkBack detector & guide modal
│   │   ├── auth/                    # Clerk integration helpers & auth gate hooks
│   │   ├── haptics/
│   │   │   ├── codebook/            # v1.0 codebook tables & metadata
│   │   │   ├── engine/              # Pure deterministic encoder, validator, duration & description calculators
│   │   │   ├── playback/            # Playback coordinator, active-segment timer sync, AppState/navigation stop guards
│   │   │   └── components/          # PulseTimeline, PlaybackControls, PatternCard
│   │   ├── translator/              # MessageInput, SemanticEditor, translation hooks
│   │   ├── patterns/                # Search/filter hooks, custom pattern builder utilities
│   │   ├── learning/                # 5-level curriculum, quiz generator, scoring, evaluators, analytics calculator
│   │   ├── history/                 # Date grouping & history hooks
│   │   ├── notifications/           # Deterministic parser + state tracker, classifier, processor & VoiceNavigationCard
│   │   └── profile/                 # Hardware diagnostics & preferences UI
│   ├── hooks/                       # Network status, debounced search, haptic playback hook
│   ├── schemas/                     # Shared Zod schemas (semantic, pattern, customPattern, learning, api, env)
│   ├── services/
│   │   ├── ai/                      # Replaceable AI translator client calling Supabase Edge Function
│   │   ├── haptics/                 # Hardware capability probe & driver adapter
│   │   ├── supabase/                # Typed Supabase client wired with Clerk JWT getter
│   │   ├── sync/                    # Outbox local-to-cloud synchronization engine
│   │   └── voice/                   # expo-speech TTS feedback & push-to-talk deterministic voice commands
│   ├── store/                       # Zustand stores (translatorStore, playbackStore, learningStore, editorStore, preferencesStore)
│   ├── theme/                       # Design tokens derived from Stitch hapticlang_design_system.md
│   ├── types/                       # Shared TypeScript domain interfaces
│   └── utils/                       # Pure formatters, date grouping, error normalizers
```

## 3. State Management Boundaries

- **Zustand:** Ephemeral UI and workflow state (draft input, pending semantic edits, active pattern playback step/status, active quiz state, custom pattern editor draft, local user preferences).
- **TanStack Query:** Remote Supabase queries/mutations (cloud history, cloud custom patterns, cloud favourites, cloud learning stats, manual/auto sync triggers) with explicit query keys and cache invalidation.
- **Expo SQLite:** Source of truth for local-first offline operation and sync outbox queue.
- **Zod:** Runtime boundary validation at every external surface (AI JSON responses, API requests/responses, form inputs, SQLite JSON columns, environment variables).
