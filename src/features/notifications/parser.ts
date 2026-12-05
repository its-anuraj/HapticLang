import { composeNavigationSignal } from '@/features/haptics/engine/hapticEngine';
import {
  NavigationActionId,
  NavigationTimingBand,
  ParsedNavigationInstruction,
  ParsedNavigationInstructionSchema,
} from '@/schemas/notification';
import { HapticEnginePattern } from '@/types/haptics';

const STALE_POST_AGE_MS = 60_000;
const REROUTING_COOLDOWN_MS = 12_000;
const IMMEDIATE_REPEAT_COOLDOWN_MS = 8_000;

export function normalizeParserText(input: string): string {
  return input
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatDistanceLabel(value: number, unitRaw: string): string {
  const unit = unitRaw.toLowerCase();
  const formattedVal = Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
  if (unit.startsWith('km') || unit.startsWith('kilomet')) return `${formattedVal} km`;
  if (unit.startsWith('mi')) return `${formattedVal} mi`;
  if (unit.startsWith('f')) return `${formattedVal} ft`;
  return `${formattedVal} m`;
}

function extractDistanceInfo(textLower: string): {
  distanceMeters: number | null;
  distanceLabel: string | null;
  isImmediatePhrase: boolean;
  isUpcomingPhrase: boolean;
} {
  const isImmediatePhrase = /\b(right now|immediately|at once|right here|now)\b/.test(textLower);
  const isUpcomingPhrase = /\b(upcoming|ahead|soon|next turn|in a moment|approaching)\b/.test(
    textLower
  );

  const match = textLower.match(
    /(\d+(?:[.,]\d+)?)\s*(kilometers?|kilometres?|km|meters?|metres?|m|miles?|mi|feet|foot|ft)\b/i
  );

  if (!match) {
    return {
      distanceMeters: null,
      distanceLabel: isImmediatePhrase ? 'now' : null,
      isImmediatePhrase,
      isUpcomingPhrase,
    };
  }

  const numericValue = Number.parseFloat(match[1].replace(',', '.'));
  const unitRaw = match[2].toLowerCase();
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return {
      distanceMeters: null,
      distanceLabel: isImmediatePhrase ? 'now' : null,
      isImmediatePhrase,
      isUpcomingPhrase,
    };
  }

  let meters = numericValue;
  if (unitRaw.startsWith('km') || unitRaw.startsWith('kilomet')) {
    meters = numericValue * 1000;
  } else if (unitRaw.startsWith('mi')) {
    meters = numericValue * 1609.34;
  } else if (unitRaw.startsWith('f')) {
    meters = numericValue * 0.3048;
  }

  return {
    distanceMeters: Math.round(meters * 10) / 10,
    distanceLabel: formatDistanceLabel(numericValue, unitRaw),
    isImmediatePhrase,
    isUpcomingPhrase,
  };
}

function deriveTimingBand(info: ReturnType<typeof extractDistanceInfo>): {
  timingBand: NavigationTimingBand;
  recommendedTtlMs: number;
} {
  if (
    info.isImmediatePhrase ||
    (info.distanceMeters !== null && info.distanceMeters <= 60)
  ) {
    return { timingBand: 'immediate', recommendedTtlMs: 15_000 };
  }
  if (info.distanceMeters !== null && info.distanceMeters <= 650) {
    return { timingBand: 'upcoming', recommendedTtlMs: 30_000 };
  }
  if (info.distanceMeters !== null && info.distanceMeters > 650) {
    return { timingBand: 'far', recommendedTtlMs: 45_000 };
  }
  if (info.isUpcomingPhrase) {
    return { timingBand: 'upcoming', recommendedTtlMs: 30_000 };
  }
  return { timingBand: 'none', recommendedTtlMs: 25_000 };
}

function detectNegation(textLower: string): boolean {
  // Explicit route termination is a terminal state, not a negated direction command.
  const isRouteCancelled =
    /\b(navigation|route|trip|guidance)\s+(ended|stopped|cancelled|canceled)\b/.test(textLower) ||
    /\bexit navigation\b/.test(textLower);
  if (isRouteCancelled) return false;

  return /\b(do not|don't|dont|never|avoid|should not|shouldn't|not to|no left turn|no right turn|no u[- ]?turn|cancel(?:led|ed)? turn|skip turn(?:ing)?|ignore turn(?:ing)?)\b/.test(
    textLower
  );
}

