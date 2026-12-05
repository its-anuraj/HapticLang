import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import CreateTabScreen from '@/app/(tabs)/create';
import TranslatorDeepScreen from '@/app/translator/index';
import { EXAMPLE_MESSAGES } from '@/constants/patterns';
import { useTranslatorStore } from '@/store/translatorStore';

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

jest.mock('@/features/auth/AuthContext', () => ({
  useAppAuth: () => ({ isSignedIn: false, getToken: jest.fn(async () => null) }),
}));

describe('Create Haptic Message Screen Header Refinement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useTranslatorStore.getState().resetTranslator();
  });

  it('removes Step 1/2 indicator, renders single-line heading, and uses improved subtitle', async () => {
    const { getByText, queryByText } = await render(<CreateTabScreen />);

    const heading = getByText('Create Haptic Message');
    expect(heading).toBeTruthy();
    expect(heading.props.numberOfLines).toBe(1);
    expect(heading.props.adjustsFontSizeToFit).toBe(true);
    expect(heading.props.accessibilityRole).toBe('header');

    expect(getByText('Turn your words into a feeling someone can experience.')).toBeTruthy();
    expect(queryByText('Describe what you want someone to feel.')).toBeNull();
    expect(queryByText('Step 1 of 2')).toBeNull();
    expect(queryByText('Step 2 of 2')).toBeNull();
  });

  it('never displays Step 2 of 2 even after AI interpretation succeeds, while preserving input and examples', async () => {
    useTranslatorStore.getState().setTranslationSuccess('The task has been completed.', {
      eventType: 'task_complete',
      direction: 'none',
      urgency: 'normal',
      distance: 'unknown',
      confidence: 0.96,
      requiresConfirmation: false,
    });

    const { getByText, getByDisplayValue, queryByText } = await render(<CreateTabScreen />);

    expect(queryByText('Step 1 of 2')).toBeNull();
    expect(queryByText('Step 2 of 2')).toBeNull();

    // Preserves input card, examples, Clear action, and conversion controls
    expect(getByDisplayValue('The task has been completed.')).toBeTruthy();
    expect(getByText('Your Message')).toBeTruthy();
    expect(getByText('Clear')).toBeTruthy();
    expect(getByText(EXAMPLE_MESSAGES[0])).toBeTruthy();
    expect(getByText('Generate Pattern')).toBeTruthy();

    await fireEvent.press(getByText('Clear'));
    expect(useTranslatorStore.getState().messageInput).toBe('');
  });

  it('renders single-line heading and untruncated subtitle on /translator back-header route', async () => {
    const { getByText, queryByText } = await render(<TranslatorDeepScreen />);

    const heading = getByText('Create Haptic Message');
    expect(heading.props.numberOfLines).toBe(1);
    expect(heading.props.adjustsFontSizeToFit).toBe(true);
    expect(getByText('Turn your words into a feeling someone can experience.')).toBeTruthy();
    expect(queryByText('Step 1 of 2')).toBeNull();
    expect(queryByText('Step 2 of 2')).toBeNull();
  });
});
