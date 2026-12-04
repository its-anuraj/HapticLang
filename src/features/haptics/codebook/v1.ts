import {
  CODEBOOK_VERSION,
  Direction,
  Distance,
  EventType,
  HapticSegment,
  PatternCategory,
  Urgency,
} from '@/types/haptics';

interface MotifToken {
  type: 'pulse' | 'pause';
  durationMs: number;
  amplitude: number;
}

function pulse(durationMs: number, amplitude = 200): MotifToken {
  return { type: 'pulse', durationMs, amplitude };
}

function pause(durationMs: number): MotifToken {
  return { type: 'pause', durationMs, amplitude: 0 };
}

export function classifyPulseLabel(durationMs: number): string {
  if (durationMs <= 85) return 'Tick';
  if (durationMs <= 165) return 'Short';
  if (durationMs <= 275) return 'Medium';
  return 'Long';
}

export const SLOT_PAUSES = {
  afterUrgency: 240,
  afterEvent: 230,
  afterDirection: 250,
} as const;

export const URGENCY_MOTIFS: Record<Urgency, MotifToken[]> = {
  normal: [],
  low: [pulse(70, 120)],
  high: [pulse(90, 240), pause(65), pulse(90, 240)],
  critical: [pulse(85, 255), pause(60), pulse(85, 255), pause(60), pulse(260, 255)],
  unknown: [pulse(60, 140)],
};

export const NAVIGATION_DIRECTION_MOTIFS: Record<Direction, MotifToken[]> = {
  left: [pulse(130, 195), pause(100), pulse(130, 195), pause(100), pulse(360, 235)],
  right: [pulse(360, 235), pause(100), pulse(130, 195), pause(100), pulse(130, 195)],
  forward: [pulse(220, 195), pause(95), pulse(220, 195), pause(95), pulse(360, 235)],
  backward: [pulse(360, 235), pause(95), pulse(220, 195), pause(95), pulse(220, 195)],
  none: [pulse(190, 185), pause(95), pulse(280, 210)],
  unknown: [pulse(190, 170), pause(95), pulse(190, 170)],
};

export const BASE_EVENT_MOTIFS: Record<Exclude<EventType, 'navigation' | 'unknown'>, MotifToken[]> = {
  task_complete: [pulse(320, 190)],
  success: [pulse(110, 145), pause(90), pulse(360, 230)],
  notification: [pulse(180, 185), pause(110), pulse(180, 185)],
  warning: [pulse(130, 235), pause(75), pulse(130, 235), pause(75), pulse(130, 235)],
  delivery_arrival: [pulse(230, 195), pause(95), pulse(230, 205)],
  cab_arrival: [pulse(130, 190), pause(90), pulse(340, 225), pause(90), pulse(130, 190)],
};

export const DIRECTION_MOTIFS: Record<Exclude<Direction, 'none'>, MotifToken[]> = {
  left: [pulse(105, 195), pause(80), pulse(295, 225)],
  right: [pulse(295, 225), pause(80), pulse(105, 195)],
  forward: [pulse(155, 195), pause(80), pulse(295, 225)],
  backward: [pulse(295, 225), pause(80), pulse(155, 195)],
  unknown: [pulse(105, 165), pause(80), pulse(105, 165)],
};

export const DISTANCE_MOTIFS: Record<Exclude<Distance, 'unknown'>, MotifToken[]> = {
  near: [pulse(78, 225), pause(70), pulse(78, 225), pause(70), pulse(78, 225)],
  medium: [pulse(145, 185), pause(90), pulse(145, 185)],
  far: [pulse(430, 155)],
};

export const EVENT_METADATA: Record<
  EventType,
  { label: string; category: PatternCategory; iconName: string }
> = {
  cab_arrival: { label: 'Cab Arrival', category: 'Notifications', iconName: 'local-taxi' },
  delivery_arrival: { label: 'Delivery Arrival', category: 'Notifications', iconName: 'inventory-2' },
  navigation: { label: 'Navigation', category: 'Navigation', iconName: 'navigation' },
  warning: { label: 'Warning', category: 'Alerts', iconName: 'warning-amber' },
  success: { label: 'Success', category: 'Actions', iconName: 'check-circle-outline' },
  notification: { label: 'Notification', category: 'Notifications', iconName: 'notifications-active' },
  task_complete: { label: 'Task Completed', category: 'Actions', iconName: 'task-alt' },
  unknown: { label: 'Unsupported', category: 'Notifications', iconName: 'help-outline' },
};

export const DIRECTION_LABELS: Record<Direction, string> = {
  left: 'Left',
  right: 'Right',
  forward: 'Forward',
  backward: 'Backward',
  none: 'None',
  unknown: 'Unsure',
};

export const URGENCY_LABELS: Record<Urgency, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  critical: 'Critical',
  unknown: 'Unsure',
};

export const DISTANCE_LABELS: Record<Distance, string> = {
  near: 'Near',
  medium: 'Medium',
  far: 'Far',
  unknown: 'Unsure',
};

export const CODEBOOK_V1_META = {
  version: CODEBOOK_VERSION,
  name: 'HapticLang Composable Grammar v1.0',
  description:
    'Deterministic 4-slot tactile vocabulary encoding Urgency, Event, Direction, and Distance with disjoint pulse timings.',
} as const;

export function toLabeledSegments(tokens: MotifToken[]): HapticSegment[] {
  return tokens.map((token) => ({
    type: token.type,
    durationMs: token.durationMs,
    amplitude: token.amplitude,
    label: token.type === 'pulse' ? classifyPulseLabel(token.durationMs) : 'Pause',
  }));
}