/**
 * Strips temporal uses of "right" ("right now", "right away", "right here", "right ahead")
 * while keeping explicit directional maneuvers ("turn right now", "keep right ahead") intact.
 */
const DIRECTIONAL_RIGHT_PREFIXES = new Set([
  'turn',
  'sharp',
  'slight',
  'keep',
  'stay',
  'bear',
  'merge',
  'go',
  'head',
  'exit',
  'take',
  'next',
  'the',
]);

function sanitizeTemporalRightPhrases(textLower: string): string {
  return textLower.replace(
    /(\b[a-z]+\s+)?\bright\s+(now|away|here|ahead|before|after)\b/g,
    (fullMatch, prefix: string | undefined, temporalWord: string) => {
      const prevWord = prefix?.trim().toLowerCase();
      if (prevWord && DIRECTIONAL_RIGHT_PREFIXES.has(prevWord)) {
        return fullMatch;
      }
      return `${prefix ?? ''}${temporalWord}`;
    }
  );
}

function detectConflictingOrUncertainDirections(sanitizedLower: string): boolean {
  if (/\b(maybe|perhaps|possibly|might|unclear|unsure|wait no|actually no)\b/.test(sanitizedLower)) {
    return true;
  }

  if (/\b(left or right|right or left|turn left or|turn right or|keep left or|keep right or)\b/.test(sanitizedLower)) {
    return true;
  }

  const hasLeftCue =
    /\b(turn|sharp|slight|keep|stay|bear|merge|take(?:\s+the)?(?:\s+next)?|exit|go|head)\s+left\b/.test(
      sanitizedLower
    ) || /^left\b/.test(sanitizedLower);
  const hasRightCue =
    /\b(turn|sharp|slight|keep|stay|bear|merge|take(?:\s+the)?(?:\s+next)?|exit|go|head)\s+right\b/.test(
      sanitizedLower
    ) || /^right\b/.test(sanitizedLower);
  const hasStraightCue =
    /\b(continue|go|head|keep|proceed)\s+straight\b|\bstraight ahead\b/.test(sanitizedLower);
  const hasUTurnCue = /\b(u[- ]?turn|turn around|head back)\b/.test(sanitizedLower);

  const distinctFamilies = [hasLeftCue, hasRightCue, hasStraightCue, hasUTurnCue].filter(
    Boolean
  ).length;

  return distinctFamilies > 1;
}

function stripBusOrTrainStopNouns(textLower: string): string {
  return textLower.replace(/\b(bus|train|metro|tram|subway|next|first|last|pit)\s+stop\b/g, '');
}

/**
 * Pure deterministic, AI-free navigation parser (Phase 3).
 * Never emits directional cues on negations, ambiguity, or low confidence.
 */
