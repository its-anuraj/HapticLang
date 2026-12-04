# HapticLang

**Feel Information. Understand Without Looking.**

HapticLang is an Android-first cross-platform tactile communication mobile application built with React Native, Expo SDK 58, TypeScript, NativeWind, Expo Router, Expo SQLite, Clerk, and Supabase.

It translates natural-language messages into structured semantic meaning (via Gemini on a secure Supabase Edge Function) and compiles that meaning through a **deterministic versioned haptic encoding engine (Codebook v1.0)** into real physical vibration waveforms on Android hardware.

> **Important Accessibility & Safety Disclaimer:** HapticLang's tactile vocabulary is an application-defined communication codebook (`v1.0`), not a universal medical or safety standard. It is an assistive supplemental communication channel and must not replace emergency alerts, medical alarms, visual warnings, or primary safety systems. Vibration feel varies by device motor hardware.

---

## Core Capabilities

- **AI Semantic Translator + Manual Fallback:** Extracts `eventType`, `direction`, `urgency`, `distance`, `confidence`, and `requiresConfirmation` via a secure Supabase Edge Function (`translate-message`), validated strictly by Zod on both backend and client. When offline or unconfigured, users can select semantic fields manually without blocking the app.
- **Deterministic Haptic Encoding Engine (`v1.0`):** Pure, testable TypeScript module mapping validated semantic tuples to collision-free 4-slot tactile waveforms (verified across all 840 semantic combinations). Unsupported (`unknown`) event meanings never trigger arbitrary vibrations.
- **Native Android Waveform Playback:** Local Kotlin Expo Module (`modules/haptic-waveform`) utilizing `VibratorManager` / `Vibrator` and `VibrationEffect.createWaveform`, with capability inspection (`hasVibrator`, `hasAmplitudeControl`), automatic timing-only fallback when amplitude control is absent, overlap prevention, and AppState/navigation cancellation.
- **Pattern Library & Custom Pattern Creator:** 13 official Codebook v1.0 patterns across 5 categories (`Navigation`, `Alerts`, `Notifications`, `Actions`, `Safety`) plus a custom pulse/pause timeline builder with strict duration validation.
- **Interactive Learning Mode & Real Analytics:** Guided Beginner lessons, blind Intermediate single-choice quizzes, and multi-field Advanced semantic decoding quizzes backed by real recorded attempt metrics.
- **Local-First Architecture + Cloud Sync:** Full offline functionality via Expo SQLite + AsyncStorage, with optional Clerk authentication (`@clerk/expo`) and RLS-protected Supabase PostgreSQL synchronization.

---

## Documentation Index

- [DESIGN_AUDIT.md](DESIGN_AUDIT.md) — Google Stitch design audit and screen-to-route mapping
- [ARCHITECTURE.md](ARCHITECTURE.md) — Modular architecture, state management, and folder layout
- [HAPTIC_CODEBOOK.md](HAPTIC_CODEBOOK.md) — Deterministic Codebook v1.0 grammar and waveform specification
- [DATABASE.md](DATABASE.md) — Supabase PostgreSQL schema, RLS policies, and local SQLite schema
- [API.md](API.md) — Supabase Edge Function contracts and error envelopes
- [SETUP.md](SETUP.md) — Local environment, Supabase, Clerk, and Android APK build guide
- [TESTING.md](TESTING.md) — Automated unit/UI test suite and physical-device verification checklist
- [PROGRESS.md](PROGRESS.md) — Phased implementation tracking checklist
