import {
  classifyIncomingNotification,
  normalizeNotificationText,
} from '@/features/notifications/classifier';
import {
  drainAndImportPendingNotifications,
  handleNotificationRemoved,
  processIncomingNotification,
  resetNotificationProcessorState,
} from '@/features/notifications/processor';
import { NotificationEventRecord, RawNotificationPayloadSchema } from '@/schemas/notification';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';
import { PLAYBACK_PRIORITY } from '@/types/haptics';
import * as nativeBridge from '../../../../modules/haptic-notifications/src';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

jest.mock('../../../../modules/haptic-notifications/src', () => {
  const actual = jest.requireActual('../../../../modules/haptic-notifications/src');
  return {
    ...actual,
    drainPendingNativeNotifications: jest.fn(async () => []),
    setNativeNotificationConfig: jest.fn(async (cfg) => ({
      supported: false,
      permissionGranted: false,
      serviceConnected: false,
      batteryOptimizationIgnored: false,
      monitoringEnabled: cfg.monitoringEnabled ?? true,
      backgroundHapticsEnabled: cfg.backgroundHapticsEnabled ?? true,
      emergencyPassThrough: cfg.emergencyPassThrough ?? true,
      monitoredPackages: cfg.monitoredPackages ?? [],
    })),
  };
});

function buildRaw(overrides: Partial<Record<string, unknown>> = {}) {
  return RawNotificationPayloadSchema.parse({
    notificationKey: '0|com.example|1|null|1000',
    packageName: 'com.example.app',
    appName: 'Example App',
    title: 'Sample',
    text: 'Hello',
    postTime: 1_700_000_000_000,
    receivedAtMs: 1_700_000_000_500,
    ...overrides,
  });
}

describe('Phase 2 Notification Classifier', () => {
  it('normalizes extra whitespace and newlines safely', () => {
    expect(normalizeNotificationText('  Turn   left\n  in 200 m  ')).toBe('Turn left in 200 m');
  });

  it('classifies emergency broadcasts with highest priority and emergency flag', () => {
    const res = classifyIncomingNotification(
      buildRaw({
        packageName: 'com.android.cellbroadcastreceiver',
        appName: 'Wireless Emergency Alerts',
        title: 'Severe Weather Warning',
        text: 'Shelter in place immediately.',
      })
    );
    expect(res.category).toBe('emergency');
    expect(res.signalId).toBe('EMERGENCY');
    expect(res.priority).toBe(PLAYBACK_PRIORITY.EMERGENCY);
    expect(res.isEmergency).toBe(true);
    expect(res.requiresFallback).toBe(false);
  });

  it('distinguishes active incoming calls from missed calls', () => {
    const incoming = classifyIncomingNotification(
      buildRaw({
        packageName: 'com.google.android.dialer',
        appName: 'Phone',
        category: 'call',
        title: 'Mom',
        text: 'Incoming call',
      })
    );
    expect(incoming.category).toBe('incoming_call');
    expect(incoming.signalId).toBe('CALL');
    expect(incoming.priority).toBe(PLAYBACK_PRIORITY.NAVIGATION_CALL);

    const missed = classifyIncomingNotification(
      buildRaw({
        packageName: 'com.google.android.dialer',
        appName: 'Phone',
        category: 'call',
        title: 'Mom',
        text: 'Missed call',
      })
    );
    expect(missed.category).toBe('important_message');
    expect(missed.signalId).toBe('IMPORTANT_MESSAGE');
    expect(missed.signalId).not.toBe('CALL');
  });

  it('routes navigation cues through the strict deterministic Phase 3 direction, distance, and negation parser', () => {
    const turnHint = classifyIncomingNotification(
      buildRaw({
        packageName: 'com.google.android.apps.maps',
        appName: 'Maps',
        category: 'navigation',
        title: 'Turn left on Market St',
        text: 'In 200 m',
      })
    );
    expect(turnHint.category).toBe('navigation');
    expect(turnHint.signalId).toBe('LEFT');
    expect(turnHint.navigation?.timingBand).toBe('upcoming');
    expect(turnHint.navigation?.distanceMeters).toBe(200);
    expect(turnHint.requiresFallback).toBe(false);

    const negated = classifyIncomingNotification(
      buildRaw({
        packageName: 'com.google.android.apps.maps',
        appName: 'Maps',
        category: 'navigation',
        title: 'Do not turn right',
        text: 'Continue ahead',
      })
    );
    expect(negated.category).toBe('navigation');
    expect(negated.signalId).toBeNull();
    expect(negated.requiresFallback).toBe(true);

    const arrived = classifyIncomingNotification(
      buildRaw({
        packageName: 'com.google.android.apps.maps',
        appName: 'Maps',
        category: 'navigation',
        title: 'You have arrived',
        text: 'Central Station',
      })
    );
    expect(arrived.signalId).toBe('ARRIVAL');

    const rerouting = classifyIncomingNotification(
      buildRaw({
        packageName: 'com.waze',
        appName: 'Waze',
        title: 'Rerouting...',
        text: 'Finding faster route',
      })
    );
    expect(rerouting.signalId).toBe('REROUTING');
  });

  it('classifies calendar reminders, urgent messages, chats, app alerts, and general notifications', () => {
    expect(
      classifyIncomingNotification(
        buildRaw({
          packageName: 'com.google.android.calendar',
          appName: 'Calendar',
          category: 'event',
          title: 'Doctor Appointment',
          text: 'Starts in 15 min',
        })
      ).signalId
    ).toBe('REMINDER');

    expect(
      classifyIncomingNotification(
        buildRaw({
          packageName: 'com.google.android.apps.messaging',
          appName: 'Messages',
          title: 'Bank OTP',
          text: 'Your verification code is 491202',
        })
      ).signalId
    ).toBe('IMPORTANT_MESSAGE');

    expect(
      classifyIncomingNotification(
        buildRaw({
          packageName: 'com.whatsapp',
          appName: 'WhatsApp',
          category: 'msg',
          title: 'Sam',
          text: 'Running five minutes late',
        })
      ).signalId
    ).toBe('MESSAGE');

    expect(
      classifyIncomingNotification(
        buildRaw({
          packageName: 'com.android.systemui',
          appName: 'System',
          category: 'err',
          title: 'Low battery',
          text: '10% remaining',
        })
      ).signalId
    ).toBe('DANGER');

    expect(
      classifyIncomingNotification(
        buildRaw({
          packageName: 'com.spotify.music',
          appName: 'Spotify',
          title: 'New Release',
          text: 'Weekly mix ready',
        })
      ).signalId
    ).toBe('GENERAL_NOTIFICATION');
  });
});

