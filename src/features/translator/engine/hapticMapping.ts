import {
  DIRECTION_MOTIFS,
  DISTANCE_MOTIFS,
  NAVIGATION_DIRECTION_MOTIFS,
  SLOT_PAUSES,
  toLabeledSegments,
  URGENCY_MOTIFS,
} from '@/features/haptics/codebook/v1';
import {
  calculateTotalDurationMs,
  formatPulseSequenceText,
  validatePatternSegments,
} from '@/features/haptics/engine/validator';
import {
  CODEBOOK_VERSION,
  DeviceHapticCapabilities,
  HapticPattern,
  HapticSegment,
  SemanticMeaning,
} from '@/types/haptics';
import {
  EVENT_CATEGORY_META,
  getEventDefinition,
  getEventFieldsForSchema,
} from './eventRegistry';
import {
  EventConfigValues,
  EventDefinition,
  MappedHapticOutcome,
  MessageUnderstandingResult,
} from '@/features/translator/types';

function pulse(durationMs: number, amplitude = 200): HapticSegment {
  return {
    type: 'pulse',
    durationMs: Math.max(40, Math.min(1500, Math.round(durationMs))),
    amplitude: Math.max(1, Math.min(255, Math.round(amplitude))),
    label: durationMs <= 85 ? 'Tick' : durationMs <= 165 ? 'Short' : durationMs <= 275 ? 'Medium' : 'Long',
  };
}

function pause(durationMs: number): HapticSegment {
  return {
    type: 'pause',
    durationMs: Math.max(40, Math.min(2000, Math.round(durationMs))),
    amplitude: 0,
    label: 'Pause',
  };
}

function resolveMotifSegments(
  motifType: EventDefinition['motifType'],
  config: EventConfigValues
): HapticSegment[] {
  // Status overrides ensure event-specific dropdown selections affect the waveform directly
  const effectiveStatus =
    config.taskStatus ??
    config.deliveryStatus ??
    config.transactionStatus ??
    config.scheduleStatus ??
    config.wellnessStatus ??
    config.deviceState ??
    config.callType;

  if (effectiveStatus === 'failed' || effectiveStatus === 'error' || effectiveStatus === 'overdue') {
    return [pulse(280, 235), pause(90), pulse(150, 215), pause(90), pulse(110, 195)];
  }
  if (effectiveStatus === 'pending' || effectiveStatus === 'cancelled' || effectiveStatus === 'delayed') {
    return [pulse(140, 155), pause(210), pulse(140, 145)];
  }
  if (effectiveStatus === 'partially_completed' || config.completionType === 'completed_with_issues') {
    return [pulse(260, 195), pause(120), pulse(95, 165), pause(80), pulse(95, 165)];
  }
  if (config.alertType === 'all_clear' || motifType === 'safety_clear') {
    return [pulse(120, 130), pause(110), pulse(320, 160)];
  }

  switch (motifType) {
    case 'task_complete':
      return [pulse(120, 165), pause(85), pulse(340, 220)];
    case 'task_incomplete':
      return [pulse(140, 155), pause(200), pulse(140, 145)];
    case 'task_started':
      return [pulse(110, 165), pause(90), pulse(160, 195)];
    case 'task_failed':
      return [pulse(270, 235), pause(90), pulse(140, 200)];
    case 'goal':
      return [pulse(110, 165), pause(80), pulse(160, 195), pause(80), pulse(360, 235)];
    case 'nav_left':
      return toLabeledSegments(NAVIGATION_DIRECTION_MOTIFS.left);
    case 'nav_right':
      return toLabeledSegments(NAVIGATION_DIRECTION_MOTIFS.right);
    case 'nav_straight':
      return toLabeledSegments(NAVIGATION_DIRECTION_MOTIFS.forward);
    case 'nav_uturn':
      return toLabeledSegments(NAVIGATION_DIRECTION_MOTIFS.backward);
    case 'nav_reroute':
      return [pulse(160, 200), pause(85), pulse(240, 215), pause(85), pulse(160, 200)];
    case 'nav_stop':
      return [pulse(420, 250), pause(110), pulse(420, 250)];
    case 'nav_arrival':
      return [pulse(130, 180), pause(95), pulse(230, 205), pause(95), pulse(320, 225)];
    case 'cab_arrived':
      return [pulse(130, 190), pause(90), pulse(340, 225), pause(90), pulse(130, 190)];
    case 'cab_approaching':
      return [pulse(120, 165), pause(130), pulse(180, 185)];
    case 'cab_delayed':
      return [pulse(190, 160), pause(220), pulse(130, 145)];
    case 'delivery_arrived':
      return [pulse(230, 195), pause(95), pulse(230, 205)];
    case 'delivery_progress':
      return [pulse(140, 170), pause(110), pulse(190, 185)];
    case 'delivery_delayed':
      return [pulse(160, 155), pause(220), pulse(120, 140)];
    case 'safety_caution':
      return [pulse(160, 210), pause(95), pulse(160, 210)];
    case 'safety_warning':
      return [pulse(130, 235), pause(75), pulse(130, 235), pause(75), pulse(130, 235)];
    case 'safety_emergency':
      return [pulse(120, 255), pause(65), pulse(120, 255), pause(65), pulse(280, 255)];
    case 'call_incoming':
      return [pulse(280, 225), pause(100), pulse(280, 225), pause(240), pulse(280, 225)];
    case 'call_missed':
      return [pulse(120, 145), pause(160), pulse(95, 130)];
    case 'message_standard':
      return [pulse(165, 180), pause(115), pulse(210, 195)];
    case 'message_important':
      return [pulse(105, 220), pause(75), pulse(220, 230), pause(75), pulse(220, 230)];
    case 'reminder_gentle':
      return [pulse(140, 155), pause(130), pulse(190, 175)];
    case 'reminder_urgent':
      return [pulse(140, 200), pause(100), pulse(140, 200), pause(100), pulse(260, 220)];
    case 'payment_success':
      return [pulse(110, 155), pause(85), pulse(165, 190), pause(85), pulse(300, 225)];
    case 'payment_failed':
      return [pulse(290, 235), pause(90), pulse(150, 215), pause(90), pulse(110, 195)];
    case 'payment_pending':
      return [pulse(135, 155), pause(190), pulse(135, 155)];
    case 'device_info':
      return [pulse(100, 160), pause(90), pulse(180, 185)];
    case 'device_warning':
      return [pulse(190, 215), pause(100), pulse(110, 195), pause(100), pulse(110, 195)];
    default:
      return [];
  }
}

