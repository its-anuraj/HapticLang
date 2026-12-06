import React from 'react';
import { Platform, Vibration } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { getPatternTimingSignature } from '@/features/haptics/engine/encoder';
import { validatePatternSegments } from '@/features/haptics/engine/validator';
import { playHapticPattern, stopPlayback } from '@/features/haptics/playback/coordinator';
import {
  getEventFieldsForSchema,
  reconcileConfigOnEventChange,
} from '@/features/translator/engine/eventRegistry';
import { mapUnderstandingToHapticOutcome } from '@/features/translator/engine/hapticMapping';
import { understandUserMessage } from '@/features/translator/engine/messageUnderstanding';
import { TranslatorView } from '@/features/translator/TranslatorView';
import {
  ConfigFieldKey,
  EventCategoryId,
  RichEventId,
  SentenceTense,
  SentenceType,
  StatementPolarity,
} from '@/features/translator/types';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';
import { useTranslatorStore } from '@/store/translatorStore';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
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

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(async () => ({ isConnected: true })),
}));

jest.mock('@/hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isConnected: true, isOffline: false }),
}));

jest.mock('@/features/auth/AuthContext', () => ({
  useAppAuth: () => ({ isSignedIn: false, getToken: jest.fn(async () => null) }),
}));

interface ScenarioExpectation {
  message: string;
  categoryId: EventCategoryId;
  eventId: RichEventId;
  tense?: SentenceTense;
  polarity?: StatementPolarity;
  sentenceType?: SentenceType;
  expectedField?: ConfigFieldKey;
  expectedValue?: string;
  forbiddenFields?: ConfigFieldKey[];
  expectBlockedUnlessConfirmed?: boolean;
  expectLowOrNeedsConfirmation?: boolean;
}

