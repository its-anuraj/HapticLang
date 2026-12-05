import { encodeSemanticMeaning, getNavigationIconName } from '@/features/haptics/engine/encoder';
import {
  describeSegmentsForAccessibility,
  encodeStandardSignal,
} from '@/features/haptics/engine/hapticEngine';
import { LibraryPattern, PatternCategory, SemanticMeaning, StandardSignalId } from '@/types/haptics';

interface OfficialSeedDefinition {
  id: string;
  name: string;
  category: PatternCategory;
  meaning: string;
  semantic: SemanticMeaning;
  signalId?: StandardSignalId;
}

const OFFICIAL_SEEDS: OfficialSeedDefinition[] = [
  {
    id: 'official_left_turn',
    name: 'Left Turn',
    category: 'Navigation',
    meaning: 'Two short pulses, one long pulse — turn or look to your left.',
    semantic: { eventType: 'navigation', direction: 'left', urgency: 'normal', distance: 'unknown' },
  },
  {
    id: 'official_right_turn',
    name: 'Right Turn',
    category: 'Navigation',
    meaning: 'One long pulse, two short pulses — turn or look to your right.',
    semantic: { eventType: 'navigation', direction: 'right', urgency: 'normal', distance: 'unknown' },
  },
  {
    id: 'official_forward_cue',
    name: 'Forward Direction',
    category: 'Navigation',
    meaning: 'Two medium pulses into a long anchor — continue straight ahead.',
    semantic: { eventType: 'navigation', direction: 'forward', urgency: 'normal', distance: 'unknown' },
  },
  {
    id: 'official_nearby_destination',
    name: 'Nearby Destination',
    category: 'Navigation',
    meaning: 'Orientation cue followed by three crisp proximity ticks.',
    semantic: { eventType: 'navigation', direction: 'none', urgency: 'normal', distance: 'near' },
  },
  {
    id: 'official_cab_left',
    name: 'Cab Waiting on Left',
    category: 'Notifications',
    meaning: 'Pickup signature with left direction and near proximity pings.',
    semantic: { eventType: 'cab_arrival', direction: 'left', urgency: 'normal', distance: 'near' },
  },
  {
    id: 'official_delivery_arrived',
    name: 'Delivery Arrived',
    category: 'Notifications',
    meaning: 'Double steady knock signature signaling a package or delivery.',
    semantic: { eventType: 'delivery_arrival', direction: 'none', urgency: 'normal', distance: 'near' },
  },
  {
    id: 'official_general_notification',
    name: 'General Notification',
    category: 'Notifications',
    meaning: 'Double gentle balanced pulse for everyday updates.',
    semantic: { eventType: 'notification', direction: 'none', urgency: 'normal', distance: 'unknown' },
  },
  {
    id: 'official_warning',
    name: 'Warning',
    category: 'Alerts',
    meaning: 'Three crisp rapid pulses indicating caution.',
    semantic: { eventType: 'warning', direction: 'none', urgency: 'normal', distance: 'unknown' },
  },
  {
    id: 'official_high_priority_warning',
    name: 'High Priority Warning',
    category: 'Safety',
    meaning: 'Double alert prefix followed by rapid warning pulses and near pings.',
    semantic: { eventType: 'warning', direction: 'none', urgency: 'high', distance: 'near' },
  },
  {
    id: 'official_emergency_sos',
    name: 'Emergency Alert',
    category: 'Safety',
    meaning: 'Sustained critical urgency burst followed by warning cadence.',
    semantic: { eventType: 'warning', direction: 'none', urgency: 'critical', distance: 'near' },
  },
  {
    id: 'official_nearby_object',
    name: 'Approaching Behind',
    category: 'Safety',
    meaning: 'High-priority warning pointing backward with close proximity ticks.',
    semantic: { eventType: 'warning', direction: 'backward', urgency: 'high', distance: 'near' },
  },
  {
    id: 'official_success',
    name: 'Success',
    category: 'Actions',
    meaning: 'Ascending light tap followed by a warm confirmation hold.',
    semantic: { eventType: 'success', direction: 'none', urgency: 'normal', distance: 'unknown' },
  },
  {
    id: 'official_task_completed',
    name: 'Task Completed',
    category: 'Actions',
    meaning: 'Single calm confirmation pulse.',
    semantic: { eventType: 'task_complete', direction: 'none', urgency: 'normal', distance: 'unknown' },
  },
  // Expanded Phase 1 Standardized Communication Signals
  {
    id: 'official_keep_left',
    name: 'Keep Left',
    category: 'Navigation',
    meaning: 'Rising subtle triple step — stay left on your route.',
    semantic: { eventType: 'navigation', direction: 'left', urgency: 'low', distance: 'unknown' },
    signalId: 'KEEP_LEFT',
  },
  {
    id: 'official_keep_right',
    name: 'Keep Right',
    category: 'Navigation',
    meaning: 'Falling subtle triple step — stay right on your route.',
    semantic: { eventType: 'navigation', direction: 'right', urgency: 'low', distance: 'unknown' },
    signalId: 'KEEP_RIGHT',
  },
  {
    id: 'official_turn_around',
    name: 'Turn Around',
    category: 'Navigation',
    meaning: 'Long pull-back anchor into two steady beats — make a safe U-turn.',
    semantic: { eventType: 'navigation', direction: 'backward', urgency: 'normal', distance: 'unknown' },
    signalId: 'TURN_AROUND',
  },
  {
    id: 'official_stop',
    name: 'Stop Immediately',
    category: 'Safety',
    meaning: 'Firm heavy double pulse locking into a sustained stop hold.',
    semantic: { eventType: 'warning', direction: 'none', urgency: 'high', distance: 'near' },
    signalId: 'STOP',
  },
  {
    id: 'official_destination_arrival',
    name: 'Destination Reached',
    category: 'Navigation',
    meaning: 'Warm ascending hold followed by quick arrival ticks.',
    semantic: { eventType: 'navigation', direction: 'none', urgency: 'normal', distance: 'near' },
    signalId: 'ARRIVAL',
  },
  {
    id: 'official_rerouting',
    name: 'Route Recalculating',
    category: 'Navigation',
    meaning: 'Alternating wave signal — route is changing ahead.',
    semantic: { eventType: 'navigation', direction: 'unknown', urgency: 'normal', distance: 'unknown' },
    signalId: 'REROUTING',
  },
  {
    id: 'official_nav_cancelled',
    name: 'Navigation Ended',
    category: 'Navigation',
    meaning: 'Stepping-down taper indicating guidance has stopped.',
    semantic: { eventType: 'task_complete', direction: 'none', urgency: 'low', distance: 'unknown' },
    signalId: 'NAV_CANCELLED',
  },
  {
    id: 'official_immediate_timing',
    name: 'Immediate Cue (Now)',
    category: 'Actions',
    meaning: 'Two fast ticks locking into a decisive pulse — act right now.',
    semantic: { eventType: 'warning', direction: 'none', urgency: 'high', distance: 'near' },
    signalId: 'IMMEDIATE',
  },
  {
    id: 'official_upcoming_timing',
    name: 'Upcoming Cue',
    category: 'Navigation',
    meaning: 'Balanced double tap indicating an upcoming turn or action.',
    semantic: { eventType: 'navigation', direction: 'forward', urgency: 'normal', distance: 'medium' },
    signalId: 'UPCOMING',
  },
  {
    id: 'official_distance_far',
    name: 'Far Distance Echo',
    category: 'Navigation',
    meaning: 'Soft calm long echo indicating target is still far away.',
    semantic: { eventType: 'navigation', direction: 'forward', urgency: 'low', distance: 'far' },
    signalId: 'DISTANCE_FAR',
  },
  {
    id: 'official_incoming_call',
    name: 'Incoming Call',
    category: 'Notifications',
    meaning: 'Repeating double-ring rhythm — someone is calling you.',
    semantic: { eventType: 'notification', direction: 'none', urgency: 'high', distance: 'unknown' },
    signalId: 'CALL',
  },
  {
    id: 'official_message_received',
    name: 'Message Received',
    category: 'Notifications',
    meaning: 'Gentle knock-then-hold cadence for SMS or chat messages.',
    semantic: { eventType: 'notification', direction: 'none', urgency: 'normal', distance: 'unknown' },
    signalId: 'MESSAGE',
  },
  {
    id: 'official_important_message',
    name: 'Important Message',
    category: 'Notifications',
    meaning: 'Crisp double attention knock followed by message pulse.',
    semantic: { eventType: 'notification', direction: 'none', urgency: 'high', distance: 'unknown' },
    signalId: 'IMPORTANT_MESSAGE',
  },
  {
    id: 'official_reminder_alert',
    name: 'Reminder',
    category: 'Notifications',
    meaning: 'Two calm spaced taps ending in a gentle chime hold.',
    semantic: { eventType: 'notification', direction: 'none', urgency: 'normal', distance: 'unknown' },
    signalId: 'REMINDER',
  },
];

