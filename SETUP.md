# HapticLang Setup & Deployment Guide

## 1. Prerequisites

- Node.js 20+ (tested on v24.16.0) & npm 10+
- Java 17 (OpenJDK 17)
- Android Studio / Android SDK (Compile/Target SDK 36, Build Tools 36.0+, NDK 27+)
- Physical Android device (recommended for verifying real vibration motors) or Android Emulator
- Optional for Cloud Features: Supabase project + Clerk application + Gemini API key

## 2. Install Dependencies

```bash
npm install
npx expo install --check
```

## 3. Environment Configuration

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in public client variables (safe to bundle in Expo):

- `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

> **Security Rule:** Never place `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in `.env` with an `EXPO_PUBLIC_` prefix. Keep all privileged secrets in Supabase Edge Function secrets.

## 4. Database & Edge Functions (Supabase + Clerk)

1. Apply database migrations:
   ```bash
   npx supabase db push
   ```
   Migration file: `supabase/migrations/001_initial_schema.sql` (includes tables, triggers, indexes, and strict `auth.jwt() ->> 'sub'` Row Level Security policies).

2. Configure Clerk Third-Party Auth in Supabase:
   - In Clerk Dashboard, enable the Supabase integration / retrieve your JWKS endpoint URL (`https://<your-clerk-domain>/.well-known/jwks.json`).
   - In Supabase Dashboard -> Authentication -> Sign In / Providers -> Add Third-Party Auth -> Clerk.

3. Set Edge Function secrets and deploy:
   ```bash
   npx supabase secrets set GEMINI_API_KEY=your_key AI_MODEL=gemini-3.5-flash-lite CLERK_JWKS_URL=https://your-clerk-domain/.well-known/jwks.json
   npx supabase functions deploy translate-message
   npx supabase functions deploy sync-user-data
   npx supabase functions deploy save-learning-session
   ```

## 5. Build & Run on Android (Development Build / APK)

Because HapticLang includes a custom Kotlin native module (`modules/haptic-waveform`) and `@clerk/expo` native integrations, use an Expo development build or standalone APK (not Expo Go):

```bash
# Local native Android build & install to connected device/emulator
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# Output APK: android/app/build/outputs/apk/release/app-release.apk
```

Or via EAS Build:
```bash
eas build -p android --profile preview
```
