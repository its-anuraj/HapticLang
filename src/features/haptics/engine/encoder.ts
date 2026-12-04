import { SemanticMeaningSchema } from '@/schemas/semantic';
import {
  CODEBOOK_VERSION,
  HapticPattern,
  HapticSegment,
  PatternCategory,
  SemanticMeaning,
} from '@/types/haptics';
import {
  BASE_EVENT_MOTIFS,
  DIRECTION_LABELS,
  DIRECTION_MOTIFS,
  DISTANCE_LABELS,
  DISTANCE_MOTIFS,
  EVENT_METADATA,
  NAVIGATION_DIRECTION_MOTIFS,
  SLOT_PAUSES,
  toLabeledSegments,
  URGENCY_LABELS,
  URGENCY_MOTIFS,
} from '@/features/haptics/codebook/v1';
import {
  calculateTotalDurationMs,
  formatPulseSequenceText,
  HapticValidationError,
  validatePatternSegments,
} from './validator';

function buildPatternId(semantic: SemanticMeaning): string {
  return `hl_v1_${semantic.eventType}_${semantic.direction}_${semantic.urgency}_${semantic.distance}`;
}

function buildHumanName(semantic: SemanticMeaning): string {
  if (semantic.eventType === 'navigation') {
    if (semantic.direction === 'left') return 'Left Turn';
    if (semantic.direction === 'right') return 'Right Turn';
    if (semantic.direction === 'forward') return 'Go Forward';
    if (semantic.direction === 'backward') return 'Turn Back';
    return 'Navigation Cue';
  }

  if (semantic.eventType === 'warning' && semantic.urgency === 'critical') {
    return 'Emergency Alert';
  }

  if (semantic.eventType === 'notification' && semantic.urgency === 'high') {
    return 'Important Notification';
  }

  const base = EVENT_METADATA[semantic.eventType].label;
  if (semantic.direction !== 'none' && semantic.direction !== 'unknown') {
    return `${base} · ${DIRECTION_LABELS[semantic.direction]}`;
  }
  return base;
}

function buildCategory(semantic: SemanticMeaning): PatternCategory {
  if (
    semantic.eventType === 'warning' &&
    (semantic.urgency === 'critical' || semantic.distance === 'near')
  ) {
    return 'Safety';
  }
  return EVENT_METADATA[semantic.eventType].category;
}