export function parseNavigationInstruction(rawInput: string): ParsedNavigationInstruction {
  const normalizedText = normalizeParserText(rawInput);
  if (!normalizedText) {
    return ParsedNavigationInstructionSchema.parse({
      isNavigationCue: false,
      negated: false,
      ambiguous: false,
      requiresFallback: false,
      action: null,
      timingBand: 'none',
      distanceMeters: null,
      distanceLabel: null,
      confidence: 0,
      reason: 'Empty instruction text.',
      normalizedText: '',
      recommendedTtlMs: 25_000,
    });
  }

  const lower = normalizedText.toLowerCase();
  const distanceInfo = extractDistanceInfo(lower);
  const { timingBand, recommendedTtlMs } = deriveTimingBand(distanceInfo);

  // 1. Negation check comes FIRST — safety invariant: NEVER vibrate a negated turn
  if (detectNegation(lower)) {
    return ParsedNavigationInstructionSchema.parse({
      isNavigationCue: true,
      negated: true,
      ambiguous: false,
      requiresFallback: true,
      action: null,
      timingBand,
      distanceMeters: distanceInfo.distanceMeters,
      distanceLabel: distanceInfo.distanceLabel,
      confidence: 0.94,
      reason: 'Negation detected; directional vibration withheld for safety.',
      normalizedText,
      recommendedTtlMs: 15_000,
    });
  }

  // 2. Terminal and rerouting states
  if (/\b(you have arrived|arrived at|destination reached|you reached your destination)\b/.test(lower)) {
    return ParsedNavigationInstructionSchema.parse({
      isNavigationCue: true,
      negated: false,
      ambiguous: false,
      requiresFallback: false,
      action: 'ARRIVAL',
      timingBand: 'none',
      distanceMeters: distanceInfo.distanceMeters,
      distanceLabel: distanceInfo.distanceLabel,
      confidence: 0.95,
      reason: 'Destination arrival detected.',
      normalizedText,
      recommendedTtlMs: 20_000,
    });
  }

  if (
    /\b(navigation ended|navigation stopped|exit navigation|route cancelled|route canceled|trip ended|guidance stopped)\b/.test(
      lower
    )
  ) {
    return ParsedNavigationInstructionSchema.parse({
      isNavigationCue: true,
      negated: false,
      ambiguous: false,
      requiresFallback: false,
      action: 'NAV_CANCELLED',
      timingBand: 'none',
      distanceMeters: null,
      distanceLabel: null,
      confidence: 0.94,
      reason: 'Navigation session cancelled or ended.',
      normalizedText,
      recommendedTtlMs: 15_000,
    });
  }

  if (/\b(rerouting|recalculating|finding (?:a )?new route|searching for (?:a )?new route)\b/.test(lower)) {
    return ParsedNavigationInstructionSchema.parse({
      isNavigationCue: true,
      negated: false,
      ambiguous: false,
      requiresFallback: false,
      action: 'REROUTING',
      timingBand: 'none',
      distanceMeters: null,
      distanceLabel: null,
      confidence: 0.92,
      reason: 'Route recalculation detected.',
      normalizedText,
      recommendedTtlMs: 20_000,
    });
  }

  const sanitized = sanitizeTemporalRightPhrases(lower);
  const wordCount = normalizedText.split(' ').length;

  // 3. Reject conflicting multi-direction or uncertain instructions
  if (detectConflictingOrUncertainDirections(sanitized)) {
    return ParsedNavigationInstructionSchema.parse({
      isNavigationCue: true,
      negated: false,
      ambiguous: true,
      requiresFallback: true,
      action: null,
      timingBand,
      distanceMeters: distanceInfo.distanceMeters,
      distanceLabel: distanceInfo.distanceLabel,
      confidence: 0.35,
      reason: 'Conflicting or ambiguous navigation cues; using spoken/visual fallback instead.',
      normalizedText,
      recommendedTtlMs: 15_000,
    });
  }

  let matchedAction: NavigationActionId | null = null;
  let confidence = 0.91;

  // 4. Stop / hazard cues (ignore transit nouns like "bus stop")
  const stopScan = stripBusOrTrainStopNouns(sanitized);
  if (
    /\b(stop now|full stop|emergency stop|please stop|stop ahead|halt|stop sign ahead|red light ahead|railroad crossing)\b/.test(
      stopScan
    ) ||
    /^(stop|halt)[!.]?$/.test(stopScan)
  ) {
    matchedAction = 'STOP';
    confidence = 0.94;
  } else if (
    /\b(keep left|stay left|bear left|take (?:the )?left lanes?|use (?:the )?left lanes?|merge left|slight left)\b/.test(
      sanitized
    )
  ) {
    matchedAction = 'KEEP_LEFT';
    confidence = 0.9;
  } else if (
    /\b(keep right|stay right|bear right|take (?:the )?right lanes?|use (?:the )?right lanes?|merge right|slight right)\b/.test(
      sanitized
    )
  ) {
    matchedAction = 'KEEP_RIGHT';
    confidence = 0.9;
  } else if (/\b(make (?:a )?u[- ]?turn|u[- ]?turn|turn around|head back|reverse direction)\b/.test(sanitized)) {
    matchedAction = 'TURN_AROUND';
    confidence = 0.93;
  } else if (
    /\b(turn left|sharp left|take (?:the )?(?:next )?left|go left|head left|exit left|take left exit)\b/.test(
      sanitized
    ) ||
    (wordCount <= 5 && /\bleft\b/.test(sanitized))
  ) {
    matchedAction = 'LEFT';
    confidence = wordCount <= 5 && !/\b(turn|sharp|take|exit)\b/.test(sanitized) ? 0.82 : 0.93;
  } else if (
    /\b(turn right|sharp right|take (?:the )?(?:next )?right|go right|head right|exit right|take right exit)\b/.test(
      sanitized
    ) ||
    (wordCount <= 5 && /\bright\b/.test(sanitized))
  ) {
    matchedAction = 'RIGHT';
    confidence = wordCount <= 5 && !/\b(turn|sharp|take|exit)\b/.test(sanitized) ? 0.82 : 0.93;
  } else if (
    /\b(continue straight|go straight|head straight|keep straight|straight ahead|proceed straight|follow (?:the )?road)\b/.test(
      sanitized
    ) ||
    (wordCount <= 5 && /\bstraight\b/.test(sanitized))
  ) {
    matchedAction = 'STRAIGHT';
    confidence = wordCount <= 5 && !/\b(continue|go|head|keep|proceed)\b/.test(sanitized) ? 0.82 : 0.91;
  }

  if (!matchedAction) {
    const looksNavigationRelated =
      /\b(route|street|avenue|boulevard|highway|exit|roundabout|fork|intersection|meters?|km|miles?|feet)\b/.test(
        sanitized
      ) || distanceInfo.distanceMeters !== null;

    return ParsedNavigationInstructionSchema.parse({
      isNavigationCue: looksNavigationRelated,
      negated: false,
      ambiguous: looksNavigationRelated,
      requiresFallback: looksNavigationRelated,
      action: null,
      timingBand,
      distanceMeters: distanceInfo.distanceMeters,
      distanceLabel: distanceInfo.distanceLabel,
      confidence: looksNavigationRelated ? 0.42 : 0.1,
      reason: looksNavigationRelated
        ? 'Navigation phrase did not match an unambiguous action; falling back to text/speech.'
        : 'Not a recognized navigation cue.',
      normalizedText,
      recommendedTtlMs: 20_000,
    });
  }

  return ParsedNavigationInstructionSchema.parse({
    isNavigationCue: true,
    negated: false,
    ambiguous: false,
    requiresFallback: false,
    action: matchedAction,
    timingBand: matchedAction === 'STOP' ? 'immediate' : timingBand,
    distanceMeters: distanceInfo.distanceMeters,
    distanceLabel:
      matchedAction === 'STOP' && !distanceInfo.distanceLabel ? 'now' : distanceInfo.distanceLabel,
    confidence,
    reason: `Deterministic navigation match: ${matchedAction}${
      timingBand !== 'none' ? ` (${timingBand})` : ''
    }.`,
    normalizedText,
    recommendedTtlMs: matchedAction === 'STOP' ? 12_000 : recommendedTtlMs,
  });
}