describe('Phase 2 Notification Processor & Safety Workflow', () => {
  let savedRecords: NotificationEventRecord[] = [];
  let dismissedKeys: string[] = [];

  beforeEach(() => {
    resetNotificationProcessorState();
    savedRecords = [];
    dismissedKeys = [];
    usePlaybackStore.getState().resetPlayback();
    usePreferencesStore.setState({
      vibrationEnabled: true,
      quietHoursEnabled: false,
    });
    jest.clearAllMocks();
  });

  const makeDeps = (
    overrides: Partial<Parameters<typeof processIncomingNotification>[1]> = {}
  ) => ({
    saveEvent: async (
      entry: Omit<NotificationEventRecord, 'id' | 'receivedAt'> & { receivedAt?: string }
    ): Promise<NotificationEventRecord> => {
      const rec: NotificationEventRecord = {
        ...entry,
        id: `rec-${savedRecords.length + 1}`,
        receivedAt: entry.receivedAt ?? new Date().toISOString(),
      };
      savedRecords.push(rec);
      return rec;
    },
    markDismissed: async (key: string) => {
      dismissedKeys.push(key);
    },
    ...overrides,
  });

  it('rejects invalid payloads and empty group summaries safely', async () => {
    const playSpy = jest.fn(async () => true);
    const invalid = await processIncomingNotification({ title: 'Missing key' }, makeDeps({ playSignal: playSpy }));
    expect(invalid.outcome).toBe('invalid_payload');
    expect(playSpy).not.toHaveBeenCalled();

    const emptySummary = await processIncomingNotification(
      {
        notificationKey: '0|com.whatsapp|0|summary|1000',
        packageName: 'com.whatsapp',
        appName: 'WhatsApp',
        title: '',
        text: '',
        isGroupSummary: true,
      },
      makeDeps({ playSignal: playSpy })
    );
    expect(emptySummary.outcome).toBe('ignored_summary');
    expect(playSpy).not.toHaveBeenCalled();
  });

  it('deduplicates repeated notifications within the 15s cooldown window', async () => {
    let clock = 100_000;
    const playSpy = jest.fn(async () => true);
    const announceSpy = jest.fn();

    const payload = {
      notificationKey: '0|com.whatsapp|10|null|1000',
      packageName: 'com.whatsapp',
      appName: 'WhatsApp',
      title: 'Alex',
      text: 'Meet outside',
      postTime: clock,
      receivedAtMs: clock,
    };

    const first = await processIncomingNotification(
      payload,
      makeDeps({ nowMs: () => clock, playSignal: playSpy, announce: announceSpy })
    );
    expect(first.outcome).toBe('processed');
    expect(first.deliveryStatus).toBe('played');
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(savedRecords).toHaveLength(1);

    // 4 seconds later -> identical notification should be deduplicated
    clock += 4_000;
    const dup = await processIncomingNotification(
      payload,
      makeDeps({ nowMs: () => clock, playSignal: playSpy, announce: announceSpy })
    );
    expect(dup.outcome).toBe('deduplicated');
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(savedRecords).toHaveLength(1);

    // 16 seconds after first -> cooldown expired, processed again
    clock += 12_500;
    const afterCooldown = await processIncomingNotification(
      payload,
      makeDeps({ nowMs: () => clock, playSignal: playSpy, announce: announceSpy })
    );
    expect(afterCooldown.outcome).toBe('processed');
    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(savedRecords).toHaveLength(2);
  });

  it('withholds vibration and announces safely when requiresFallback is true', async () => {
    const playSpy = jest.fn(async () => true);
    const announceSpy = jest.fn();

    const res = await processIncomingNotification(
      {
        notificationKey: '0|com.google.android.apps.maps|22|null|1000',
        packageName: 'com.google.android.apps.maps',
        appName: 'Maps',
        category: 'navigation',
        title: 'Do not take exit 4',
        text: 'Stay on current highway',
        postTime: 10_000,
        receivedAtMs: 10_000,
      },
      makeDeps({ nowMs: () => 10_500, playSignal: playSpy, announce: announceSpy })
    );

    expect(res.outcome).toBe('processed');
    expect(res.deliveryStatus).toBe('fallback_uncertain');
    expect(playSpy).not.toHaveBeenCalled();
    expect(announceSpy).toHaveBeenCalledTimes(1);
    expect(savedRecords[0].signalId).toBeNull();
  });

  it('accurately records muted_settings and muted_quiet_hours outcomes', async () => {
    usePreferencesStore.setState({ vibrationEnabled: false });
    const resMuted = await processIncomingNotification(
      {
        notificationKey: '0|com.whatsapp|30|null|1000',
        packageName: 'com.whatsapp',
        appName: 'WhatsApp',
        title: 'Alex',
        text: 'Hello',
        postTime: 10_000,
        receivedAtMs: 10_000,
      },
      makeDeps({
        playSignal: async () => false,
        announce: () => undefined,
      })
    );
    expect(resMuted.deliveryStatus).toBe('muted_settings');

    usePreferencesStore.setState({ vibrationEnabled: true, quietHoursEnabled: true });
    usePlaybackStore.getState().setPlaybackState({
      statusMessage: 'Quiet Hours active — non-emergency haptic muted.',
    });
    const resQuiet = await processIncomingNotification(
      {
        notificationKey: '0|com.whatsapp|31|null|1000',
        packageName: 'com.whatsapp',
        appName: 'WhatsApp',
        title: 'Sam',
        text: 'Evening update',
        postTime: 20_000,
        receivedAtMs: 20_000,
      },
      makeDeps({
        playSignal: async () => false,
        announce: () => undefined,
      })
    );
    expect(resQuiet.deliveryStatus).toBe('muted_quiet_hours');
  });

  it('stops playback on active incoming call removal and ignores non-call stops', async () => {
    const playSpy = jest.fn(async () => true);
    const stopSpy = jest.fn();

    await processIncomingNotification(
      {
        notificationKey: '0|com.google.android.dialer|99|null|1000',
        packageName: 'com.google.android.dialer',
        appName: 'Phone',
        category: 'call',
        title: 'Emergency Contact',
        text: 'Incoming call',
        postTime: 50_000,
        receivedAtMs: 50_000,
      },
      makeDeps({ playSignal: playSpy, announce: () => undefined })
    );

    await handleNotificationRemoved(
      {
        notificationKey: '0|com.google.android.dialer|99|null|1000',
        packageName: 'com.google.android.dialer',
        category: 'call',
        reason: 1,
        removedAtMs: 52_000,
      },
      makeDeps({ stopHaptics: stopSpy })
    );

    expect(stopSpy).toHaveBeenCalledWith('stopped');
    expect(dismissedKeys).toEqual(['0|com.google.android.dialer|99|null|1000']);

    stopSpy.mockClear();
    await handleNotificationRemoved(
      {
        notificationKey: '0|com.spotify.music|50|null|1000',
        packageName: 'com.spotify.music',
        category: 'recommendation',
        reason: 1,
        removedAtMs: 53_000,
      },
      makeDeps({ stopHaptics: stopSpy })
    );
    expect(stopSpy).not.toHaveBeenCalled();
  });

  it('imports drained background notifications into SQLite without re-vibrating', async () => {
    const playSpy = jest.fn(async () => true);
    (nativeBridge.drainPendingNativeNotifications as jest.Mock).mockResolvedValueOnce([
      {
        notificationKey: '0|com.whatsapp|400|null|1000',
        packageName: 'com.whatsapp',
        appName: 'WhatsApp',
        category: 'msg',
        title: 'Mom',
        text: 'Arrived safely',
        postTime: 70_000,
        receivedAtMs: 70_100,
        handledInBackground: true,
        backgroundDeliveryStatus: 'handled_in_background',
      },
    ]);

    const imported = await drainAndImportPendingNotifications(
      makeDeps({ playSignal: playSpy, announce: () => undefined })
    );
    expect(imported).toBe(1);
    expect(playSpy).not.toHaveBeenCalled();
    expect(savedRecords).toHaveLength(1);
    expect(savedRecords[0].deliveryStatus).toBe('handled_in_background');
    expect(savedRecords[0].category).toBe('message');
  });
});
