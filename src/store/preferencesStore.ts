import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { LearningDifficulty } from '@/schemas/learning';

export interface UserPreferencesState {
  vibrationEnabled: boolean;
  vibrationStrength: number; // 0.4 to 1.0
  preferredDifficulty: LearningDifficulty;
  soundFeedbackEnabled: boolean;
  reducedMotion: boolean;
  hapticPreviewEnabled: boolean;
  onboardingCompleted: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  updatePreferences: (patch: Partial<Omit<UserPreferencesState, 'hydrated' | 'hydrate' | 'updatePreferences'>>) => Promise<void>;
}

const PREFS_STORAGE_KEY = 'hapticlang_user_preferences_v1';

const DEFAULT_PREFS = {
  vibrationEnabled: true,
  vibrationStrength: 1.0,
  preferredDifficulty: 'beginner' as LearningDifficulty,
  soundFeedbackEnabled: false,
  reducedMotion: false,
  hapticPreviewEnabled: true,
  onboardingCompleted: false,
};

export const usePreferencesStore = create<UserPreferencesState>((set, get) => ({
  ...DEFAULT_PREFS,
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    try {
      const raw = await AsyncStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<typeof DEFAULT_PREFS>;
        set({
          ...DEFAULT_PREFS,
          ...parsed,
          vibrationStrength:
            typeof parsed.vibrationStrength === 'number'
              ? Math.max(0.4, Math.min(1, parsed.vibrationStrength))
              : 1.0,
          hydrated: true,
        });
        return;
      }
    } catch {
      // Ignore corrupt cache and recover with defaults
    }
    set({ hydrated: true });
  },

  updatePreferences: async (patch) => {
    const current = get();
    const next = {
      vibrationEnabled: patch.vibrationEnabled ?? current.vibrationEnabled,
      vibrationStrength:
        patch.vibrationStrength !== undefined
          ? Math.max(0.4, Math.min(1, patch.vibrationStrength))
          : current.vibrationStrength,
      preferredDifficulty: patch.preferredDifficulty ?? current.preferredDifficulty,
      soundFeedbackEnabled: patch.soundFeedbackEnabled ?? current.soundFeedbackEnabled,
      reducedMotion: patch.reducedMotion ?? current.reducedMotion,
      hapticPreviewEnabled: patch.hapticPreviewEnabled ?? current.hapticPreviewEnabled,
      onboardingCompleted: patch.onboardingCompleted ?? current.onboardingCompleted,
    };
    set(next);
    try {
      await AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Non-fatal persistence warning
    }
  },
}));
