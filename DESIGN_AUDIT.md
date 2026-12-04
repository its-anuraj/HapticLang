# HapticLang — Stitch Design Audit & Screen Mapping

## 1. Existing Stitch Assets Inspected

Location: `stitch_hapticlang_mobile_ui_design_system/stitch_hapticlang_mobile_ui_design_system/`

1. **`hapticlang_design_system.md`** — Canonical tokens:
   - Palette: Warm White (`#FAFBF8`) canvas, Pure White (`#FFFFFF`) elevated cards, Deep Sage (`#527A65`) primary, Sage Green (`#729B83`) active pulse bars, Soft Mint (`#E5F1E9`) / Pale Mint (`#F0F7F2`) tonal surfaces, Sky Blue (`#A9C9D8`) / Soft Sky (`#EDF5F8`) secondary info, Primary Text (`#26372F`), Secondary Text (`#506259`), Muted (`#75837B`), Border (`#E5EBE6`), Semantic (`#6DAB83` success, `#D5A75C` warning, `#D47770` error, `#7FAFC3` info).
   - Typography: Inter font family, tabular numerals for metrics, clear headline/body/label scale.
   - Spacing & Radii: 4px base grid (`4, 8, 12, 16, 20, 24, 32`), radii (`10, 14, 18, 22, 24, full`), subtle `1px` borders, zero dark-mode-first surfaces, zero neon, zero heavy shadows.
   - Voice: Calm, human, accessible ("Understand Message", "Play Pattern", "Pulse", "Pause").
2. **`home_dashboard/code.html`** — Home screen with brand header, profile button, greeting, "Convert Message to Touch" input card, 3-column Quick Actions, Recent Activity cards, and 4-tab bottom shell (`Home`, `Create`, `Learn`, `History`).
3. **`ai_message_translator/code.html`** — Step 1/2 translator screen with character-counted input, Clear button, example suggestion chips, "Understand Message" CTA, processing indicator, and editable "Structured Meaning" parameter card.
4. **`haptic_pattern_result/code.html`** — Task-flow result screen with back navigation, pattern identity card, 3-column semantic summary grid, proportional Pulse Timeline bars, readable sequence string, primary Play Pattern + secondary Replay/Save/Customize controls, playback status toast, and hardware compatibility note.
5. **`pattern_library/code.html`** — Searchable, category-filtered catalog (`All, Navigation, Alerts, Notifications, Actions, Safety`) with pattern cards showing title, category pill, pulse description, mini pulse preview, and instant Play button + `+` button for custom patterns.
6. **`pattern_learning_mode/code.html`** — Learning progress summary card (Level, Patterns Learned, progress bar), 3-mode difficulty selector (`Beginner, Intermediate, Advanced`), blind pattern playback card, multiple-choice quiz options, and immediate feedback panel with explanation & Next Question CTA.
7. **`custom_pattern_creator/code.html`** — Form for Pattern Name, Meaning, Category, interactive horizontal Pulse Timeline builder (`+ Short`, `+ Long`, `+ Pause`, `Remove`), Pulse Duration (`Soft / Medium / Firm`) & Repeat Count (`1x / 2x / 3x`) selectors, Test Vibration & Save Pattern actions.

---

## 2. Screen-to-Route Mapping

| Stitch Design | Expo Router Route | Implementation Strategy |
| --- | --- | --- |
| `home_dashboard/code.html` | `src/app/(tabs)/index.tsx` | Direct port preserving layout + live SQLite recent activity, favourites strip, and offline/sync status chip |
| `ai_message_translator/code.html` | `src/app/(tabs)/create.tsx` & `src/app/translator/index.tsx` | Shared `TranslatorScreen` component used by the `Create` tab and `/translator` deep route |
| `haptic_pattern_result/code.html` | `src/app/translator/result.tsx` | Direct port driven by real deterministic `HapticPattern` output + live Android waveform progress & stop control |
| `pattern_library/code.html` | `src/app/patterns/index.tsx` | Direct port + Favourites & Custom filter chips + tap card to open detail |
| `pattern_learning_mode/code.html` | `src/app/(tabs)/learn.tsx` & `src/app/quiz/session.tsx` | `/(tabs)/learn` renders the Learning Overview, real SQLite progress, difficulty picker & lesson launch; `/quiz/session` renders the focused Stitch Active Quiz Card across all 3 modes |
| `custom_pattern_creator/code.html` | `src/app/patterns/custom/editor.tsx` | Direct port + segment tap-to-select/delete + duration limits + real SQLite persistence |

