export type HomeVoiceCommand =
  | { type: 'open_create'; label: string }
  | { type: 'open_learn'; label: string }
  | { type: 'open_practice'; label: string }
  | { type: 'open_history'; label: string }
  | { type: 'open_patterns'; label: string }
  | { type: 'open_notifications'; label: string }
  | { type: 'open_settings'; label: string }
  | { type: 'read_summary'; label: string }
  | { type: 'unsupported'; reason: string };

export type LearnVoiceCommand =
  | { type: 'start_lesson'; label: string }
  | { type: 'start_quiz'; label: string }
  | { type: 'select_difficulty'; difficulty: 'beginner' | 'intermediate' | 'advanced'; label: string }
  | { type: 'open_library'; label: string }
  | { type: 'go_back'; label: string }
  | { type: 'stop'; label: string }
  | { type: 'unsupported'; reason: string };

export type SessionVoiceCommand =
  | { type: 'play_pattern'; label: string }
  | { type: 'repeat_slower'; label: string }
  | { type: 'repeat_question'; label: string }
  | { type: 'next'; label: string }
  | { type: 'previous'; label: string }
  | { type: 'select_option'; index: number; label: string }
  | { type: 'go_back'; label: string }
  | { type: 'stop'; label: string }
  | { type: 'unsupported'; reason: string };

export type HistoryVoiceCommand =
  | { type: 'play_first'; label: string }
  | { type: 'read_first'; label: string }
  | { type: 'clear_search'; label: string }
  | { type: 'go_back'; label: string }
  | { type: 'search'; query: string; label: string }
  | { type: 'unsupported'; reason: string };