export interface ActiveNavigationState {
  action: NavigationActionId;
  timingBand: NavigationTimingBand;
  distanceMeters: number | null;
  postTimeMs: number;
  processedAtMs: number;
  expiresAtMs: number;
}

export type NavigationSequenceDecision =
  | {
      decision: 'emit';
      pattern: HapticEnginePattern;
      parsed: ParsedNavigationInstruction;
      shouldCancelActivePlayback: boolean;
      reason: string;
    }
  | {
      decision: 'fallback_abort';
      parsed: ParsedNavigationInstruction;
      shouldCancelActivePlayback: boolean;
      reason: string;
    }
  | {
      decision: 'suppress_stale' | 'suppress_out_of_order' | 'suppress_duplicate' | 'ignore';
      parsed: ParsedNavigationInstruction;
      shouldCancelActivePlayback: boolean;
      reason: string;
    };

const TIMING_URGENCY_RANK: Record<NavigationTimingBand, number> = {
  none: 0,
  far: 1,
  upcoming: 2,
  immediate: 3,
};

/**
 * Tracks active turn-by-turn state across continuous Maps updates so stale/out-of-order
 * instructions and repetitive minor distance ticks (200 m -> 190 m -> 180 m) are suppressed
 * while urgency escalations (200 m -> 40 m / now) trigger fresh tactile cues immediately.
 */
export class NavigationStateTracker {
  private activeState: ActiveNavigationState | null = null;

  reset(): void {
    this.activeState = null;
  }

  getActiveState(): ActiveNavigationState | null {
    return this.activeState;
  }

