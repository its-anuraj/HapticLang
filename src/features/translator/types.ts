import { EventType, PatternCategory, SemanticMeaning } from '@/types/haptics';

export const EVENT_CATEGORIES = [
  'productivity',
  'transportation',
  'delivery',
  'safety',
  'communication',
  'scheduling',
  'health',
  'finance',
  'device',
  'general',
  'unknown',
] as const;

export type EventCategoryId = (typeof EVENT_CATEGORIES)[number];

export const RICH_EVENT_IDS = [
  // Productivity & Tasks
  'task_started',
  'task_completed',
  'task_pending',
  'task_overdue',
  'task_failed',
  'task_cancelled',
  'deadline_approaching',
  'goal_achieved',
  'progress_update',
  // Transportation & Navigation
  'cab_arrived',
  'cab_approaching',
  'cab_delayed',
  'destination_nearby',
  'turn_left',
  'turn_right',
  'continue_straight',
  'nav_stop',
  'wrong_direction',
  'route_changed',
  'journey_completed',
  'obstacle_ahead',
  // Delivery & Shopping
  'order_confirmed',
  'delivery_approaching',
  'delivery_arrived',
  'delivery_delayed',
  'package_ready_for_pickup',
  'order_cancelled',
  // Safety & Emergency
  'danger_ahead',
  'approaching_behind',
  'approaching_left',
  'approaching_right',
  'emergency_alert',
  'fire_warning',
  'security_alert',
  'immediate_stop',
  'all_clear',
  // Communication & Social
  'incoming_call',
  'important_message',
  'urgent_message',
  'missed_call',
  'someone_waiting',
  'meeting_invitation',
  'reply_required',
  'message_received',
  // Time & Scheduling
  'appointment_reminder',
  'meeting_starting_soon',
  'event_starting',
  'break_time',
  'scheduled_event_completed',
  // Health & Fitness
  'workout_started',
  'workout_completed',
  'exercise_reminder',
  'water_reminder',
  'medication_reminder',
  'rest_reminder',
  'fitness_goal_achieved',
  // Finance & Transactions
  'money_received',
  'money_sent',
  'payment_successful',
  'payment_failed',
  'transaction_pending',
  'low_balance_alert',
  // Device & Technology
  'battery_low',
  'device_connected',
  'device_disconnected',
  'charging_completed',
  'network_disconnected',
  'system_error',
  'download_completed',
  // General & Unknown
  'general_info',
  'unknown',
] as const;

export type RichEventId = (typeof RICH_EVENT_IDS)[number];

export type SentenceTense = 'past' | 'present' | 'future' | 'unknown';
export type StatementPolarity = 'affirmative' | 'negative';
export type SentenceType = 'statement' | 'question' | 'instruction' | 'warning' | 'reminder';
export type CertaintyLevel = 'confirmed' | 'probable' | 'uncertain' | 'hypothetical';
export type ConfidenceTier = 'high' | 'medium' | 'low' | 'unknown';

export interface ExtractedTimeReference {
  raw: string | null;
  band: 'immediate' | 'soon' | 'today' | 'future_day' | 'overdue' | 'not_specified';
  label: string;
}

export interface ExtractedSpatialContext {
  direction: 'left' | 'right' | 'straight' | 'front' | 'ahead' | 'behind' | 'none' | 'unknown' | null;
  distance: 'very_near' | 'near' | 'medium' | 'far' | 'unknown' | null;
  distanceLabel: string | null;
  movement: 'approaching' | 'moving_away' | 'stationary' | 'unknown' | null;
  locationLabel: string | null;
}

export interface ExtractedMessageContext {
  normalizedText: string;
  tense: SentenceTense;
  polarity: StatementPolarity;
  sentenceType: SentenceType;
  certainty: CertaintyLevel;
  userIntent: string;
  eventStatusLabel: string;
  timeReference: ExtractedTimeReference;
  spatial: ExtractedSpatialContext;
  suggestedResponse: 'be_aware' | 'stop' | 'move_away' | 'seek_shelter' | null;
  urgencyHint: 'low' | 'normal' | 'high' | 'critical' | null;
  isAmbiguous: boolean;
  hasConflict: boolean;
  conflictReason: string | null;
  secondaryEventHint: string | null;
}