export const OFFICIAL_PATTERNS: LibraryPattern[] = OFFICIAL_SEEDS.map((seed) => {
  if (seed.signalId) {
    const enginePattern = encodeStandardSignal(seed.signalId);
    return {
      id: seed.id,
      name: seed.name,
      category: seed.category,
      meaning: seed.meaning,
      description: enginePattern.description,
      accessibleDescription: enginePattern.accessibleDescription,
      signalId: seed.signalId,
      priority: enginePattern.priority,
      semantic: seed.semantic,
      codebookVersion: enginePattern.codebookVersion,
      segments: enginePattern.segments,
      totalDurationMs: enginePattern.totalDurationMs,
      pulseSequenceText: enginePattern.pulseSequenceText,
      isCustom: false,
      iconName: getNavigationIconName(seed.semantic),
    };
  }

  const encoded = encodeSemanticMeaning(seed.semantic);
  return {
    id: seed.id,
    name: seed.name,
    category: seed.category,
    meaning: seed.meaning,
    description: encoded.description,
    accessibleDescription: describeSegmentsForAccessibility(encoded.segments, seed.meaning),
    semantic: seed.semantic,
    codebookVersion: encoded.codebookVersion,
    segments: encoded.segments,
    totalDurationMs: encoded.totalDurationMs,
    pulseSequenceText: encoded.pulseSequenceText,
    isCustom: false,
    iconName: getNavigationIconName(seed.semantic),
  };
});

export function findOfficialPatternById(id: string): LibraryPattern | undefined {
  return OFFICIAL_PATTERNS.find((p) => p.id === id);
}

export const EXAMPLE_MESSAGES = [
  'Your cab is waiting on your left.',
  'Your delivery has arrived.',
  'Warning: Something is approaching from behind.',
  'Your destination is nearby.',
  'The task has been completed.',
] as const;
