import { encodeSemanticMeaning, getNavigationIconName } from '@/features/haptics/engine/encoder';
import { LibraryPattern, PatternCategory, SemanticMeaning } from '@/types/haptics';

interface OfficialSeedDefinition {
  id: string;
  name: string;
  category: PatternCategory;
  meaning: string;
  semantic: SemanticMeaning;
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
];

export const OFFICIAL_PATTERNS: LibraryPattern[] = OFFICIAL_SEEDS.map((seed) => {
  const encoded = encodeSemanticMeaning(seed.semantic);
  return {
    id: seed.id,
    name: seed.name,
    category: seed.category,
    meaning: seed.meaning,
    description: encoded.description,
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