function buildHumanDescription(semantic: SemanticMeaning): string {
  const parts: string[] = [];
  if (semantic.urgency === 'critical') parts.push('Critical');
  else if (semantic.urgency === 'high') parts.push('High-priority');
  else if (semantic.urgency === 'low') parts.push('Gentle');

  parts.push(EVENT_METADATA[semantic.eventType].label.toLowerCase());

  if (semantic.direction !== 'none' && semantic.direction !== 'unknown') {
    parts.push(`from ${DIRECTION_LABELS[semantic.direction].toLowerCase()}`);
  } else if (semantic.direction === 'unknown') {
    parts.push('with unspecified direction');
  }

  if (semantic.distance !== 'unknown') {
    parts.push(`(${DISTANCE_LABELS[semantic.distance].toLowerCase()} range)`);
  }

  const sentence = parts.join(' ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export function getNavigationIconName(semantic: SemanticMeaning): string {
  if (semantic.eventType === 'navigation') {
    if (semantic.direction === 'left') return 'turn-left';
    if (semantic.direction === 'right') return 'turn-right';
    if (semantic.direction === 'forward') return 'straight';
    if (semantic.direction === 'backward') return 'u-turn-left';
  }
  if (semantic.eventType === 'warning' && semantic.urgency === 'critical') {
    return 'shield';
  }
  return EVENT_METADATA[semantic.eventType].iconName;
}

/**
 * Pure deterministic semantic-to-haptic encoder (Codebook v1.0).
 * Accepts validated semantic data (or raw input validated with Zod).
 * Never generates vibrations for invalid or unsupported (`unknown`) event meanings.
 */
export function encodeSemanticMeaning(input: unknown): HapticPattern {
  const parsedResult = SemanticMeaningSchema.safeParse(input);
  if (!parsedResult.success) {
    const issue = parsedResult.error.issues[0]?.message ?? 'Invalid semantic input.';
    throw new HapticValidationError(`Semantic input rejected: ${issue}`, 'INVALID_SEMANTIC_INPUT');
  }

  const semantic = parsedResult.data;

  if (semantic.eventType === 'unknown') {
    return {
      codebookVersion: CODEBOOK_VERSION,
      patternId: 'hl_v1_unsupported',
      name: 'Unsupported Meaning',
      category: 'Notifications',
      description:
        'This message does not map to a supported HapticLang semantic code. Choose a supported Event Type to generate a pattern.',
      pulseSequenceText: 'No vibration generated',
      semantic,
      segments: [],
      totalDurationMs: 0,
      playable: false,
      reason: 'UNSUPPORTED_MEANING',
      isCustom: false,
    };
  }

  const slots: HapticSegment[][] = [];

  // Slot 0: Urgency prefix (normal omitted for concise daily patterns)
  const urgencyTokens = URGENCY_MOTIFS[semantic.urgency];
  if (urgencyTokens.length > 0) {
    slots.push(toLabeledSegments(urgencyTokens));
  }

  // Slot 1: Event signature
  if (semantic.eventType === 'navigation') {
    slots.push(toLabeledSegments(NAVIGATION_DIRECTION_MOTIFS[semantic.direction]));
  } else {
    slots.push(toLabeledSegments(BASE_EVENT_MOTIFS[semantic.eventType]));

    // Slot 2: Direction signature (non-navigation events when direction is not 'none')
    if (semantic.direction !== 'none') {
      slots.push(toLabeledSegments(DIRECTION_MOTIFS[semantic.direction]));
    }
  }

  // Slot 3: Distance signature
  if (semantic.distance !== 'unknown') {
    slots.push(toLabeledSegments(DISTANCE_MOTIFS[semantic.distance]));
  }

  // Join active slots with clear timing boundaries
  const combinedSegments: HapticSegment[] = [];
  const hasUrgency = urgencyTokens.length > 0;
  const hasDirectionSlot =
    semantic.eventType !== 'navigation' && semantic.direction !== 'none';

  slots.forEach((slotSegments, index) => {
    if (index > 0) {
      let boundaryMs: number = SLOT_PAUSES.afterEvent;
      if (hasUrgency && index === 1) {
        boundaryMs = SLOT_PAUSES.afterUrgency;
      } else if (
        (hasUrgency && hasDirectionSlot && index === 3) ||
        (!hasUrgency && hasDirectionSlot && index === 2) ||
        (semantic.eventType === 'navigation' && index === slots.length - 1 && semantic.distance !== 'unknown') ||
        (!hasDirectionSlot && semantic.distance !== 'unknown' && index === slots.length - 1)
      ) {
        boundaryMs = SLOT_PAUSES.afterDirection;
      }

      combinedSegments.push({
        type: 'pause',
        durationMs: boundaryMs,
        amplitude: 0,
        label: 'Pause',
      });
    }
    combinedSegments.push(...slotSegments);
  });

  // Boost urgency on critical patterns
  const adjustedSegments =
    semantic.urgency === 'critical'
      ? combinedSegments.map((seg) =>
          seg.type === 'pulse' ? { ...seg, amplitude: Math.min(255, Math.max(seg.amplitude, 245)) } : seg
        )
      : combinedSegments;

  const validatedSegments = validatePatternSegments(adjustedSegments);
  const totalDurationMs = calculateTotalDurationMs(validatedSegments);

  return {
    codebookVersion: CODEBOOK_VERSION,
    patternId: buildPatternId(semantic),
    name: buildHumanName(semantic),
    category: buildCategory(semantic),
    description: buildHumanDescription(semantic),
    pulseSequenceText: formatPulseSequenceText(validatedSegments),
    semantic,
    segments: validatedSegments,
    totalDurationMs,
    playable: true,
    isCustom: false,
  };
}

export function getPatternTimingSignature(pattern: Pick<HapticPattern, 'segments'>): string {
  return pattern.segments.map((s) => `${s.type}:${s.durationMs}`).join('|');
}
