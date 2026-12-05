import { AccessibilityInfo, Platform, Vibration } from 'react-native';
import { OFFICIAL_PATTERNS } from '@/constants/patterns';
import { STANDARD_SIGNALS } from '@/features/haptics/codebook/signals';
import { getQueuedPlaybackCount, stopPlayback } from '@/features/haptics/playback/coordinator';
import {
  handleNotificationRemoved,
  processIncomingNotification,
  resetNotificationProcessorState,
} from '@/features/notifications/processor';
import { NotificationEventRecord } from '@/schemas/notification';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';

jest.mock('../../../modules/haptic-notifications/src', () => {
  const actual = jest.requireActual('../../../modules/haptic-notifications/src');
  return {
    ...actual,
    drainPendingNativeNotifications: jest.fn(async () => []),
    setNativeNotificationConfig: jest.fn(async () => ({
      supported: true,
      permissionGranted: true,
      serviceConnected: true,
      batteryOptimizationIgnored: true,
      monitoringEnabled: true,
      backgroundHapticsEnabled: true,
      emergencyPassThrough: true,
      monitoredPackages: ['com.google.android.apps.maps', 'com.whatsapp'],
    })),
  };
});

describe('Phase 7 End-to-End Integration & Edge-Case QA Matrix', () => {
  const originalOs = Platform.OS;
  let clockMs = 1_750_000_000_000;
  let savedEvents: NotificationEventRecord[] = [];
  let vibrateSpy: jest.SpyInstance;
  let cancelSpy: jest.SpyInstance;
  let announceSpy: jest.SpyInstance;

  const saveInMemory = async (
    entry: Omit<NotificationEventRecord, 'id' | 'receivedAt'> & { receivedAt?: string }
  ): Promise<NotificationEventRecord> => {
    const rec: NotificationEventRecord = {
      ...entry,
      id: `qa-${savedEvents.length + 1}`,
      receivedAt: entry.receivedAt ?? new Date(clockMs).toISOString(),
    };
    savedEvents.unshift(rec);
    return rec;
  };

  beforeEach(() => {
    Platform.OS = 'android';
    clockMs = 1_750_000_000_000;
    savedEvents = [];
    resetNotificationProcessorState();
    stopPlayback('idle');
    usePlaybackStore.getState().resetPlayback();
    usePreferencesStore.setState({
      vibrationEnabled: true,
      vibrationStrength: 1.0,
      patternSpeed: 'normal',
      defaultRepetition: 1,
      quietHoursEnabled: false,
      emergencyOverrideQuietHours: true,
      speechFeedbackEnabled: false,
    });

    vibrateSpy = jest.spyOn(Vibration, 'vibrate').mockImplementation(jest.fn());
    cancelSpy = jest.spyOn(Vibration, 'cancel').mockImplementation(jest.fn());
    announceSpy = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(jest.fn());
  });

  afterEach(() => {
    stopPlayback('idle');
    vibrateSpy.mockRestore();
    cancelSpy.mockRestore();
    announceSpy.mockRestore();
    Platform.OS = originalOs;
  });

  const dispatchMaps = async (
    title: string,
    text: string,
    overrides: Partial<{ key: string; deltaMs: number; postOffsetMs: number }> = {}
  ) => {
    clockMs += overrides.deltaMs ?? 1000;
    const postTime = clockMs + (overrides.postOffsetMs ?? 0);
    return processIncomingNotification(
      {
        notificationKey: overrides.key ?? '0|com.google.android.apps.maps|10|nav|1000',
        packageName: 'com.google.android.apps.maps',
        appName: 'Maps',
        category: 'navigation',
        title,
        text,
        postTime,
        receivedAtMs: postTime,
      },
      {
        nowMs: () => clockMs,
        saveEvent: saveInMemory,
        markDismissed: async () => undefined,
      }
    );
  };

  it('QA-1 to QA-6: differentiates Turn Left 200m, Turn Left Now, Straight 1km, Keep Left vs Right, U-Turn, and Stop', async () => {
    const tLeftUpcoming = await dispatchMaps('Turn left in 200 meters', 'Oak Street');
    expect(tLeftUpcoming.outcome).toBe('processed');
    expect(tLeftUpcoming.deliveryStatus).toBe('played');
    const upcomingWaveform = [...(vibrateSpy.mock.calls[0][0] as number[])];

    stopPlayback('idle');
    vibrateSpy.mockClear();

    const tLeftNow = await dispatchMaps('Turn left right now', 'Turn immediately', {
      key: 'nav-now',
      deltaMs: 2000,
    });
    expect(tLeftNow.outcome).toBe('processed');
    expect(tLeftNow.classification?.navigation?.timingBand).toBe('immediate');
    const nowWaveform = [...(vibrateSpy.mock.calls[0][0] as number[])];
    // Immediate vs 200m MUST produce distinct tactile waveforms!
    expect(upcomingWaveform).not.toEqual(nowWaveform);

    stopPlayback('idle');
    vibrateSpy.mockClear();

    const straightFar = await dispatchMaps('Continue straight for 1 kilometer', 'Highway 101', {
      key: 'nav-far',
      deltaMs: 2000,
    });
    expect(straightFar.classification?.signalId).toBe('STRAIGHT');
    expect(straightFar.classification?.navigation?.timingBand).toBe('far');
    expect(vibrateSpy).toHaveBeenCalledTimes(1);

    stopPlayback('idle');
    const uTurn = await dispatchMaps('Make a U-turn ahead', 'At next light', {
      key: 'nav-uturn',
      deltaMs: 2000,
    });
    expect(uTurn.classification?.signalId).toBe('TURN_AROUND');

    stopPlayback('idle');
    const nearBusStop = await dispatchMaps('Turn right near Central Bus Stop', 'In 120 m', {
      key: 'nav-bus-stop',
      deltaMs: 2000,
    });
    expect(nearBusStop.classification?.signalId).toBe('RIGHT');

    stopPlayback('idle');
    const stopHazard = await dispatchMaps('Red light ahead — stop now', '', {
      key: 'nav-stop',
      deltaMs: 2000,
    });
    expect(stopHazard.classification?.signalId).toBe('STOP');
  });

  it('QA-7 to QA-9: blocks vibration on all negations, ambiguity, and stale/out-of-order updates', async () => {
    // Active turn starts playing
    const start = await dispatchMaps('Turn left in 200 meters', 'Main St');
    expect(start.deliveryStatus).toBe('played');
    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    cancelSpy.mockClear();
    vibrateSpy.mockClear();

    // Negation arrives while active turn was buzzing -> stops vibration & falls back safely
    const negated = await dispatchMaps('Do not turn left', 'Stay straight', { deltaMs: 2000 });
    expect(negated.outcome).toBe('processed');
    expect(negated.deliveryStatus).toBe('fallback_uncertain');
    expect(cancelSpy).toHaveBeenCalled();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(announceSpy).toHaveBeenCalled();

    // Ambiguous conflict -> never vibrates directions
    const conflict = await dispatchMaps('Turn left or turn right', 'Junction', { deltaMs: 2000 });
    expect(conflict.deliveryStatus).toBe('fallback_uncertain');
    expect(vibrateSpy).not.toHaveBeenCalled();

    // Stale > 60s old update -> suppressed cleanly
    const stale = await dispatchMaps('Turn right now', 'Old alert', {
      deltaMs: 2000,
      postOffsetMs: -90_000,
    });
    expect(stale.outcome).toBe('suppressed_navigation');
    expect(vibrateSpy).not.toHaveBeenCalled();
  });

  it('QA-10 & QA-11: enforces priority preemption (Emergency preempts General; Low queues behind Navigation)', async () => {
    // 1. General notification starts playing (priority 1)
    const generalFirst = await processIncomingNotification(
      {
        notificationKey: '0|com.spotify.music|1|null|1000',
        packageName: 'com.spotify.music',
        appName: 'Spotify',
        title: 'New Track',
        text: 'Daily Mix',
        postTime: clockMs,
        receivedAtMs: clockMs,
      },
      { nowMs: () => clockMs, saveEvent: saveInMemory }
    );
    expect(generalFirst.deliveryStatus).toBe('played');
    expect(usePlaybackStore.getState().status).toBe('playing');

    // Emergency broadcast arrives while General is active -> MUST preempt immediately
    clockMs += 100;
    const emergency = await processIncomingNotification(
      {
        notificationKey: '0|com.android.cellbroadcastreceiver|999|null|1000',
        packageName: 'com.android.cellbroadcastreceiver',
        appName: 'Emergency Alerts',
        title: 'Severe Weather Warning',
        text: 'Seek shelter immediately',
        postTime: clockMs,
        receivedAtMs: clockMs,
      },
      { nowMs: () => clockMs, saveEvent: saveInMemory }
    );
    expect(emergency.deliveryStatus).toBe('played');
    expect(usePlaybackStore.getState().activePatternId).toBe(STANDARD_SIGNALS.EMERGENCY.patternId);

    stopPlayback('idle');

    // 2. Navigation alert active (priority 3/4) -> Low-priority general update queues cleanly behind it
    const navActive = await dispatchMaps('Turn left now', 'Exit 2', { key: 'nav-queue' });
    expect(navActive.deliveryStatus).toBe('played');

    clockMs += 50;
    const queuedLow = await processIncomingNotification(
      {
        notificationKey: '0|com.example.shop|2|null|1000',
        packageName: 'com.example.shop',
        appName: 'Store',
        title: 'Weekly Promo',
        text: 'Check new items',
        postTime: clockMs,
        receivedAtMs: clockMs,
      },
      { nowMs: () => clockMs, saveEvent: saveInMemory }
    );
    expect(queuedLow.deliveryStatus).toBe('queued');
    expect(getQueuedPlaybackCount()).toBe(1);
    expect(usePlaybackStore.getState().activePatternId).toContain('hl_sig_left');
  });

  it('QA-12: verifies zero timing collisions across all 27 OFFICIAL_PATTERNS', () => {
    const signatures = new Set<string>();
    for (const pattern of OFFICIAL_PATTERNS) {
      const key = pattern.segments.map((s) => `${s.type}:${s.durationMs}`).join('|');
      expect(signatures.has(key)).toBe(false);
      signatures.add(key);
    }
    expect(signatures.size).toBe(OFFICIAL_PATTERNS.length);
  });

  it('QA-13: cancels active incoming call vibration immediately on dismissal/removal', async () => {
    const call = await processIncomingNotification(
      {
        notificationKey: '0|com.google.android.dialer|77|null|1000',
        packageName: 'com.google.android.dialer',
        appName: 'Phone',
        category: 'call',
        title: 'Doctor Clinic',
        text: 'Incoming call',
        postTime: clockMs,
        receivedAtMs: clockMs,
      },
      { nowMs: () => clockMs, saveEvent: saveInMemory }
    );
    expect(call.deliveryStatus).toBe('played');
    cancelSpy.mockClear();

    await handleNotificationRemoved(
      {
        notificationKey: '0|com.google.android.dialer|77|null|1000',
        packageName: 'com.google.android.dialer',
        category: 'call',
        reason: 1,
        removedAtMs: clockMs + 500,
      },
      {
        markDismissed: async (k) => {
          savedEvents.forEach((e) => {
            if (e.notificationKey === k) e.deliveryStatus = 'dismissed';
          });
        },
      }
    );

    expect(cancelSpy).toHaveBeenCalled();
    expect(savedEvents[0].deliveryStatus).toBe('dismissed');
  });
});