function resolveUrgencyForMapping(
  understanding: MessageUnderstandingResult,
  config: EventConfigValues,
  baseUrgency: SemanticMeaning['urgency']
): SemanticMeaning['urgency'] {
  if (config.alertType === 'emergency' || config.threatLevel === 'critical') return 'critical';
  if (config.alertType === 'all_clear') return 'low';
  if (
    config.priority === 'high' ||
    config.priority === 'urgent' ||
    config.threatLevel === 'high' ||
    config.callerImportance === 'urgent' ||
    config.reminderPriority === 'urgent' ||
    config.severity === 'error'
  ) {
    return 'high';
  }
  if (
    config.priority === 'important' ||
    config.paymentImportance === 'important' ||
    config.callerImportance === 'important' ||
    config.reminderPriority === 'important' ||
    config.severity === 'warning' ||
    config.feedbackStyle === 'warning' ||
    config.feedbackStyle === 'error' ||
    config.feedbackStyle === 'distinctive' ||
    config.notificationStyle === 'distinctive' ||
    config.messageAction === 'reply_required'
  ) {
    return 'high';
  }
  if (
    config.priority === 'low' ||
    config.reminderPriority === 'low' ||
    config.feedbackStyle === 'subtle' ||
    config.notificationStyle === 'subtle'
  ) {
    return 'low';
  }
  if (understanding.certainty === 'uncertain') {
    return 'low';
  }
  return baseUrgency;
}