const SCENARIO_MATRIX: ScenarioExpectation[] = [
  // --- 1. Productivity & Tasks (8 scenarios) ---
  {
    message: 'The task has been completed.',
    categoryId: 'productivity',
    eventId: 'task_completed',
    tense: 'past',
    polarity: 'affirmative',
    expectedField: 'taskStatus',
    expectedValue: 'completed',
    forbiddenFields: ['direction', 'distance', 'threatDirection', 'movement'],
  },
  {
    message: 'Your assignment finished smoothly without errors.',
    categoryId: 'productivity',
    eventId: 'task_completed',
    tense: 'past',
    polarity: 'affirmative',
    forbiddenFields: ['direction', 'distance'],
  },
  {
    message: 'The report task has been partially completed with minor issues.',
    categoryId: 'productivity',
    eventId: 'task_completed',
    expectedField: 'completionType',
    expectedValue: 'completed_with_issues',
    forbiddenFields: ['direction', 'distance'],
  },
  {
    message: 'Your task will be completed tomorrow.',
    categoryId: 'productivity',
    eventId: 'deadline_approaching',
    tense: 'future',
    polarity: 'affirmative',
    expectedField: 'taskStatus',
    expectedValue: 'upcoming',
    forbiddenFields: ['direction', 'distance'],
  },
  {
    message: 'Your task has not been completed.',
    categoryId: 'productivity',
    eventId: 'task_pending',
    polarity: 'negative',
    expectedField: 'taskStatus',
    expectedValue: 'pending',
    forbiddenFields: ['direction', 'distance'],
  },
  {
    message: 'Project report deadline is overdue.',
    categoryId: 'productivity',
    eventId: 'task_overdue',
    expectedField: 'taskStatus',
    expectedValue: 'overdue',
    forbiddenFields: ['direction', 'distance'],
  },
  {
    message: 'The background build task failed.',
    categoryId: 'productivity',
    eventId: 'task_failed',
    polarity: 'negative',
    expectedField: 'taskStatus',
    expectedValue: 'failed',
  },
  {
    message: 'Work task has been cancelled.',
    categoryId: 'productivity',
    eventId: 'task_cancelled',
    polarity: 'negative',
  },
  {
    message: 'Started working on your project task.',
    categoryId: 'productivity',
    eventId: 'task_started',
  },
  {
    message: 'Weekly productivity goal achieved!',
    categoryId: 'productivity',
    eventId: 'goal_achieved',
  },

  // --- 2. Transportation & Navigation (13 scenarios) ---
  {
    message: 'Your cab is waiting on your left.',
    categoryId: 'transportation',
    eventId: 'cab_arrived',
    expectedField: 'direction',
    expectedValue: 'left',
    forbiddenFields: ['threatDirection', 'transactionStatus'],
  },
  {
    message: 'Your ride has arrived outside.',
    categoryId: 'transportation',
    eventId: 'cab_arrived',
    expectedField: 'deliveryStatus',
    expectedValue: 'arrived',
  },
  {
    message: 'Your cab might arrive in 5 minutes.',
    categoryId: 'transportation',
    eventId: 'cab_approaching',
    tense: 'future',
    expectedField: 'deliveryStatus',
    expectedValue: 'approaching',
  },
  {
    message: 'Your taxi is delayed in heavy traffic.',
    categoryId: 'transportation',
    eventId: 'cab_delayed',
    expectedField: 'deliveryStatus',
    expectedValue: 'delayed',
  },
  {
    message: 'Your destination is nearby.',
    categoryId: 'transportation',
    eventId: 'destination_nearby',
    expectedField: 'distance',
    expectedValue: 'near',
  },
  {
    message: 'Turn left ahead.',
    categoryId: 'transportation',
    eventId: 'turn_left',
    expectedField: 'direction',
    expectedValue: 'left',
  },
  {
    message: 'Turn right at the next street.',
    categoryId: 'transportation',
    eventId: 'turn_right',
    expectedField: 'direction',
    expectedValue: 'right',
  },
  {
    message: 'Continue straight for 200 meters.',
    categoryId: 'transportation',
    eventId: 'continue_straight',
    expectedField: 'direction',
    expectedValue: 'straight',
  },
  {
    message: 'Wrong direction — please make a U-turn.',
    categoryId: 'transportation',
    eventId: 'wrong_direction',
  },
  {
    message: 'Navigation route changed due to roadblock.',
    categoryId: 'transportation',
    eventId: 'route_changed',
  },
  {
    message: 'You have reached your destination.',
    categoryId: 'transportation',
    eventId: 'journey_completed',
  },
  {
    message: 'Obstacle ahead on sidewalk.',
    categoryId: 'transportation',
    eventId: 'obstacle_ahead',
  },

  // --- 3. Delivery & Shopping (6 scenarios) ---
  {
    message: 'Order confirmed cleanly.',
    categoryId: 'delivery',
    eventId: 'order_confirmed',
    forbiddenFields: ['direction', 'threatLevel'],
  },
  {
    message: 'Your courier package is out for delivery.',
    categoryId: 'delivery',
    eventId: 'delivery_approaching',
    expectedField: 'deliveryStatus',
    expectedValue: 'approaching',
  },
  {
    message: 'Your delivery has arrived at the reception.',
    categoryId: 'delivery',
    eventId: 'delivery_arrived',
    expectedField: 'deliveryLocation',
    expectedValue: 'reception',
  },
  {
    message: "Your delivery hasn't arrived yet and is delayed.",
    categoryId: 'delivery',
    eventId: 'delivery_delayed',
    polarity: 'negative',
    expectedField: 'deliveryStatus',
    expectedValue: 'delayed',
  },
  {
    message: 'Your parcel is ready for pickup at locker 4.',
    categoryId: 'delivery',
    eventId: 'package_ready_for_pickup',
    expectedField: 'deliveryLocation',
    expectedValue: 'locker',
  },
  {
    message: 'Order cancelled by store.',
    categoryId: 'delivery',
    eventId: 'order_cancelled',
    polarity: 'negative',
  },

  // --- 4. Safety & Emergency (8 scenarios) ---
  {
    message: 'Someone is approaching you from behind.',
    categoryId: 'safety',
    eventId: 'approaching_behind',
    expectedField: 'threatDirection',
    expectedValue: 'behind',
    forbiddenFields: ['taskStatus', 'transactionStatus'],
  },
  {
    message: 'Cyclist approaching quickly from your left!',
    categoryId: 'safety',
    eventId: 'approaching_left',
    expectedField: 'threatDirection',
    expectedValue: 'left',
  },
  {
    message: 'Vehicle approaching from your right.',
    categoryId: 'safety',
    eventId: 'approaching_right',
    expectedField: 'threatDirection',
    expectedValue: 'right',
  },
  {
    message: 'Danger ahead — wet floor hazard!',
    categoryId: 'safety',
    eventId: 'danger_ahead',
    expectedField: 'threatDirection',
    expectedValue: 'front',
  },
  {
    message: 'Fire alarm triggered, evacuate immediately!',
    categoryId: 'safety',
    eventId: 'fire_warning',
    expectedField: 'suggestedResponse',
    expectedValue: 'move_away',
  },
  {
    message: 'Critical emergency alert: take shelter right now!',
    categoryId: 'safety',
    eventId: 'emergency_alert',
    expectedField: 'alertType',
    expectedValue: 'emergency',
  },
  {
    message: 'Security alert: unauthorized login attempt.',
    categoryId: 'safety',
    eventId: 'security_alert',
  },
  {
    message: 'False alarm — no fire anymore, everything is safe.',
    categoryId: 'safety',
    eventId: 'all_clear',
    polarity: 'negative',
    expectedField: 'alertType',
    expectedValue: 'all_clear',
  },

  // --- 5. Communication & Social (7 scenarios) ---
  {
    message: 'Incoming call from Mom.',
    categoryId: 'communication',
    eventId: 'incoming_call',
    expectedField: 'callType',
    expectedValue: 'incoming',
    forbiddenFields: ['direction', 'distance', 'threatDirection'],
  },
  {
    message: 'You have 2 missed calls from Office.',
    categoryId: 'communication',
    eventId: 'missed_call',
    expectedField: 'callType',
    expectedValue: 'missed',
  },
  {
    message: 'Important message from your manager right now.',
    categoryId: 'communication',
    eventId: 'important_message',
    expectedField: 'priority',
    expectedValue: 'important',
    forbiddenFields: ['direction'], // "right now" must NEVER populate Right direction!
  },
  {
    message: 'Urgent message: respond ASAP!',
    categoryId: 'communication',
    eventId: 'urgent_message',
  },
  {
    message: 'Someone is waiting for you at the front door.',
    categoryId: 'communication',
    eventId: 'someone_waiting',
  },
  {
    message: 'New chat message received.',
    categoryId: 'communication',
    eventId: 'message_received',
  },

  // --- 6. Time & Scheduling (5 scenarios) ---
  {
    message: 'Dentist appointment reminder at 3 pm.',
    categoryId: 'scheduling',
    eventId: 'appointment_reminder',
    expectedField: 'timeRemaining',
    expectedValue: 'extracted',
    forbiddenFields: ['direction', 'distance'],
  },
  {
    message: 'Standup meeting starting soon in 5 minutes.',
    categoryId: 'scheduling',
    eventId: 'meeting_starting_soon',
    expectedField: 'scheduleStatus',
    expectedValue: 'starting_soon',
  },
  {
    message: 'Project review meeting is starting now.',
    categoryId: 'scheduling',
    eventId: 'event_starting',
  },
  {
    message: 'Time to take a short break now.',
    categoryId: 'scheduling',
    eventId: 'break_time',
  },
  {
    message: 'Your meeting has finished.',
    categoryId: 'scheduling',
    eventId: 'scheduled_event_completed',
  },

  // --- 7. Health & Fitness (6 scenarios) ---
  {
    message: 'Morning workout started.',
    categoryId: 'health',
    eventId: 'workout_started',
    forbiddenFields: ['direction', 'distance'],
  },
  {
    message: 'Your workout session has been completed!',
    categoryId: 'health',
    eventId: 'workout_completed',
  },
  {
    message: 'Time to take your medication.',
    categoryId: 'health',
    eventId: 'medication_reminder',
    expectedField: 'reminderPriority',
    expectedValue: 'important',
  },
  {
    message: 'Drink water reminder.',
    categoryId: 'health',
    eventId: 'water_reminder',
  },
  {
    message: 'Daily step goal achieved.',
    categoryId: 'health',
    eventId: 'fitness_goal_achieved',
  },

  // --- 8. Finance & Transactions (6 scenarios) ---
  {
    message: 'Payment of $120 received in your account.',
    categoryId: 'finance',
    eventId: 'money_received',
    expectedField: 'transactionType',
    expectedValue: 'received',
    forbiddenFields: ['direction', 'distance', 'threatLevel'],
  },
  {
    message: 'Money transfer sent to Alex.',
    categoryId: 'finance',
    eventId: 'money_sent',
    expectedField: 'transactionType',
    expectedValue: 'sent',
  },
  {
    message: 'Payment successful at checkout.',
    categoryId: 'finance',
    eventId: 'payment_successful',
    expectedField: 'transactionStatus',
    expectedValue: 'successful',
  },
  {
    message: 'Your payment failed — card was declined.',
    categoryId: 'finance',
    eventId: 'payment_failed',
    polarity: 'negative',
    expectedField: 'transactionStatus',
    expectedValue: 'failed',
  },
  {
    message: 'Bank transaction is pending approval.',
    categoryId: 'finance',
    eventId: 'transaction_pending',
    expectedField: 'transactionStatus',
    expectedValue: 'pending',
  },
  {
    message: 'Low balance alert on savings card.',
    categoryId: 'finance',
    eventId: 'low_balance_alert',
    expectedField: 'transactionStatus',
    expectedValue: 'low_balance',
  },

  // --- 9. Device & Technology (5 scenarios) ---
  {
    message: 'Battery is low (10%).',
    categoryId: 'device',
    eventId: 'battery_low',
    expectedField: 'deviceState',
    expectedValue: 'low_battery',
    forbiddenFields: ['direction', 'distance'],
  },
  {
    message: 'Bluetooth headphones connected.',
    categoryId: 'device',
    eventId: 'device_connected',
    expectedField: 'deviceState',
    expectedValue: 'connected',
  },
  {
    message: 'Wi-Fi network disconnected.',
    categoryId: 'device',
    eventId: 'network_disconnected',
  },
  {
    message: 'Phone charging completed (100%).',
    categoryId: 'device',
    eventId: 'charging_completed',
  },
  {
    message: 'File download completed.',
    categoryId: 'device',
    eventId: 'download_completed',
  },

  // --- 10. Ambiguous, Questions, Hypothetical & Conflicting Cases (5 scenarios) ---
  {
    message: "It's done.",
    categoryId: 'unknown',
    eventId: 'unknown',
    expectBlockedUnlessConfirmed: true,
    expectLowOrNeedsConfirmation: true,
  },
  {
    message: 'Did my delivery arrive?',
    categoryId: 'delivery',
    eventId: 'delivery_arrived',
    sentenceType: 'question',
    expectBlockedUnlessConfirmed: true,
    expectLowOrNeedsConfirmation: true,
  },
  {
    message: 'If there is a fire, evacuate through stairs.',
    categoryId: 'safety',
    eventId: 'fire_warning',
    expectBlockedUnlessConfirmed: true,
    expectLowOrNeedsConfirmation: true,
  },
  {
    message: 'Turn left, actually turn right.',
    categoryId: 'transportation',
    eventId: 'turn_right',
    expectBlockedUnlessConfirmed: true,
    expectLowOrNeedsConfirmation: true,
  },
];

