import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import LearnScreen from '@/app/(tabs)/learn';
import { usePreferencesStore } from '@/store/preferencesStore';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('@/hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isConnected: true, isOffline: false }),
}));

jest.mock('@/hooks/useDataQueries', () => ({
  useLearningStats: () => ({
    sessions: [],
    answers: [],
    analytics: {
      totalSessions: 0,
      masteredPatternIds: [],
      overallAccuracy: 0,
      averageResponseTimeMs: 0,
      confusedPatterns: [],
    },
  }),
  useLessonProgress: () => ({ data: [] }),
}));

describe('LearnScreen Difficulty Selector Layout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePreferencesStore.setState({ preferredDifficulty: 'beginner' });
  });

  it('renders Beginner, Intermediate, and Advanced in one equal-width row with single-line text config', async () => {
    const { getAllByRole } = await render(<LearnScreen />);

    const radios = getAllByRole('radio');
    expect(radios).toHaveLength(3);

    for (const radio of radios) {
      expect(String(radio.props.className)).toContain('flex-1');
      expect(String(radio.props.className)).toContain('items-center');
      expect(String(radio.props.className)).toContain('justify-center');
    }

    const expectedLabels = ['Beginner', 'Intermediate', 'Advanced'];
    radios.forEach((radio, idx) => {
      const textNode = within(radio).getByText(expectedLabels[idx]);
      expect(textNode.props.numberOfLines).toBe(1);
      expect(textNode.props.adjustsFontSizeToFit).toBe(true);
      expect(textNode.props.minimumFontScale).toBeLessThanOrEqual(0.8);
      expect(textNode.props.style).toMatchObject({ flexShrink: 0, maxWidth: '100%' });
    });
  });

  it('preserves selection state switching between Beginner, Intermediate, and Advanced', async () => {
    const { getByText, getAllByRole } = await render(<LearnScreen />);

    await fireEvent.press(getByText('Intermediate'));
    expect(usePreferencesStore.getState().preferredDifficulty).toBe('intermediate');
    let radios = getAllByRole('radio');
    expect(radios[1].props.accessibilityState).toEqual({ checked: true });
    expect(getByText('Blind Single-Choice Quiz')).toBeTruthy();

    await fireEvent.press(getByText('Advanced'));
    expect(usePreferencesStore.getState().preferredDifficulty).toBe('advanced');
    radios = getAllByRole('radio');
    expect(radios[2].props.accessibilityState).toEqual({ checked: true });
    expect(getByText('Full Pattern Decoding')).toBeTruthy();
  });
});