export type ConfigFieldKey =
  | 'taskStatus'
  | 'completionType'
  | 'priority'
  | 'feedbackStyle'
  | 'direction'
  | 'distance'
  | 'movement'
  | 'navigationStatus'
  | 'threatDirection'
  | 'threatLevel'
  | 'alertType'
  | 'suggestedResponse'
  | 'deliveryStatus'
  | 'deliveryLocation'
  | 'timeReference'
  | 'transactionStatus'
  | 'transactionType'
  | 'paymentImportance'
  | 'callType'
  | 'callerImportance'
  | 'notificationStyle'
  | 'scheduleStatus'
  | 'timeRemaining'
  | 'reminderPriority'
  | 'wellnessStatus'
  | 'deviceState'
  | 'severity'
  | 'messageAction';

export type EventConfigValues = Partial<Record<ConfigFieldKey, string>>;

export interface EventConfigOption {
  value: string;
  label: string;
}

export interface EventConfigFieldSpec {
  key: ConfigFieldKey;
  label: string;
  options: readonly EventConfigOption[];
  defaultUnknownValue: string;
  optional?: boolean;
  helperText?: string;
  showWhen?: (values: EventConfigValues, context: ExtractedMessageContext | null) => boolean;
}

export interface EventCategoryMeta {
  id: EventCategoryId;
  label: string;
  hapticCategory: PatternCategory;
  iconName: string;
}

export interface EventDefinition {
  id: RichEventId;
  label: string;
  category: EventCategoryId;
  iconName: string;
  defaultIntent: string;
  defaultStatus: string;
  legacyEventType: EventType;
  baseUrgency: SemanticMeaning['urgency'];
  configGroup:
    | 'task'
    | 'navigation'
    | 'cab'
    | 'safety'
    | 'delivery'
    | 'payment'
    | 'call'
    | 'message'
    | 'scheduling'
    | 'health'
    | 'device'
    | 'general'
    | 'unknown';
  baseConfig: EventConfigValues;
  motifType:
    | 'task_complete'
    | 'task_incomplete'
    | 'task_started'
    | 'task_failed'
    | 'goal'
    | 'nav_left'
    | 'nav_right'
    | 'nav_straight'
    | 'nav_stop'
    | 'nav_uturn'
    | 'nav_reroute'
    | 'nav_arrival'
    | 'cab_arrived'
    | 'cab_approaching'
    | 'cab_delayed'
    | 'delivery_arrived'
    | 'delivery_progress'
    | 'delivery_delayed'
    | 'safety_caution'
    | 'safety_warning'
    | 'safety_emergency'
    | 'safety_clear'
    | 'call_incoming'
    | 'call_missed'
    | 'message_standard'
    | 'message_important'
    | 'reminder_gentle'
    | 'reminder_urgent'
    | 'payment_success'
    | 'payment_failed'
    | 'payment_pending'
    | 'device_info'
    | 'device_warning'
    | 'none';
}

export interface MessageUnderstandingResult {
  originalMessage: string;
  categoryId: EventCategoryId;
  categoryLabel: string;
  eventId: RichEventId;
  eventLabel: string;
  meaningSummary: string;
  userIntent: string;
  eventStatus: string;
  certainty: CertaintyLevel;
  calibratedConfidence: number | null;
  confidenceTier: ConfidenceTier;
  statusBadgeText: string;
  requiresConfirmation: boolean;
  clarificationPrompt: string | null;
  candidateEvents: RichEventId[];
  context: ExtractedMessageContext;
  configValues: EventConfigValues;
  detectedConfigValues: EventConfigValues;
  userEditedFields: ConfigFieldKey[];
  analysisSource: 'hybrid_ai' | 'on_device_context' | 'manual_override';
  pipelineStage:
    | 'message_understood'
    | 'clarification_needed'
    | 'user_confirmed';
}

export interface MappedHapticOutcome {
  playable: boolean;
  blockedReason: string | null;
  hardwareLimitationNote: string | null;
  alternativeSuggestion: string | null;
  semanticSummaryChips: { label: string; value: string }[];
  pattern: import('@/types/haptics').HapticPattern | null;
  pipelineStage:
    | 'generation_blocked'
    | 'pattern_generated'
    | 'pattern_validated';
}