describe('Intelligent Message Details & Context Understanding System (Phase 10)', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    Platform.OS = 'android';
    jest.clearAllMocks();
    stopPlayback('idle');
    usePlaybackStore.getState().resetPlayback();
    usePlaybackStore.getState().setCapabilities({
      platform: 'android',
      hasVibrator: true,
      hasAmplitudeControl: true,
      supportsWaveform: true,
      sdkInt: 34,
      nativeModuleAvailable: true,
    });
    usePreferencesStore.setState({
      vibrationEnabled: true,
      vibrationStrength: 1.0,
      patternSpeed: 'normal',
      defaultRepetition: 1,
      quietHoursEnabled: false,
    });
    useTranslatorStore.getState().resetTranslator();
    jest.spyOn(Vibration, 'vibrate').mockImplementation(jest.fn());
    jest.spyOn(Vibration, 'cancel').mockImplementation(jest.fn());
  });

  afterEach(() => {
    stopPlayback('idle');
    jest.restoreAllMocks();
    Platform.OS = originalOs;
  });

  it(`verifies ${SCENARIO_MATRIX.length} diverse messages across all 9 categories and tricky linguistic edge cases`, async () => {
    expect(SCENARIO_MATRIX.length).toBeGreaterThanOrEqual(55);

    for (const tc of SCENARIO_MATRIX) {
      const understanding = await understandUserMessage(tc.message, { offlineOnly: true });

      expect(understanding.categoryId).toBe(tc.categoryId);
      expect(understanding.eventId).toBe(tc.eventId);

      if (tc.tense) {
        expect(understanding.context.tense).toBe(tc.tense);
      }
      if (tc.polarity) {
        expect(understanding.context.polarity).toBe(tc.polarity);
      }
      if (tc.sentenceType) {
        expect(understanding.context.sentenceType).toBe(tc.sentenceType);
      }

      // Calibrated confidence must NEVER claim an arbitrary 100%
      if (understanding.calibratedConfidence !== null) {
        expect(understanding.calibratedConfidence).toBeLessThan(1.0);
      }
      expect(understanding.statusBadgeText).not.toContain('100%');

      if (tc.expectLowOrNeedsConfirmation) {
        expect(understanding.requiresConfirmation).toBe(true);
        expect(understanding.statusBadgeText).toBe('Needs Confirmation');
      }

      // Dynamic schema fields: assert expected fields & ensure forbidden irrelevant fields NEVER appear
      const visibleFieldKeys = getEventFieldsForSchema(
        understanding.eventId,
        understanding.configValues,
        understanding.context
      ).map((f) => f.key);

      if (tc.expectedField && tc.expectedValue !== undefined) {
        expect(visibleFieldKeys).toContain(tc.expectedField);
        expect(understanding.configValues[tc.expectedField]).toBe(tc.expectedValue);
      }

      if (tc.forbiddenFields) {
        for (const forbidden of tc.forbiddenFields) {
          expect(visibleFieldKeys).not.toContain(forbidden);
        }
      }

      // Mapping + Validation + Playback verification
      const mapped = mapUnderstandingToHapticOutcome(understanding, {
        capabilities: usePlaybackStore.getState().capabilities,
      });

      if (tc.expectBlockedUnlessConfirmed) {
        expect(mapped.playable).toBe(false);
        expect(mapped.pattern).toBeNull();
        expect(mapped.pipelineStage).toBe('generation_blocked');
      } else {
        expect(mapped.playable).toBe(true);
        expect(mapped.pattern).not.toBeNull();
        expect(mapped.pipelineStage).toBe('pattern_validated');
        const validSegments = validatePatternSegments(mapped.pattern!.segments);
        expect(validSegments.length).toBeGreaterThan(0);

        const playbackOk = await playHapticPattern(mapped.pattern!, { source: 'user' });
        expect(playbackOk).toBe(true);
        expect(usePlaybackStore.getState().status).toBe('playing');
      }
    }
  });

  it('detects multi-event sentences accurately and lowers certainty for review', async () => {
    const res = await understandUserMessage(
      'Your delivery has arrived and payment succeeded.',
      { offlineOnly: true }
    );
    expect(res.context.secondaryEventHint).toContain('payment');
    expect(res.requiresConfirmation).toBe(true);
    expect(res.statusBadgeText).toContain('Verify');
  });

  it('provides candidate clarifications for "It\'s done." without guessing Task Completed blindly', async () => {
    const res = await understandUserMessage("It's done.", { offlineOnly: true });
    expect(res.eventId).toBe('unknown');
    expect(res.statusBadgeText).toBe('Needs Confirmation');
    expect(res.candidateEvents).toEqual([
      'task_completed',
      'payment_successful',
      'delivery_arrived',
      'scheduled_event_completed',
    ]);

    const blocked = mapUnderstandingToHapticOutcome(res);
    expect(blocked.playable).toBe(false);
    expect(blocked.blockedReason).toBeTruthy();
  });

  it('makes event-specific dropdown selections genuinely change the generated haptic waveform', async () => {
    const understanding = await understandUserMessage('The task has been completed.', {
      offlineOnly: true,
    });

    const cleanOutcome = mapUnderstandingToHapticOutcome(understanding, {
      userConfirmed: true,
    });
    const issuesOutcome = mapUnderstandingToHapticOutcome(
      {
        ...understanding,
        configValues: {
          ...understanding.configValues,
          taskStatus: 'partially_completed',
          completionType: 'completed_with_issues',
        },
      },
      { userConfirmed: true }
    );

    expect(cleanOutcome.pattern).not.toBeNull();
    expect(issuesOutcome.pattern).not.toBeNull();
    expect(getPatternTimingSignature(cleanOutcome.pattern!)).not.toBe(
      getPatternTimingSignature(issuesOutcome.pattern!)
    );
  });

  it('regenerates fields and drops incompatible values immediately when changing Event Type', async () => {
    const safety = await understandUserMessage('Someone is approaching you from behind.', {
      offlineOnly: true,
    });
    expect(safety.configValues.threatDirection).toBe('behind');
    expect(safety.configValues.threatLevel).toBe('high');

    const reconciled = reconcileConfigOnEventChange(
      'approaching_behind',
      'task_completed',
      safety.configValues,
      null
    );
    expect(reconciled.threatDirection).toBeUndefined();
    expect(reconciled.threatLevel).toBeUndefined();
    expect(reconciled.taskStatus).toBe('completed');
    expect(reconciled.completionType).toBe('successfully_completed');
  });

  it('honestly reports motor limitations instead of claiming spatial hardware or playing when unsupported', async () => {
    const navLeft = await understandUserMessage('Turn left in 200 meters.', { offlineOnly: true });
    const singleMotorOutcome = mapUnderstandingToHapticOutcome(navLeft, {
      capabilities: {
        platform: 'android',
        hasVibrator: true,
        hasAmplitudeControl: false,
        supportsWaveform: true,
        sdkInt: 33,
        nativeModuleAvailable: true,
      },
    });

    expect(singleMotorOutcome.hardwareLimitationNote).toContain('single-motor device');
    expect(singleMotorOutcome.hardwareLimitationNote).toContain('lacks amplitude');

    const noMotorOutcome = mapUnderstandingToHapticOutcome(navLeft, {
      capabilities: {
        platform: 'android',
        hasVibrator: false,
        hasAmplitudeControl: false,
        supportsWaveform: false,
        sdkInt: 33,
        nativeModuleAvailable: true,
      },
    });
    expect(noMotorOutcome.hardwareLimitationNote).toContain('No physical vibration motor detected');
    expect(noMotorOutcome.alternativeSuggestion).toContain('Pulse Timeline');
  });

  it('renders dynamic event-specific Message Details UI and handles ambiguity without misleading playback', async () => {
    const { getByText, getAllByText, queryByText, getByDisplayValue } = await render(
      <TranslatorView />
    );

    // Scenario A: Task Completed hides Direction/Distance and avoids fake 100%
    await fireEvent.changeText(
      getByDisplayValue(''),
      'The task has been completed.'
    );
    await fireEvent.press(getByText('Understand Message'));

    await waitFor(() => {
      expect(getByText('Category: Productivity & Tasks')).toBeTruthy();
      expect(getAllByText('Task Completed').length).toBeGreaterThanOrEqual(1);
    });

    expect(queryByText('Direction')).toBeNull();
    expect(queryByText('Distance')).toBeNull();
    expect(queryByText('Auto · 100%')).toBeNull();
    expect(getByText('Event Status')).toBeTruthy();
    expect(getByText('Completion Type')).toBeTruthy();

    // Scenario B: Ambiguous "It's done." asks for clarification and blocks blind generation
    await fireEvent.press(getByText('Clear'));
    await fireEvent.changeText(
      getByDisplayValue(''),
      "It's done."
    );
    await fireEvent.press(getByText('Understand Message'));

    await waitFor(() => {
      expect(getByText('Needs Confirmation')).toBeTruthy();
      expect(getByText('Select what this refers to:')).toBeTruthy();
    });

    mockPush.mockClear();
    await fireEvent.press(getByText('Generate Pattern'));
    // Must stay blocked and NOT navigate to /translator/result until clarified
    expect(mockPush).not.toHaveBeenCalled();

    // Selecting candidate "Payment Successful" unlocks Finance-specific fields & valid pattern generation
    await fireEvent.press(getByText('Payment Successful'));
    await waitFor(() => {
      expect(getByText('Transaction Status')).toBeTruthy();
      expect(queryByText('Completion Type')).toBeNull();
    });

    await fireEvent.press(getByText('Generate Pattern'));
    expect(mockPush).toHaveBeenCalledWith('/translator/result');
  });
});