---

## 3. Missing Screens (Built Strictly with Stitch Tokens)

1. **`src/app/index.tsx`** (Splash / Initial Gate): Brand logo, tagline, tactile waveform bars, onboarding state check.
2. **`src/app/(onboarding)/welcome.tsx` & `permissions.tsx`**: 3 concise value-proposition slides + Hardware Vibration Test & compatibility screen, Skip/Continue controls.
3. **`src/app/(tabs)/history.tsx`**: Searchable translation history grouped by date (Today, Yesterday, Earlier), replay, delete individual item, clear all modal, empty state.
4. **`src/app/patterns/[patternId].tsx`**: Full pattern breakdown (official codebook metadata or custom label), favourite toggle, live timeline & playback, "Customize Copy" action.
5. **`src/app/patterns/custom/index.tsx`**: Dedicated custom patterns manager (play, edit, delete, sync status).
6. **`src/app/quiz/results.tsx`**: Real session performance metrics (accuracy, correct/incorrect, avg response time, strongest/weakest category, delta vs previous session).
7. **`src/app/profile/index.tsx`, `settings.tsx`, `account.tsx`**: Auth status, Clerk sign-in/out/account deletion, vibration strength & accessibility toggles (reduced motion, sound cue), hardware capability readout, cloud sync trigger, privacy/safety disclaimers.
8. **`src/app/auth/sign-in.tsx`, `sign-up.tsx`**: Clerk authentication flows with guest fallback and configuration status banner.

---

## 4. Design Inconsistencies & Functional Improvements Needed

1. **No Fake Mic / Dictation**: `home_dashboard/code.html` included a `mic` button that injected a hardcoded sentence in JS. In React Native, without a verified on-device Speech-to-Text native engine, faking dictation violates product integrity. We replace that corner action with an honest **"Try sample" / "Clear"** quick-fill button (`auto_fix_high` / `close` icon) that cycles real example prompts transparently.
2. **Character Limit Alignment**: `ai_message_translator/code.html` used `240` characters while the spec requires `500` characters (`0 / 500`). Standardized to `500` with Zod validation.
3. **Full Semantic Enums in Structured Meaning**: `ai_message_translator/code.html` listed 5 broad event options; we expose all 8 canonical semantic enums (`cab_arrival`, `delivery_arrival`, `navigation`, `warning`, `success`, `notification`, `task_complete`, `unknown`), 6 directions (`left`, `right`, `forward`, `backward`, `none`, `unknown`), 5 urgencies (`low`, `normal`, `high`, `critical`, `unknown`), and 4 distances (`near`, `medium`, `far`, `unknown`) with human-friendly labels, plus an explicit **Confidence & Confirmation Banner** whenever AI confidence `< 0.75` or `requiresConfirmation === true`.
4. **Real Waveforms Everywhere**: `pattern_library/code.html` and `haptic_pattern_result/code.html` used static HTML bars and one hardcoded `navigator.vibrate(...)` array. In the React Native app, `PulseTimeline` (both compact card preview and full interactive timeline) renders bars directly from `HapticSegment[]` and synchronizes highlight animation with the active hardware playback clock.
5. **Explicit Stop, Unsupported, Offline, Error & Empty States**: Added real playback state controls (`Idle`, `Playing`, `Completed`, `Stopped`, `Unsupported`, `Error`), an `OfflineBanner`, `EmptyState`, `ErrorState`, `LoadingState`, and `ConfirmationModal` across all screens.
6. **Custom vs Official Distinction**: Custom patterns display a distinct `Custom` Sky-Blue/Mint badge and never overwrite official Codebook `v1.0` semantic codes.
7. **WCAG Contrast**: Standardized muted metadata labels on `secondary-text` (`#506259`) / `muted-text` (`#75837B`) per `hapticlang_design_system.md` rather than `#9AA69E` on interactive labels.