  evaluate(
    parsed: ParsedNavigationInstruction,
    options: { postTimeMs?: number; nowMs?: number } = {}
  ): NavigationSequenceDecision {
    const nowMs = options.nowMs ?? Date.now();
    const postTimeMs = options.postTimeMs ?? nowMs;

    if (!parsed.isNavigationCue) {
      return {
        decision: 'ignore',
        parsed,
        shouldCancelActivePlayback: false,
        reason: 'Not a navigation event.',
      };
    }

    if (postTimeMs > 0 && nowMs - postTimeMs > STALE_POST_AGE_MS) {
      return {
        decision: 'suppress_stale',
        parsed,
        shouldCancelActivePlayback: false,
        reason: 'Navigation update expired past 60s age threshold.',
      };
    }

    if (
      this.activeState &&
      postTimeMs > 0 &&
      this.activeState.postTimeMs > 0 &&
      postTimeMs < this.activeState.postTimeMs
    ) {
      return {
        decision: 'suppress_out_of_order',
        parsed,
        shouldCancelActivePlayback: false,
        reason: 'Ignored older navigation timestamp than currently active step.',
      };
    }

    // Safety abort on negation or uncertain direction
    if (parsed.requiresFallback || !parsed.action) {
      const hadActiveDirectional =
        this.activeState !== null && nowMs < this.activeState.expiresAtMs;
      if (parsed.negated) {
        this.activeState = null;
      }
      return {
        decision: 'fallback_abort',
        parsed,
        shouldCancelActivePlayback: parsed.negated && hadActiveDirectional,
        reason: parsed.reason,
      };
    }

    // Terminal events close route cleanly
    if (parsed.action === 'ARRIVAL' || parsed.action === 'NAV_CANCELLED') {
      const shouldStop = parsed.action === 'NAV_CANCELLED';
      this.activeState = null;
      return {
        decision: 'emit',
        pattern: composeNavigationSignal({
          action: parsed.action,
          timingBand: 'none',
          distanceLabel: parsed.distanceLabel ?? undefined,
        }),
        parsed,
        shouldCancelActivePlayback: shouldStop,
        reason: parsed.reason,
      };
    }

    // Suppress repetitive ticks unless escalated closer or cooldown expired
    if (this.activeState && nowMs < this.activeState.expiresAtMs) {
      const elapsed = nowMs - this.activeState.processedAtMs;
      if (parsed.action === 'REROUTING' && this.activeState.action === 'REROUTING') {
        if (elapsed < REROUTING_COOLDOWN_MS) {
          return {
            decision: 'suppress_duplicate',
            parsed,
            shouldCancelActivePlayback: false,
            reason: 'Suppressed repeated rerouting notification during cooldown.',
          };
        }
      } else if (parsed.action === this.activeState.action) {
        const prevRank = TIMING_URGENCY_RANK[this.activeState.timingBand];
        const nextRank = TIMING_URGENCY_RANK[parsed.timingBand];
        const escalated = nextRank > prevRank;

        const significantFarStep =
          parsed.timingBand === 'far' &&
          this.activeState.distanceMeters !== null &&
          parsed.distanceMeters !== null &&
          this.activeState.distanceMeters - parsed.distanceMeters >= 400;

        const repeatImmediateReady =
          parsed.timingBand === 'immediate' && elapsed >= IMMEDIATE_REPEAT_COOLDOWN_MS;

        if (!escalated && !significantFarStep && !repeatImmediateReady) {
          return {
            decision: 'suppress_duplicate',
            parsed,
            shouldCancelActivePlayback: false,
            reason: 'Ongoing identical navigation step within hysteresis threshold.',
          };
        }
      }
    }

    const pattern = composeNavigationSignal({
      action: parsed.action,
      timingBand: parsed.timingBand,
      distanceLabel: parsed.distanceLabel ?? undefined,
    });

    this.activeState = {
      action: parsed.action,
      timingBand: parsed.timingBand,
      distanceMeters: parsed.distanceMeters,
      postTimeMs,
      processedAtMs: nowMs,
      expiresAtMs: nowMs + parsed.recommendedTtlMs,
    };

    return {
      decision: 'emit',
      pattern,
      parsed,
      shouldCancelActivePlayback: false,
      reason: parsed.reason,
    };
  }
}

export const sharedNavigationTracker = new NavigationStateTracker();
