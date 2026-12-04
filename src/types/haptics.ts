export const CODEBOOK_VERSION = '1.0' as const;

export const EVENT_TYPES = [
  'cab_arrival',
  'delivery_arrival',
  'navigation',
  'warning',
  'success',
  'notification',
  'task_complete',
  'unknown',
] as const;

export const DIRECTIONS = [
  'left',
  'right',
  'forward',
  'backward',
  'none',
  'unknown',
] as const;

export const URGENCIES = [
  'low',
  'normal',
  'high',
  'critical',
  'unknown',
] as const;

export const DISTANCES = [
  'near',
  'medium',
  'far',
  'unknown',
] as const;

export const PATTERN_CATEGORIES = [
  'Navigation',
  'Alerts',
  'Notifications',
  'Actions',
  'Safety',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];
export type Direction = (typeof DIRECTIONS)[number];
export type Urgency = (typeof URGENCIES)[number];
export type Distance = (typeof DISTANCES)[number];
export type PatternCategory = (typeof PATTERN_CATEGORIES)[number];

export interface SemanticMeaning {
  eventType: EventType;
  direction: Direction;
  urgency: Urgency;
  distance: Distance;
}

export interface AIInterpretation extends SemanticMeaning {
  confidence: number;
  requiresConfirmation: boolean;
}

export interface HapticSegment {
  type: 'pulse' | 'pause';
  durationMs: number;
  /** 0 for pause, 1..255 for pulse (ignored when hardware lacks amplitude control). */
  amplitude: number;
  label?: string;
}

export interface HapticPattern {
  codebookVersion: string;
  patternId: string;
  name: string;
  category: PatternCategory;
  description: string;
  pulseSequenceText: string;
  semantic: SemanticMeaning;
  segments: HapticSegment[];
  totalDurationMs: number;
  playable: boolean;
  reason?: 'UNSUPPORTED_MEANING';
  isCustom?: boolean;
}

export interface LibraryPattern {
  id: string;
  name: string;
  category: PatternCategory;
  meaning: string;
  description: string;
  semantic: SemanticMeaning;
  codebookVersion: string;
  segments: HapticSegment[];
  totalDurationMs: number;
  pulseSequenceText: string;
  isCustom: boolean;
  iconName: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DeviceHapticCapabilities {
  platform: 'android' | 'ios' | 'web';
  hasVibrator: boolean;
  hasAmplitudeControl: boolean;
  supportsWaveform: boolean;
  sdkInt: number | null;
  nativeModuleAvailable: boolean;
  reason?: string;
}

export type PlaybackStatus =
  | 'idle'
  | 'playing'
  | 'completed'
  | 'stopped'
  | 'unsupported'
  | 'error';
