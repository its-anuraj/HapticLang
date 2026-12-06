import {
  CertaintyLevel,
  ExtractedMessageContext,
  ExtractedSpatialContext,
  ExtractedTimeReference,
  SentenceTense,
  SentenceType,
  StatementPolarity,
} from '@/features/translator/types';

function normalizeMessage(raw: string): string {
  return raw
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips non-directional uses of "right" ("right now", "right away", "all right")
 * while keeping real spatial cues ("on your right", "to the right", "turn right").
 */
function stripTemporalRightPhrases(textLower: string): string {
  return textLower
    .replace(/\b(right\s+now|right\s+away|right\s+here|right\s+around|all\s+right|that's\s+right|you're\s+right)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectSentenceType(text: string, lower: string): SentenceType {
  if (
    text.endsWith('?') ||
    /^(is|are|was|were|did|do|does|has|have|had|will|would|can|could|should|what|where|when|why|how)\b/.test(
      lower
    )
  ) {
    return 'question';
  }

  if (
    /\b(watch out|be careful|warning|caution|danger|emergency|fire alarm|evacuate|approaching you|from behind|threat|hazard|low balance|battery(?: is)? low|alert)\b/.test(
      lower
    )
  ) {
    return 'warning';
  }

  if (
    /\b(reminder|don't forget|do not forget|remember to|time to|drink water|medication|medicine|take a break|due in|appointment|meeting starting|starts? in)\b/.test(
      lower
    )
  ) {
    return 'reminder';
  }

  if (
    /^(turn|keep|go|continue|head|stop|halt|move|step|evacuate|reply|call|check|wait|take|drink|rest)\b/.test(
      lower
    ) ||
    /\b(turn left|turn right|keep left|keep right|go straight|stop immediately|move away|step back|reply required)\b/.test(
      lower
    )
  ) {
    return 'instruction';
  }

  return 'statement';
}

function detectPolarity(lower: string): StatementPolarity {
  // Reminder imperatives like "don't forget" are affirmative intentions, not negative status updates
  const cleaned = lower.replace(/\b(don't|do not)\s+forget\b/g, '');
  if (
    /\b(has not|have not|hasn't|haven't|had not|hadn't|is not|isn't|are not|aren't|was not|wasn't|were not|weren't|did not|didn't|does not|doesn't|do not|don't|will not|won't|cannot|can't|couldn't|never|not yet|not been|not completed|not finished|not delivered|not arrived|incomplete|unfinished|unsuccessful|false alarm|no danger|no longer|missed|failed|declined|rejected|cancelled|canceled|disconnected|offline|overdue)\b/.test(
      cleaned
    )
  ) {
    return 'negative';
  }
  return 'affirmative';
}

function detectTense(lower: string, sentenceType: SentenceType): SentenceTense {
  if (
    /\b(will be|will have|will arrive|going to|gonna|about to|tomorrow|next week|next hour|scheduled for|due in|in \d+\s*(?:min|minute|minutes|hour|hours|hr|hrs)|soon|approaching|expected|might arrive|could arrive|starting soon)\b/.test(
      lower
    )
  ) {
    return 'future';
  }

  if (
    /\b(has been|have been|had been|was|were|completed|finished|arrived|delivered|confirmed|received|sent|paid|charged|achieved|downloaded|connected|disconnected|cancelled|canceled|failed|missed|yesterday|already|just now)\b/.test(
      lower
    )
  ) {
    return 'past';
  }

  if (
    sentenceType === 'instruction' ||
    /\b(is|are|am|now|currently|right now|at the moment|waiting|calling|starting|nearby|low|pending|in progress)\b/.test(
      lower
    )
  ) {
    return 'present';
  }

  return 'unknown';
}

function detectCertainty(lower: string, sentenceType: SentenceType): CertaintyLevel {
  if (/\b(if|in case|suppose|assuming|hypothetically|what if|would have|should it)\b/.test(lower)) {
    return 'hypothetical';
  }
  if (
    sentenceType === 'question' ||
    /\b(might|may be|maybe|perhaps|possibly|could be|unsure|not sure|uncertain|unclear|might arrive|could arrive)\b/.test(
      lower
    )
  ) {
    return 'uncertain';
  }
  if (/\b(likely|probably|expected|scheduled|estimated|approx|approximately|around|should arrive)\b/.test(lower)) {
    return 'probable';
  }
  return 'confirmed';
}

function extractTimeReference(lower: string): ExtractedTimeReference {
  if (/\b(overdue|past due|late)\b/.test(lower)) {
    const match = lower.match(/\b(overdue|past due|late)\b/);
    return { raw: match?.[0] ?? 'overdue', band: 'overdue', label: 'Overdue' };
  }
  if (/\b(right now|immediately|at once|now|waiting now)\b/.test(lower)) {
    return { raw: 'now', band: 'immediate', label: 'Right now' };
  }
  const relMatch = lower.match(
    /\bin\s+(?:about\s+|approx(?:imately)?\s+)?(\d+\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?))\b/
  );
  if (relMatch) {
    return {
      raw: relMatch[1],
      band: 'soon',
      label: `In ${relMatch[1]}`,
    };
  }
  const clockMatch = lower.match(/\bat\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/);
  if (clockMatch) {
    return {
      raw: clockMatch[1],
      band: 'today',
      label: `At ${clockMatch[1]}`,
    };
  }
  if (/\b(soon|shortly|momentarily|in a moment|approaching|starting soon|about to)\b/.test(lower)) {
    return { raw: 'soon', band: 'soon', label: 'Soon' };
  }
  if (/\b(tomorrow|next week|next month)\b/.test(lower)) {
    const m = lower.match(/\b(tomorrow|next week|next month)\b/);
    const word = m?.[1] ?? 'tomorrow';
    return {
      raw: word,
      band: 'future_day',
      label: word.charAt(0).toUpperCase() + word.slice(1),
    };
  }
  if (/\b(today|tonight|this evening|this afternoon|this morning)\b/.test(lower)) {
    const m = lower.match(/\b(today|tonight|this evening|this afternoon|this morning)\b/);
    const word = m?.[1] ?? 'today';
    return {
      raw: word,
      band: 'today',
      label: word.charAt(0).toUpperCase() + word.slice(1),
    };
  }
  if (/\b(yesterday)\b/.test(lower)) {
    return { raw: 'yesterday', band: 'overdue', label: 'Yesterday' };
  }
  return { raw: null, band: 'not_specified', label: 'Not specified' };
}

function extractSpatialContext(lower: string): ExtractedSpatialContext {
  const safeLower = stripTemporalRightPhrases(lower);

  let direction: ExtractedSpatialContext['direction'] = null;
  const hasLeft = /\b(left|turn left|keep left|on your left|to the left|from left|from your left)\b/.test(
    safeLower
  );
  const hasRight = /\b(right|turn right|keep right|on your right|to the right|from right|from your right)\b/.test(
    safeLower
  );
  const hasBehind = /\b(behind|from behind|back|u[- ]?turn|turn around|rear)\b/.test(safeLower);
  const hasStraight = /\b(straight|forward|ahead|in front)\b/.test(safeLower);

  const countDirs = [hasLeft, hasRight, hasBehind, hasStraight].filter(Boolean).length;
  if (countDirs > 1) {
    // Wait before picking when left & right conflict (e.g. "turn left, actually right")
    const leftIdx = safeLower.lastIndexOf('left');
    const rightIdx = safeLower.lastIndexOf('right');
    if (hasLeft && hasRight) {
      direction = leftIdx > rightIdx ? 'left' : 'right';
    } else if (hasLeft) direction = 'left';
    else if (hasRight) direction = 'right';
    else if (hasBehind) direction = 'behind';
    else if (hasStraight) direction = 'ahead';
  } else if (hasLeft) {
    direction = 'left';
  } else if (hasRight) {
    direction = 'right';
  } else if (hasBehind) {
    direction = 'behind';
  } else if (/\b(straight|forward)\b/.test(safeLower)) {
    direction = 'straight';
  } else if (/\b(ahead|in front)\b/.test(safeLower)) {
    direction = 'front';
  }

  let distance: ExtractedSpatialContext['distance'] = null;
  let distanceLabel: string | null = null;
  const distNum = lower.match(/\b(\d+(?:[.,]\d+)?)\s*(meters?|metres?|m|km|kilometers?|miles?|mi|feet|ft)\b/);
  if (distNum) {
    const val = Number.parseFloat(distNum[1].replace(',', '.'));
    const unit = distNum[2];
    const meters = unit.startsWith('k')
      ? val * 1000
      : unit.startsWith('mi')
        ? val * 1609
        : unit.startsWith('f')
          ? val * 0.3048
          : val;
    distanceLabel = `${distNum[1]} ${unit}`;
    if (meters <= 40) distance = 'very_near';
    else if (meters <= 150) distance = 'near';
    else if (meters <= 650) distance = 'medium';
    else distance = 'far';
  } else if (/\b(at the door|at your door|right here|steps away|immediately beside|very near|very close)\b/.test(lower)) {
    distance = 'very_near';
    distanceLabel = 'Very near';
  } else if (/\b(nearby|near you|close by|near|around the corner)\b/.test(lower)) {
    distance = 'near';
    distanceLabel = 'Nearby';
  } else if (/\b(far|miles away|long way)\b/.test(lower)) {
    distance = 'far';
    distanceLabel = 'Far';
  }

  let movement: ExtractedSpatialContext['movement'] = null;
  if (/\b(approaching|coming|heading toward|getting closer|nearing|on the way)\b/.test(lower)) {
    movement = 'approaching';
  } else if (/\b(moving away|leaving|gone|passed|receding)\b/.test(lower)) {
    movement = 'moving_away';
  } else if (/\b(waiting|parked|stopped|stationary|at the door|at reception)\b/.test(lower)) {
    movement = 'stationary';
  }

  let locationLabel: string | null = null;
  if (/\b(front door|at door|doorstep|at your door|door)\b/.test(lower)) locationLabel = 'door';
  else if (/\b(reception|front desk|lobby)\b/.test(lower)) locationLabel = 'reception';
  else if (/\b(locker|counter|pickup point)\b/.test(lower)) locationLabel = 'locker';
  else if (/\b(nearby)\b/.test(lower)) locationLabel = 'nearby';

  return {
    direction,
    distance,
    distanceLabel,
    movement,
    locationLabel,
  };
}

function detectSuggestedResponse(lower: string): ExtractedMessageContext['suggestedResponse'] {
  if (/\b(stop immediately|stop now|do not move|don't move|freeze|halt)\b/.test(lower)) {
    return 'stop';
  }
  if (/\b(move away|step back|get out|evacuate|exit now|back away|keep clear)\b/.test(lower)) {
    return 'move_away';
  }
  if (/\b(take shelter|seek shelter|stay indoors)\b/.test(lower)) {
    return 'seek_shelter';
  }
  if (/\b(watch out|be careful|be aware|stay alert|heads up)\b/.test(lower)) {
    return 'be_aware';
  }
  return null;
}

function detectUrgencyHint(lower: string): ExtractedMessageContext['urgencyHint'] {
  if (/\b(emergency|fire|evacuate|critical|life[- ]?threatening|immediate stop|sos|911)\b/.test(lower)) {
    return 'critical';
  }
  if (
    /\b(urgent|urgently|important|asap|right now|immediately|approaching you|from behind|danger|threat|warning|overdue|failed|declined|security)\b/.test(
      lower
    )
  ) {
    return 'high';
  }
  if (/\b(gentle|minor|when you can|no rush|whenever|fyi|low priority)\b/.test(lower)) {
    return 'low';
  }
  return null;
}

function detectStatusHint(
  lower: string,
  tense: SentenceTense,
  polarity: StatementPolarity
): string {
  if (polarity === 'negative' && /\b(complet|finish|done|deliver|arriv|work|pay|pass)\w*\b/.test(lower)) {
    if (/\b(fail|declin|reject|error|crash|bounce)\w*\b/.test(lower)) return 'failed';
    if (/\b(cancel)\w*\b/.test(lower)) return 'cancelled';
    return 'incomplete';
  }
  if (/\b(overdue|past due)\b/.test(lower)) return 'overdue';
  if (/\b(fail|failed|declined|rejected|unsuccessful|error)\b/.test(lower)) return 'failed';
  if (/\b(cancel|cancelled|canceled)\b/.test(lower)) return 'cancelled';
  if (/\b(delay|delayed|late|running behind|postponed)\b/.test(lower)) return 'delayed';
  if (tense === 'future' || /\b(will be|tomorrow|scheduled|upcoming|starts? in|due in|might)\b/.test(lower)) {
    return 'upcoming';
  }
  if (/\b(arrived|at door|waiting outside|is here|landed)\b/.test(lower)) return 'arrived';
  if (/\b(approaching|on the way|out for delivery|coming|heading)\b/.test(lower)) return 'approaching';
  if (/\b(completed|done|finished|achieved|succeeded|successful|credited|charged|100%)\b/.test(lower)) {
    return 'completed';
  }
  if (/\b(started|in progress|begun|running|working on|pending)\b/.test(lower)) {
    return 'in_progress';
  }
  return 'unknown';
}

function detectConflictsAndMultiEvent(lower: string): {
  isAmbiguous: boolean;
  hasConflict: boolean;
  conflictReason: string | null;
  secondaryEventHint: string | null;
} {
  const safeLower = stripTemporalRightPhrases(lower);
  const wordCount = lower.split(/\s+/).filter(Boolean).length;

  // Vague underspecified statements ("It's done.", "Done", "It worked", "Something happened")
  const hasDomainSubject =
    /\b(task|assignment|work|project|job|goal|cab|taxi|uber|lyft|driver|ride|delivery|package|order|parcel|destination|route|turn|navigation|left|right|behind|ahead|fire|danger|emergency|threat|security|alarm|call|phone|message|chat|email|reply|meeting|appointment|event|break|workout|exercise|water|hydration|medication|medicine|pill|rest|payment|money|transaction|transfer|balance|card|invoice|battery|charge|charging|bluetooth|headphones|wifi|network|internet|download|file|system)\b/.test(
      lower
    );

  const isShortVaguePronoun =
    !hasDomainSubject &&
    (wordCount <= 4 ||
      /^(it'?s\s+done|it\s+is\s+done|done|finished|completed|ready|it\s+worked|it\s+failed|did\s+it\s+work|something\s+happened|check\s+this|help|update|alert|ping|hey)\b/.test(
        lower.replace(/[.!?]+$/, '')
      ));

  let hasConflict = false;
  let conflictReason: string | null = null;
  if (/\bturn left\b/.test(safeLower) && /\bturn right\b/.test(safeLower)) {
    hasConflict = true;
    conflictReason = 'Message contains conflicting left and right directions.';
  } else if (/\b(succeeded|completed)\b/.test(lower) && /\b(failed|cancelled)\b/.test(lower)) {
    hasConflict = true;
    conflictReason = 'Message mentions both completion and failure/cancellation.';
  } else if (/\b(urgent|emergency|critical)\b/.test(lower) && /\b(minor|low priority|false alarm|no rush|ignore)\b/.test(lower)) {
    hasConflict = true;
    conflictReason = 'Message mixes high urgency with low-priority or false-alarm phrasing.';
  }

  let secondaryEventHint: string | null = null;
  const clauses = lower.split(/\b(?:and also|and then|and|then|also|while|but)\b|,\s*and\s+/);
  if (clauses.length >= 2 && hasDomainSubject) {
    const domainTags = new Set<string>();
    for (const c of clauses) {
      if (/\b(task|deadline|report|project)\b/.test(c)) domainTags.add('task');
      if (/\b(cab|taxi|ride|turn|destination)\b/.test(c)) domainTags.add('navigation');
      if (/\b(delivery|package|order|parcel)\b/.test(c)) domainTags.add('delivery');
      if (/\b(payment|money|card|balance|paid|received)\b/.test(c)) domainTags.add('payment');
      if (/\b(meeting|appointment|break)\b/.test(c)) domainTags.add('meeting');
      if (/\b(medication|medicine|water|workout)\b/.test(c)) domainTags.add('health');
      if (/\b(call|message|email|reply)\b/.test(c)) domainTags.add('communication');
      if (/\b(battery|wifi|network|download)\b/.test(c)) domainTags.add('device');
      if (/\b(fire|danger|emergency|threat)\b/.test(c)) domainTags.add('safety');
    }
    if (domainTags.size >= 2) {
      const tags = Array.from(domainTags);
      secondaryEventHint = `Also mentions: ${tags.slice(1).join(', ')}`;
    }
  }

  return {
    isAmbiguous: isShortVaguePronoun,
    hasConflict,
    conflictReason,
    secondaryEventHint,
  };
}

export function extractMessageContext(rawMessage: string): ExtractedMessageContext {
  const normalizedText = normalizeMessage(rawMessage);
  const lower = normalizedText.toLowerCase();

  const sentenceType = detectSentenceType(normalizedText, lower);
  const polarity = detectPolarity(lower);
  const tense = detectTense(lower, sentenceType);
  const certainty = detectCertainty(lower, sentenceType);
  const timeReference = extractTimeReference(lower);
  const spatial = extractSpatialContext(lower);
  const suggestedResponse = detectSuggestedResponse(lower);
  const urgencyHint = detectUrgencyHint(lower);
  const statusHint = detectStatusHint(lower, tense, polarity);
  const { isAmbiguous, hasConflict, conflictReason, secondaryEventHint } =
    detectConflictsAndMultiEvent(lower);

  let userIntent = 'Informational Update';
  if (sentenceType === 'question') userIntent = 'Question / Verification Check';
  else if (certainty === 'hypothetical') userIntent = 'Hypothetical Scenario';
  else if (sentenceType === 'warning') userIntent = 'Safety / Caution Warning';
  else if (sentenceType === 'reminder') userIntent = 'Scheduled / Action Reminder';
  else if (sentenceType === 'instruction') userIntent = 'Direct Action Instruction';
  else if (statusHint === 'completed') userIntent = 'Completion / Success Notification';
  else if (statusHint === 'failed' || statusHint === 'overdue') userIntent = 'Issue / Attention Alert';
  else if (statusHint === 'incomplete' || statusHint === 'delayed') userIntent = 'Status Update';

  return {
    normalizedText,
    tense,
    polarity,
    sentenceType,
    certainty,
    userIntent,
    eventStatusLabel: statusHint,
    timeReference,
    spatial,
    suggestedResponse,
    urgencyHint,
    isAmbiguous,
    hasConflict,
    conflictReason,
    secondaryEventHint,
  };
}
