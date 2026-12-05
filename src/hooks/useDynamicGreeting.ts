import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  getGreetingByTime,
  getMsUntilNextGreetingBoundary,
  GreetingText,
} from '@/utils/date';

const MAX_CHECK_INTERVAL_MS = 60_000;

/**
 * Returns the current local-time greeting and keeps it synchronized automatically:
 * - Immediately when returning to foreground (AppState === 'active')
 * - Whenever the screen regains navigation focus
 * - At each local time boundary (00:00, 05:00, 12:00, 17:00) and periodic minute safety checks
 */
export function useDynamicGreeting(): GreetingText {
  const [greeting, setGreeting] = useState<GreetingText>(() => getGreetingByTime());

  const refreshGreeting = useCallback(() => {
    const next = getGreetingByTime();
    setGreeting((prev) => (prev === next ? prev : next));
  }, []);

  useEffect(() => {
    let active = true;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNextCheck = () => {
      if (!active) return;
      const msToBoundary = getMsUntilNextGreetingBoundary(new Date());
      const delay = Math.min(Math.max(500, msToBoundary), MAX_CHECK_INTERVAL_MS);
      timerId = setTimeout(() => {
        if (!active) return;
        refreshGreeting();
        scheduleNextCheck();
      }, delay);
    };

    scheduleNextCheck();

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshGreeting();
        if (timerId !== null) clearTimeout(timerId);
        scheduleNextCheck();
      }
    });

    return () => {
      active = false;
      if (timerId !== null) clearTimeout(timerId);
      appStateSub.remove();
    };
  }, [refreshGreeting]);

  useFocusEffect(
    useCallback(() => {
      refreshGreeting();
    }, [refreshGreeting])
  );

  return greeting;
}
