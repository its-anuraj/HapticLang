# HapticLang Testing Strategy & Verification Results

## 1. Automated Test Suites (`npm test`)

Run all unit, validation, playback, AI contract, learning engine, and UI component tests:

```bash
npm run typecheck
npm test -- --watchAll=false
```

### Automated Test Coverage

1. **`src/features/haptics/engine/__tests__/encoder.test.ts`**
   - Determinism check: identical semantic input yields identical pattern segments & IDs.
   - Exhaustive collision check: proves **all 840 supported combinations** (`7 events × 6 directions × 5 urgencies × 4 distances`) yield strictly unique waveform timing signatures (0 collisions).
   - Validation rejection: invalid or incomplete semantic input throws `HapticValidationError`.
   - Unsupported meaning safety: `eventType === 'unknown'` yields `playable: false` and empty `segments: []` (no vibration).
   - Official library uniqueness & comfortable duration bounds.

2. **`src/schemas/__tests__/schemas.test.ts`**
   - `MessageInputSchema`: trims whitespace, rejects empty/whitespace-only and `> 500` character inputs.
   - `AIInterpretationSchema`: enforces valid enums, `0..1` confidence, and forces `requiresConfirmation: true` when confidence `< 0.75` or `eventType === 'unknown'`.
   - `CustomPatternFormSchema`: rejects pause-only or over-duration (`> 10s`) patterns.
   - `LearningSessionSchema`: validates recorded answers and session metrics.

3. **`src/features/haptics/playback/__tests__/playback.test.ts`**
   - Converts segment lists to accurate Android alternating `[wait, pulse, pause, ...]` arrays.
   - Cancels prior vibrations to prevent overlapping playback on rapid taps.
   - Stops hardware motor immediately on `stopPlayback()`.
   - Blocks hardware vibration when `vibrationEnabled` is off or pattern is unsupported.

4. **`src/services/ai/__tests__/translator.test.ts`**
   - Rejects invalid inputs client-side before sending network requests.
   - Returns typed `OFFLINE` error when network is unavailable.
   - Validates real AI JSON responses via Zod and rejects malformed/unsupported enums.

5. **`src/features/learning/__tests__/learning.test.ts`**
   - Generates non-repeating randomized quiz questions with 4 distinct choices.
   - Evaluates Intermediate and Advanced multi-field responses accurately.
   - Computes real accuracy, average response time, strongest/weakest categories, and improvement deltas without fabricating baseline deltas.

6. **`src/components/__tests__/ui.test.tsx`**
   - Verifies UI rendering, interactive buttons, `PulseTimeline`, `PatternCard`, `QuizOption`, and `EmptyState` / `OfflineBanner` accessibility states.

---

## 2. Physical Android Device Verification Checklist

> Note: Automated tests and Android emulators verify logic, UI, and Gradle compilation, but an emulator does not have a physical linear/ERM vibration motor. Run the following checklist on a physical Android phone with the built APK before hackathon demo presentation:

- [ ] Install built APK (`adb install -r app-release.apk` or `app-debug.apk`).
- [ ] Onboarding Readiness check reports `Motor Detected: Yes` and accurate `Amplitude Control` support.
- [ ] Playing "Left Turn" produces two short taps followed by one long pulse; "Right Turn" reverses it.
- [ ] Tapping Play repeatedly cancels the previous waveform without overlapping buzzing.
- [ ] Tapping Stop Playback immediately halts mid-pattern vibration.
- [ ] Pressing Home / backgrounding the app mid-vibration stops playback immediately.
- [ ] Enabling Airplane Mode shows the Offline Banner while Pattern Library, Saved History, Custom Patterns, and Learn Mode continue working.