function resolveSpatialModulation(
  config: EventConfigValues,
  isNavigation: boolean
): {
  legacyDirection: SemanticMeaning['direction'];
  legacyDistance: SemanticMeaning['distance'];
  extraSegments: HapticSegment[];
  hasSpatialCue: boolean;
} {
  const dirVal = config.threatDirection ?? config.direction;
  const distVal = config.distance;

  let legacyDirection: SemanticMeaning['direction'] = 'none';
  if (dirVal === 'left') legacyDirection = 'left';
  else if (dirVal === 'right') legacyDirection = 'right';
  else if (dirVal === 'straight' || dirVal === 'ahead' || dirVal === 'front')
    legacyDirection = 'forward';
  else if (dirVal === 'behind') legacyDirection = 'backward';
  else if (dirVal === 'unknown') legacyDirection = isNavigation ? 'unknown' : 'none';

  let legacyDistance: SemanticMeaning['distance'] = 'unknown';
  if (distVal === 'very_near' || distVal === 'near') legacyDistance = 'near';
  else if (distVal === 'medium') legacyDistance = 'medium';
  else if (distVal === 'far') legacyDistance = 'far';

  const extraSegments: HapticSegment[] = [];
  let hasSpatialCue = false;

  if (!isNavigation && legacyDirection !== 'none' && legacyDirection !== 'unknown') {
    hasSpatialCue = true;
    extraSegments.push(pause(SLOT_PAUSES.afterEvent));
    extraSegments.push(...toLabeledSegments(DIRECTION_MOTIFS[legacyDirection]));
  } else if (isNavigation && legacyDirection !== 'none' && legacyDirection !== 'unknown') {
    hasSpatialCue = true;
  }

  if (legacyDistance !== 'unknown') {
    extraSegments.push(pause(SLOT_PAUSES.afterDirection));
    extraSegments.push(...toLabeledSegments(DISTANCE_MOTIFS[legacyDistance]));
  }

  // Distinct delivery location cue (e.g. door vs reception) so dropdown selection alters pattern
  if (config.deliveryLocation === 'door') {
    extraSegments.push(pause(160), pulse(110, 210), pause(80), pulse(110, 210));
  } else if (config.deliveryLocation === 'reception') {
    extraSegments.push(pause(180), pulse(200, 175));
  }

  return { legacyDirection, legacyDistance, extraSegments, hasSpatialCue };
}

/**
 * Generates and validates an event-specific HapticPattern from the complete
 * MessageUnderstandingResult + user configuration edits + device hardware capabilities.
 * Blocks misleading vibration generation when meaning remains uncertain or unconfirmed.
 */
