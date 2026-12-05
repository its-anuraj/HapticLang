import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PrimaryButton } from '@/components/ui/Buttons';
import { AppHeader } from '@/components/ui/AppHeader';
import {
  ACCESSIBILITY_PROFILES,
  ACCESSIBILITY_PROFILE_DEFS,
  getAccessibleTheme,
} from '@/features/accessibility/profiles';
import { usePreferencesStore } from '@/store/preferencesStore';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    canGoBack: () => false,
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
  }),
}));

describe('Phase 6 Accessibility Profiles, High Contrast & Text Scaling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePreferencesStore.setState({
      accessibilityProfile: 'standard',
      textScale: 1.0,
      highContrastMode: false,
      speechFeedbackEnabled: false,
      patternSpeed: 'normal',
      defaultRepetition: 1,
      reducedMotion: false,
    });
  });

  it('defines distinct accessible presets for blind, deaf_hoh, touch_first, and standard modes', () => {
    expect(ACCESSIBILITY_PROFILES).toEqual(['standard', 'blind', 'deaf_hoh', 'touch_first']);

    expect(ACCESSIBILITY_PROFILE_DEFS.blind.preset.speechFeedbackEnabled).toBe(true);
    expect(ACCESSIBILITY_PROFILE_DEFS.blind.preset.highContrastMode).toBe(true);
    expect(ACCESSIBILITY_PROFILE_DEFS.blind.preset.textScale).toBe(1.15);

    expect(ACCESSIBILITY_PROFILE_DEFS.deaf_hoh.preset.speechFeedbackEnabled).toBe(false);
    expect(ACCESSIBILITY_PROFILE_DEFS.deaf_hoh.preset.defaultRepetition).toBe(2);

    expect(ACCESSIBILITY_PROFILE_DEFS.touch_first.preset.patternSpeed).toBe('slow');
    expect(ACCESSIBILITY_PROFILE_DEFS.touch_first.preset.textScale).toBe(1.3);
    expect(ACCESSIBILITY_PROFILE_DEFS.touch_first.preset.highContrastMode).toBe(true);
    expect(ACCESSIBILITY_PROFILE_DEFS.touch_first.preset.reducedMotion).toBe(true);
  });

  it('computes scaled fonts and high-contrast borders accurately', () => {
    const standard = getAccessibleTheme(false, 1.0);
    expect(standard.borderWidth).toBe(1);
    expect(standard.scaleFont(20)).toBe(20);

    const highContrastLarge = getAccessibleTheme(true, 1.3);
    expect(highContrastLarge.highContrast).toBe(true);
    expect(highContrastLarge.borderWidth).toBe(2);
    expect(highContrastLarge.borderColor).toBe('#0F241A');
    expect(highContrastLarge.primaryBg).toBe('#0B4F30');
    expect(highContrastLarge.scaleFont(20)).toBe(26);
  });

  it('applies and persists accessibility profile presets into AsyncStorage', async () => {
    await usePreferencesStore.getState().applyAccessibilityProfile('touch_first');

    const state = usePreferencesStore.getState();
    expect(state.accessibilityProfile).toBe('touch_first');
    expect(state.patternSpeed).toBe('slow');
    expect(state.defaultRepetition).toBe(2);
    expect(state.highContrastMode).toBe(true);
    expect(state.textScale).toBe(1.3);
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  });

  it('renders PrimaryButton and AppHeader cleanly under high contrast and 1.3x scale', async () => {
    await usePreferencesStore.getState().applyAccessibilityProfile('touch_first');
    const onPress = jest.fn();

    const { getByText } = await render(
      <>
        <AppHeader title="Accessibility Hub" subtitle="Touch-First Active" />
        <PrimaryButton label="Start Lesson" onPress={onPress} />
      </>
    );

    const headerTitle = getByText('Accessibility Hub');
    expect(headerTitle.props.style).toMatchObject({
      fontSize: 34, // Math.round(26 * 1.3)
      color: '#0A1A12',
    });

    await fireEvent.press(getByText('Start Lesson'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
