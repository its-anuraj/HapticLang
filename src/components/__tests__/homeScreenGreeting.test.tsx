import React from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import HomeScreen from '@/app/(tabs)/index';

const mockPush = jest.fn();
let appStateListener: ((state: AppStateStatus) => void) | null = null;
let focusEffectCallback: (() => void) | null = null;

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
  useFocusEffect: (cb: () => void) => {
    focusEffectCallback = cb;
  },
}));

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('@/hooks/usePlaybackLifecycle', () => ({
  usePlaybackLifecycle: jest.fn(),
}));

jest.mock('@/hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isConnected: true, isOffline: false }),
}));

jest.mock('@/hooks/useDataQueries', () => ({
  useTranslationHistory: () => ({ data: [] }),
  useCustomPatterns: () => ({ data: [] }),
  useFavoritePatternIds: () => ({ data: [] }),
  useNotificationEvents: () => ({ data: [] }),
  useLearningStats: () => ({
    analytics: {
      totalSessions: 0,
      masteredPatternIds: [],
      overallAccuracy: 0,
      averageResponseTimeMs: 0,
      confusedPatterns: [],
    },
  }),
}));

describe('HomeScreen Header & Dynamic Local Greeting', () => {
  let addEventSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    appStateListener = null;
    focusEffectCallback = null;

    addEventSpy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_type, handler) => {
        appStateListener = handler as (state: AppStateStatus) => void;
        return { remove: jest.fn() };
      });
  });

  afterEach(() => {
    addEventSpy.mockRestore();
    jest.useRealTimers();
  });

  it('removes the Ready badge while keeping brand header and Profile button aligned', async () => {
    jest.setSystemTime(new Date(2026, 11, 5, 22, 15, 0));

    const { queryByText, getByText, getByLabelText } = await render(<HomeScreen />);

    expect(queryByText('Ready')).toBeNull();
    expect(queryByText('Offline')).toBeNull();
    expect(getByText('HapticLang')).toBeTruthy();
    expect(getByText('Good evening')).toBeTruthy();

    await fireEvent.press(getByLabelText('Profile and Settings'));
    expect(mockPush).toHaveBeenCalledWith('/profile');
  });

  it('refreshes greeting automatically at local time boundaries, date rollover, and AppState foreground', async () => {
    jest.setSystemTime(new Date(2026, 11, 5, 23, 59, 30));

    const { getByText, queryByText } = await render(<HomeScreen />);
    expect(getByText('Good evening')).toBeTruthy();

    // Cross midnight boundary automatically while open on Home -> Welcome back
    await act(async () => {
      jest.advanceTimersByTime(35_000);
    });
    expect(getByText('Welcome back')).toBeTruthy();
    expect(queryByText('Good night')).toBeNull();

    // Background overnight, return to foreground next morning at 7:00 AM -> Good morning
    await act(async () => {
      jest.setSystemTime(new Date(2026, 11, 6, 7, 0, 0));
      appStateListener?.('active');
    });
    expect(getByText('Good morning')).toBeTruthy();

    // Refocus later at 1:00 PM -> Good afternoon
    await act(async () => {
      jest.setSystemTime(new Date(2026, 11, 6, 13, 0, 0));
      focusEffectCallback?.();
    });
    expect(getByText('Good afternoon')).toBeTruthy();

    // Advance to 6:00 PM on same day -> Good evening
    await act(async () => {
      jest.setSystemTime(new Date(2026, 11, 6, 18, 0, 0));
      appStateListener?.('active');
    });
    expect(getByText('Good evening')).toBeTruthy();
  });
});
