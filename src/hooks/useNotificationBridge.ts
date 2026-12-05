import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  drainAndImportPendingNotifications,
  startNotificationProcessor,
  syncPreferencesToNativeListener,
} from '@/features/notifications/processor';
import { QueryKeys } from '@/hooks/useDataQueries';
import { useNotificationStore } from '@/store/notificationStore';
import { usePreferencesStore } from '@/store/preferencesStore';

export function useNotificationBridge(): void {
  const queryClient = useQueryClient();

  const hydrated = usePreferencesStore((s) => s.hydrated);
  const vibrationEnabled = usePreferencesStore((s) => s.vibrationEnabled);
  const vibrationStrength = usePreferencesStore((s) => s.vibrationStrength);
  const patternSpeed = usePreferencesStore((s) => s.patternSpeed);
  const quietHoursEnabled = usePreferencesStore((s) => s.quietHoursEnabled);
  const quietHoursStartHour = usePreferencesStore((s) => s.quietHoursStartHour);
  const quietHoursEndHour = usePreferencesStore((s) => s.quietHoursEndHour);
  const emergencyOverrideQuietHours = usePreferencesStore((s) => s.emergencyOverrideQuietHours);

  const invalidateNotificationLog = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: QueryKeys.notifications });
  }, [queryClient]);

  useEffect(() => {
    const unsubscribe = startNotificationProcessor({
      onInvalidateLog: invalidateNotificationLog,
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void useNotificationStore.getState().refreshStatus();
        void drainAndImportPendingNotifications({
          onInvalidateLog: invalidateNotificationLog,
        });
        void syncPreferencesToNativeListener();
      }
    });

    return () => {
      unsubscribe();
      appStateSub.remove();
    };
  }, [invalidateNotificationLog]);

  useEffect(() => {
    if (!hydrated) return;
    void syncPreferencesToNativeListener();
  }, [
    hydrated,
    vibrationEnabled,
    vibrationStrength,
    patternSpeed,
    quietHoursEnabled,
    quietHoursStartHour,
    quietHoursEndHour,
    emergencyOverrideQuietHours,
  ]);
}