export function mapUnderstandingToHapticOutcome(
  understanding: MessageUnderstandingResult,
  options?: {
    userConfirmed?: boolean;
    capabilities?: DeviceHapticCapabilities | null;
  }
): MappedHapticOutcome {
  const userConfirmed = Boolean(
    options?.userConfirmed ||
      understanding.pipelineStage === 'user_confirmed' ||
      understanding.analysisSource === 'manual_override'
  );
  const caps = options?.capabilities ?? null;
  const defItem = getEventDefinition(understanding.eventId);
  const catMeta = EVENT_CATEGORY_META[defItem.category];
  const config = understanding.configValues;

  // Build concise, strictly relevant summary chips for UI & Result screen
  const visibleFields = getEventFieldsForSchema(
    understanding.eventId,
    config,
    understanding.context
  );
  const semanticSummaryChips = visibleFields
    .map((field) => {
      const selected = config[field.key];
      const opt = field.options.find((o) => o.value === selected);
      if (!opt) return null;
      return { label: field.label, value: opt.label };
    })
    .filter((item): item is { label: string; value: string } => item !== null)
    .slice(0, 4);

  // Guard 1: Unknown or unclarified ambiguous/question/hypothetical input cannot blindly vibrate
  if (
    understanding.eventId === 'unknown' ||
    ((understanding.confidenceTier === 'low' ||
      understanding.context.sentenceType === 'question' ||
      understanding.context.certainty === 'hypothetical') &&
      !userConfirmed)
  ) {
    return {
      playable: false,
      blockedReason:
        understanding.clarificationPrompt ??
        'Please confirm or select a specific event above before generating a vibration.',
      hardwareLimitationNote: null,
      alternativeSuggestion:
        'Select one of the suggested interpretations or pick an Event Type manually first.',
      semanticSummaryChips,
      pattern: null,
      pipelineStage: 'generation_blocked',
    };
  }

  const urgency = resolveUrgencyForMapping(understanding, config, defItem.baseUrgency);
  const baseMotif = resolveMotifSegments(defItem.motifType, config);
  if (baseMotif.length === 0) {
    return {
      playable: false,
      blockedReason: 'Selected event has no deterministic tactile motif configured.',
      hardwareLimitationNote: null,
      alternativeSuggestion: 'Choose a specific event or create a custom pulse sequence.',
      semanticSummaryChips,
      pattern: null,
      pipelineStage: 'generation_blocked',
    };
  }

  const isNavTurn =
    defItem.id === 'turn_left' ||
    defItem.id === 'turn_right' ||
    defItem.id === 'continue_straight' ||
    defItem.id === 'wrong_direction';

  const { legacyDirection, legacyDistance, extraSegments, hasSpatialCue } =
    resolveSpatialModulation(config, isNavTurn);

  // Build full composable segment sequence
  const segments: HapticSegment[] = [];

  if (urgency === 'high' || urgency === 'critical' || urgency === 'low') {
    const prefix = toLabeledSegments(URGENCY_MOTIFS[urgency]);
    if (prefix.length > 0) {
      segments.push(...prefix, pause(SLOT_PAUSES.afterUrgency));
    }
  }

  // If directional navigation and user changed direction dropdown manually, honor chosen direction
  let mainMotif = baseMotif;
  if (isNavTurn && legacyDirection !== 'none' && legacyDirection !== 'unknown') {
    mainMotif = toLabeledSegments(NAVIGATION_DIRECTION_MOTIFS[legacyDirection]);
  }
  segments.push(...mainMotif);

  if (extraSegments.length > 0) {
    segments.push(...extraSegments);
  }

  // Feedback style intensity adjustment
  const intensityStyledSegments = segments.map((seg) => {
    if (seg.type !== 'pulse') return seg;
    if (urgency === 'critical') {
      return { ...seg, amplitude: Math.min(255, Math.max(seg.amplitude, 245)) };
    }
    if (config.feedbackStyle === 'subtle' || config.notificationStyle === 'subtle') {
      return { ...seg, amplitude: Math.max(80, Math.round(seg.amplitude * 0.78)) };
    }
    if (config.feedbackStyle === 'distinctive' || config.notificationStyle === 'distinctive') {
      return { ...seg, amplitude: Math.min(255, Math.round(seg.amplitude * 1.12)) };
    }
    return seg;
  });

  // Bound total duration within 10s schema ceiling cleanly by trimming optional extra tails if ever needed
  const trimmed =
    calculateTotalDurationMs(intensityStyledSegments) <= 10_000
      ? intensityStyledSegments
      : intensityStyledSegments.slice(0, Math.max(3, intensityStyledSegments.length - 4));

  const validatedSegments = validatePatternSegments(trimmed);
  const totalDurationMs = calculateTotalDurationMs(validatedSegments);

  // Honest capability & limitation checks
  const limitations: string[] = [];
  let alternativeSuggestion: string | null = null;

  if (caps && !caps.hasVibrator) {
    limitations.push('No physical vibration motor detected on this device.');
    alternativeSuggestion =
      'Review the visual Pulse Timeline below or test on a physical Android phone.';
  } else {
    if (hasSpatialCue) {
      limitations.push(
        'This single-motor device encodes direction via asymmetric pulse timing rather than physical left/right speakers.'
      );
    }
    if (caps && !caps.hasAmplitudeControl) {
      limitations.push(
        'Device motor lacks amplitude intensity control; urgency uses pulse timing and rhythm only.'
      );
    }
  }

  const compatibilitySemantic: SemanticMeaning = {
    eventType: defItem.legacyEventType,
    direction: legacyDirection,
    urgency,
    distance: legacyDistance,
  };

  const configSignature = visibleFields
    .map((f) => `${f.key}=${config[f.key] ?? 'u'}`)
    .join('_');

  const pattern: HapticPattern = {
    codebookVersion: CODEBOOK_VERSION,
    patternId: `hl_ctx_${defItem.id}_${configSignature}`.slice(0, 90),
    name: defItem.label,
    category: catMeta.hapticCategory,
    description: `${understanding.meaningSummary} (${understanding.eventStatus})`,
    pulseSequenceText: formatPulseSequenceText(validatedSegments),
    semantic: compatibilitySemantic,
    segments: validatedSegments,
    totalDurationMs,
    playable: true,
    isCustom: false,
  };

  return {
    playable: true,
    blockedReason: null,
    hardwareLimitationNote: limitations.length > 0 ? limitations.join(' ') : null,
    alternativeSuggestion,
    semanticSummaryChips,
    pattern,
    pipelineStage: 'pattern_validated',
  };
}
