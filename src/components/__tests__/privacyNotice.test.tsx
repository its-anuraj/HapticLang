import React from 'react';
import { render } from '@testing-library/react-native';
import ProfileScreen from '@/app/profile/index';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    invalidateQueries: jest.fn(async () => undefined),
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
  useAppAuth: () => ({
    isSignedIn: false,
    displayName: null,
    email: null,
    getToken: jest.fn(async () => null),
    signOut: jest.fn(async () => undefined),
  }),
}));

jest.mock('@/hooks/useDataQueries', () => ({
  useTranslationHistory: () => ({ data: [] }),
  useCustomPatterns: () => ({ data: [] }),
  useFavoritePatternIds: () => ({ data: [] }),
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
}));

describe('Profile & Settings Privacy Notice', () => {
  it('renders Your Privacy Matters with reassuring, accurate storage and AI wording', async () => {
    const { getByText, queryByText } = await render(<ProfileScreen />);

    expect(getByText('Your Privacy Matters')).toBeTruthy();
    expect(getByText(/Your privacy is important to us\./)).toBeTruthy();
    expect(getByText(/stored on your device, and can also sync to your account/)).toBeTruthy();
    expect(getByText(/When AI assistance is used online, your message text is processed/)).toBeTruthy();
    expect(
      getByText(
        /HapticLang is designed to support accessible everyday communication, with your privacy and control in mind\./
      )
    ).toBeTruthy();

    expect(queryByText('Privacy & Safety Notice')).toBeNull();
    expect(queryByText(/does not guarantee safety/i)).toBeNull();
    expect(queryByText(/replace critical emergency alerts/i)).toBeNull();
    expect(queryByText(/encrypted/i)).toBeNull();
  });
});
