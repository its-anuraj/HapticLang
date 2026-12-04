import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { refreshHardwareCapabilities, stopPlayback } from '@/features/haptics/playback/coordinator';

/**
 * Ensures hardware vibration stops cleanly when app goes to background or screen loses focus.
 */
export function usePlaybackLifecycle(): void {
  useEffect(() => {
    refreshHardwareCapabilities();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        stopPlayback('stopped');
      }
    });
    return () => {
      sub.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopPlayback('idle');
      };
    }, [])
  );
}