function cleanTranscript(raw: string): string {
  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[.,!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNegatedCommand(lower: string): boolean {
  return /\b(do not|don't|never|not now|cancel that)\b/.test(lower);
}

/**
 * Parses safe, allowlisted navigation voice shortcuts for the Home screen.
 * Rejects ambiguous or destructive utterances cleanly.
 */
export function parseGlobalVoiceCommand(rawTranscript: string): HomeVoiceCommand {
  const clean = cleanTranscript(rawTranscript);
  const lower = clean.toLowerCase();
  if (!clean || isNegatedCommand(lower)) {
    return {
      type: 'unsupported',
      reason: 'Command unclear or negated. Try "Open Create", "Start Learning", "Open History", or "Explore Patterns".',
    };
  }

  if (/\b(create|translate|new message|haptic message)\b/.test(lower)) {
    return { type: 'open_create', label: 'Opening Create Haptic Message' };
  }
  if (/\b(learn|learning|lesson|lessons)\b/.test(lower)) {
    return { type: 'open_learn', label: 'Opening Learn Haptic Language' };
  }
  if (/\b(practice|drill|quiz)\b/.test(lower)) {
    return { type: 'open_practice', label: 'Opening Practice' };
  }
  if (/\b(history|recent activity|recent translations|saved messages)\b/.test(lower)) {
    return { type: 'open_history', label: 'Opening Translation History' };
  }
  if (/\b(pattern library|library|explore patterns|patterns)\b/.test(lower)) {
    return { type: 'open_patterns', label: 'Opening Pattern Library' };
  }
  if (/\b(notifications?|alerts?)\b/.test(lower)) {
    return { type: 'open_notifications', label: 'Opening Notification Alerts' };
  }
  if (/\b(settings?|accessibility|preferences|profile)\b/.test(lower)) {
    return { type: 'open_settings', label: 'Opening Settings and Accessibility' };
  }
  if (/\b(read|speak|listen|summary)\b/.test(lower)) {
    return { type: 'read_summary', label: 'Reading Home Summary' };
  }

  return {
    type: 'unsupported',
    reason: `"${clean}" is not a supported shortcut. Say "Open Create", "Open Learn", "Open History", "Explore Patterns", or "Open Settings".`,
  };
}

/**
 * Parses allowlisted Learn Hub voice commands.
 */
export function parseLearnVoiceCommand(rawTranscript: string): LearnVoiceCommand {
  const clean = cleanTranscript(rawTranscript);
  const lower = clean.toLowerCase();
  if (!clean || isNegatedCommand(lower)) {
    return {
      type: 'unsupported',
      reason: 'Say "Start lesson", "Start quiz", "Beginner", "Intermediate", "Advanced", or "Go back".',
    };
  }

  if (/\b(stop|cancel|quiet|silence)\b/.test(lower)) {
    return { type: 'stop', label: 'Stopping playback' };
  }
  if (/\b(go back|back|home)\b/.test(lower)) {
    return { type: 'go_back', label: 'Going back' };
  }
  if (/\b(library|patterns)\b/.test(lower)) {
    return { type: 'open_library', label: 'Opening Pattern Library' };
  }
  if (/\b(beginner)\b/.test(lower)) {
    return { type: 'select_difficulty', difficulty: 'beginner', label: 'Selected Beginner mode' };
  }
  if (/\b(intermediate)\b/.test(lower)) {
    return {
      type: 'select_difficulty',
      difficulty: 'intermediate',
      label: 'Selected Intermediate mode',
    };
  }
  if (/\b(advanced)\b/.test(lower)) {
    return { type: 'select_difficulty', difficulty: 'advanced', label: 'Selected Advanced mode' };
  }
  if (/\b(start quiz|begin quiz|quiz|take quiz)\b/.test(lower)) {
    return { type: 'start_quiz', label: 'Starting Practice Quiz' };
  }
  if (/\b(start lesson|open lesson|continue lesson|next lesson|lesson|start learning)\b/.test(lower)) {
    return { type: 'start_lesson', label: 'Starting Curriculum Lesson' };
  }

  return {
    type: 'unsupported',
    reason: `"${clean}" is not supported here. Try "Start lesson", "Start quiz", "Beginner", "Intermediate", or "Advanced".`,
  };
}

/**
 * Parses allowlisted interactive Lesson and Quiz commands safely.
 */
export function parseSessionVoiceCommand(rawTranscript: string): SessionVoiceCommand {
  const clean = cleanTranscript(rawTranscript);
  const lower = clean.toLowerCase();
  if (!clean || isNegatedCommand(lower)) {
    return {
      type: 'unsupported',
      reason: 'Try "Play pattern", "Repeat question", "Repeat slower", "Next question", "Option 1", or "Go back".',
    };
  }

  if (/\b(stop|silence|quiet)\b/.test(lower)) {
    return { type: 'stop', label: 'Stopping audio and vibration' };
  }
  if (/\b(go back|exit|back)\b/.test(lower)) {
    return { type: 'go_back', label: 'Going back' };
  }
  if (/\b(slower|slow|feel slower|repeat slower)\b/.test(lower)) {
    return { type: 'repeat_slower', label: 'Playing pattern slowly' };
  }
  if (/\b(repeat question|read question|read lesson|speak|listen|repeat exercise|read again)\b/.test(lower)) {
    return { type: 'repeat_question', label: 'Reading content aloud' };
  }
  if (/\b(play pattern|feel pattern|play again|replay|feel|play)\b/.test(lower)) {
    return { type: 'play_pattern', label: 'Playing tactile pattern' };
  }
  if (/\b(next question|next lesson|next exercise|next|continue)\b/.test(lower)) {
    return { type: 'next', label: 'Moving to next step' };
  }
  if (/\b(previous|prev|last lesson|previous lesson)\b/.test(lower)) {
    return { type: 'previous', label: 'Moving to previous step' };
  }

  // Strictly structured answer option selection ("option 1", "choice two", "select 3")
  const optMatch = lower.match(/\b(?:select|choose|pick|answer)?\s*(?:option|choice|answer)?\s*(1|2|3|4|one|two|three|four)\b/);
  if (optMatch && /\b(option|choice|select|choose|pick|answer)\b/.test(lower)) {
    const mapWord: Record<string, number> = {
      '1': 0,
      one: 0,
      '2': 1,
      two: 1,
      '3': 2,
      three: 2,
      '4': 3,
      four: 3,
    };
    const index = mapWord[optMatch[1]];
    if (index !== undefined) {
      return { type: 'select_option', index, label: `Selecting option ${index + 1}` };
    }
  }

  return {
    type: 'unsupported',
    reason: `"${clean}" is not an allowed exercise command. Say "Play pattern", "Repeat question", "Next question", "Option 1", or "Go back".`,
  };
}

/**
 * Parses safe voice search and navigation commands for History.
 * Never permits destructive actions like deleting or clearing history via voice!
 */
export function parseHistoryVoiceCommand(rawTranscript: string): HistoryVoiceCommand {
  const clean = cleanTranscript(rawTranscript);
  const lower = clean.toLowerCase();
  if (!clean) {
    return { type: 'unsupported', reason: 'Speak a keyword or message phrase to filter history.' };
  }
  if (/\b(delete|clear all|erase|wipe|remove all)\b/.test(lower)) {
    return {
      type: 'unsupported',
      reason: 'Deleting saved history via voice is blocked for safety. Use touch confirmation instead.',
    };
  }
  if (/\b(clear search|reset search|show all)\b/.test(lower)) {
    return { type: 'clear_search', label: 'Cleared search filter' };
  }
  if (/\b(go back|back)\b/.test(lower)) {
    return { type: 'go_back', label: 'Going back' };
  }
  if (/\b(play first|play latest|play top)\b/.test(lower)) {
    return { type: 'play_first', label: 'Playing newest history item' };
  }
  if (/\b(read first|read latest|speak first)\b/.test(lower)) {
    return { type: 'read_first', label: 'Reading newest history item aloud' };
  }

  // Strip optional "search for ..." / "find ..." prefix cleanly
  const query = clean.replace(/^(?:search(?:\s+for)?|find|look\s+up|filter\s+by)\s+/i, '').trim();
  return {
    type: 'search',
    query: query || clean,
    label: `Searching history for "${query || clean}"`,
  };
}
