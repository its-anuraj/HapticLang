import { create } from 'zustand';
import { encodeSemanticMeaning } from '@/features/haptics/engine/encoder';
import {
  EVENT_CATEGORY_META,
  getEventDefinition,
  reconcileConfigOnEventChange,
} from '@/features/translator/engine/eventRegistry';
import { mapUnderstandingToHapticOutcome } from '@/features/translator/engine/hapticMapping';
import { buildUnderstandingFromLegacySemantic } from '@/features/translator/engine/messageUnderstanding';
import {
  ConfigFieldKey,
  MappedHapticOutcome,
  MessageUnderstandingResult,
  RichEventId,
} from '@/features/translator/types';
import {
  AIInterpretation,
  DeviceHapticCapabilities,
  HapticPattern,
  SemanticMeaning,
} from '@/types/haptics';

interface TranslatorState {
  messageInput: string;
  aiResult: AIInterpretation | null;
  understanding: MessageUnderstandingResult | null;
  mappedOutcome: MappedHapticOutcome | null;
  editableSemantic: SemanticMeaning;
  generatedPattern: HapticPattern | null;
  sourceMode: 'ai' | 'manual' | null;
  isTranslating: boolean;
  errorMessage: string | null;
  setMessageInput: (text: string) => void;
  startDraftFromHome: (text: string) => void;
  setTranslating: (loading: boolean) => void;
  setTranslationSuccess: (message: string, interpretation: AIInterpretation) => void;
  setUnderstandingResult: (result: MessageUnderstandingResult) => void;
  changeUnderstandingEvent: (eventId: RichEventId) => void;
  updateConfigField: (key: ConfigFieldKey, value: string) => void;
  confirmUnderstanding: () => void;
  setTranslationError: (message: string) => void;
  updateSemanticField: <K extends keyof SemanticMeaning>(key: K, value: SemanticMeaning[K]) => void;
  enableManualSelection: () => void;
  compileRichPattern: (capabilities?: DeviceHapticCapabilities | null) => MappedHapticOutcome;
  compileCurrentPattern: () => HapticPattern;
  setGeneratedPattern: (pattern: HapticPattern, originalMessage?: string) => void;
  clearError: () => void;
  resetTranslator: () => void;
}

const DEFAULT_SEMANTIC: SemanticMeaning = {
  eventType: 'navigation',
  direction: 'left',
  urgency: 'normal',
  distance: 'near',
};

function projectLegacyAi(result: MessageUnderstandingResult): AIInterpretation {
  const defItem = getEventDefinition(result.eventId);
  const config = result.configValues;
  const dir = config.threatDirection ?? config.direction;
  const dist = config.distance;

  let legacyDir: SemanticMeaning['direction'] = 'none';
  if (dir === 'left' || dir === 'right') legacyDir = dir;
  else if (dir === 'straight' || dir === 'ahead' || dir === 'front') legacyDir = 'forward';
  else if (dir === 'behind') legacyDir = 'backward';
  else if (defItem.legacyEventType === 'navigation') legacyDir = 'unknown';

  let legacyDist: SemanticMeaning['distance'] = 'unknown';
  if (dist === 'very_near' || dist === 'near') legacyDist = 'near';
  else if (dist === 'medium') legacyDist = 'medium';
  else if (dist === 'far') legacyDist = 'far';

  return {
    eventType: defItem.legacyEventType,
    direction: legacyDir,
    urgency: defItem.baseUrgency,
    distance: legacyDist,
    confidence: result.calibratedConfidence ?? 0.45,
    requiresConfirmation: result.requiresConfirmation,
  };
}

export const useTranslatorStore = create<TranslatorState>((set, get) => ({
  messageInput: '',
  aiResult: null,
  understanding: null,
  mappedOutcome: null,
  editableSemantic: { ...DEFAULT_SEMANTIC },
  generatedPattern: null,
  sourceMode: null,
  isTranslating: false,
  errorMessage: null,

  setMessageInput: (messageInput) => set({ messageInput }),

  startDraftFromHome: (messageInput) =>
    set({
      messageInput,
      aiResult: null,
      understanding: null,
      mappedOutcome: null,
      sourceMode: null,
      errorMessage: null,
    }),

  setTranslating: (isTranslating) => set({ isTranslating, errorMessage: null }),

  setTranslationSuccess: (message, interpretation) => {
    const rich = buildUnderstandingFromLegacySemantic(interpretation, message);
    const calibrated = Math.min(0.95, interpretation.confidence);
    const enriched: MessageUnderstandingResult = {
      ...rich,
      calibratedConfidence: interpretation.eventType === 'unknown' ? null : calibrated,
      confidenceTier:
        interpretation.eventType === 'unknown'
          ? 'unknown'
          : calibrated >= 0.8
            ? 'high'
            : calibrated >= 0.55
              ? 'medium'
              : 'low',
      statusBadgeText:
        interpretation.eventType === 'unknown' || calibrated < 0.55
          ? 'Needs Confirmation'
          : calibrated >= 0.8
            ? `Auto · ${Math.round(calibrated * 100)}%`
            : `Verify · ${Math.round(calibrated * 100)}%`,
      requiresConfirmation: interpretation.requiresConfirmation,
      analysisSource: 'hybrid_ai',
      pipelineStage: interpretation.requiresConfirmation
        ? 'clarification_needed'
        : 'message_understood',
    };

    set({
      messageInput: message,
      aiResult: interpretation,
      understanding: enriched,
      mappedOutcome: null,
      editableSemantic: {
        eventType: interpretation.eventType,
        direction: interpretation.direction,
        urgency: interpretation.urgency,
        distance: interpretation.distance,
      },
      sourceMode: 'ai',
      isTranslating: false,
      errorMessage: null,
    });
  },

  setUnderstandingResult: (result) => {
    const projected = projectLegacyAi(result);
    set({
      messageInput: result.originalMessage,
      understanding: result,
      aiResult: projected,
      mappedOutcome: null,
      editableSemantic: {
        eventType: projected.eventType,
        direction: projected.direction,
        urgency: projected.urgency,
        distance: projected.distance,
      },
      sourceMode: result.analysisSource === 'manual_override' ? 'manual' : 'ai',
      isTranslating: false,
      errorMessage: null,
    });
  },

  changeUnderstandingEvent: (newEventId) =>
    set((state) => {
      const base =
        state.understanding ??
        buildUnderstandingFromLegacySemantic(state.editableSemantic, state.messageInput);
      const defItem = getEventDefinition(newEventId);
      const catMeta = EVENT_CATEGORY_META[defItem.category];
      const nextConfig = reconcileConfigOnEventChange(
        base.eventId,
        newEventId,
        base.configValues,
        base.context
      );
      const nextUnderstanding: MessageUnderstandingResult = {
        ...base,
        categoryId: defItem.category,
        categoryLabel: catMeta.label,
        eventId: newEventId,
        eventLabel: defItem.label,
        meaningSummary:
          newEventId === 'unknown'
            ? 'Choose an event type to build a specific tactile signal.'
            : `${defItem.label}: ${base.originalMessage || defItem.defaultStatus}`,
        userIntent: defItem.defaultIntent,
        eventStatus: defItem.defaultStatus,
        confidenceTier: newEventId === 'unknown' ? 'unknown' : 'high',
        requiresConfirmation: newEventId === 'unknown',
        clarificationPrompt:
          newEventId === 'unknown'
            ? 'Please select a specific event before generating a vibration.'
            : null,
        statusBadgeText: newEventId === 'unknown' ? 'Needs Confirmation' : 'Edited',
        configValues: nextConfig,
        userEditedFields: [],
        analysisSource: 'manual_override',
        pipelineStage:
          newEventId === 'unknown' ? 'clarification_needed' : 'user_confirmed',
      };
      const projected = projectLegacyAi(nextUnderstanding);
      return {
        understanding: nextUnderstanding,
        aiResult: projected,
        mappedOutcome: null,
        editableSemantic: {
          eventType: projected.eventType,
          direction: projected.direction,
          urgency: projected.urgency,
          distance: projected.distance,
        },
        sourceMode: 'manual',
      };
    }),

  updateConfigField: (key, value) =>
    set((state) => {
      if (!state.understanding) return {};
      const nextEdited = state.understanding.userEditedFields.includes(key)
        ? state.understanding.userEditedFields
        : [...state.understanding.userEditedFields, key];

      const nextStatusBadge =
        state.understanding.eventId === 'unknown'
          ? 'Needs Confirmation'
          : state.understanding.analysisSource === 'manual_override'
            ? 'Manual'
            : state.understanding.calibratedConfidence !== null
              ? `Edited · ${Math.round(state.understanding.calibratedConfidence * 100)}%`
              : 'Confirmed';

      const nextUnderstanding: MessageUnderstandingResult = {
        ...state.understanding,
        configValues: {
          ...state.understanding.configValues,
          [key]: value,
        },
        userEditedFields: nextEdited,
        requiresConfirmation: state.understanding.eventId === 'unknown',
        clarificationPrompt:
          state.understanding.eventId === 'unknown'
            ? state.understanding.clarificationPrompt
            : null,
        statusBadgeText: nextStatusBadge,
        pipelineStage:
          state.understanding.eventId === 'unknown'
            ? 'clarification_needed'
            : 'user_confirmed',
      };
      const projected = projectLegacyAi(nextUnderstanding);
      return {
        understanding: nextUnderstanding,
        aiResult: projected,
        mappedOutcome: null,
        editableSemantic: {
          eventType: projected.eventType,
          direction: projected.direction,
          urgency: projected.urgency,
          distance: projected.distance,
        },
      };
    }),

  confirmUnderstanding: () =>
    set((state) => {
      if (!state.understanding) return {};
      return {
        understanding: {
          ...state.understanding,
          requiresConfirmation: false,
          clarificationPrompt: null,
          statusBadgeText:
            state.understanding.calibratedConfidence !== null
              ? `Confirmed · ${Math.round(state.understanding.calibratedConfidence * 100)}%`
              : 'Confirmed',
          pipelineStage: 'user_confirmed',
        },
      };
    }),

  setTranslationError: (errorMessage) =>
    set({
      isTranslating: false,
      errorMessage,
    }),

  updateSemanticField: (key, value) =>
    set((state) => ({
      editableSemantic: {
        ...state.editableSemantic,
        [key]: value,
      },
    })),

  enableManualSelection: () =>
    set((state) => {
      const rich =
        state.understanding ??
        buildUnderstandingFromLegacySemantic(
          state.editableSemantic,
          state.messageInput.trim() || 'Manual Selection'
        );
      return {
        sourceMode: 'manual',
        understanding: {
          ...rich,
          statusBadgeText: 'Manual',
          analysisSource: 'manual_override',
          pipelineStage: 'user_confirmed',
        },
        aiResult: state.aiResult ?? {
          ...state.editableSemantic,
          confidence: 0.9,
          requiresConfirmation: false,
        },
        mappedOutcome: null,
      };
    }),

  compileRichPattern: (capabilities) => {
    const state = get();
    const understanding =
      state.understanding ??
      buildUnderstandingFromLegacySemantic(state.editableSemantic, state.messageInput);
    const outcome = mapUnderstandingToHapticOutcome(understanding, {
      userConfirmed:
        understanding.pipelineStage === 'user_confirmed' ||
        state.sourceMode === 'manual',
      capabilities,
    });
    set({
      mappedOutcome: outcome,
      generatedPattern: outcome.pattern,
      editableSemantic: outcome.pattern?.semantic ?? state.editableSemantic,
    });
    return outcome;
  },

  compileCurrentPattern: () => {
    const state = get();
    if (state.understanding) {
      const outcome = mapUnderstandingToHapticOutcome(state.understanding, {
        userConfirmed:
          state.understanding.pipelineStage === 'user_confirmed' ||
          state.sourceMode === 'manual',
      });
      if (outcome.pattern) {
        set({
          mappedOutcome: outcome,
          generatedPattern: outcome.pattern,
          editableSemantic: outcome.pattern.semantic,
        });
        return outcome.pattern;
      }
    }
    const pattern = encodeSemanticMeaning(state.editableSemantic);
    set({ generatedPattern: pattern });
    return pattern;
  },

  setGeneratedPattern: (pattern, originalMessage) =>
    set((state) => ({
      generatedPattern: pattern,
      editableSemantic: pattern.semantic,
      understanding: buildUnderstandingFromLegacySemantic(pattern.semantic, originalMessage),
      mappedOutcome: null,
      messageInput: originalMessage ?? state.messageInput,
    })),

  clearError: () => set({ errorMessage: null }),

  resetTranslator: () =>
    set({
      messageInput: '',
      aiResult: null,
      understanding: null,
      mappedOutcome: null,
      editableSemantic: { ...DEFAULT_SEMANTIC },
      generatedPattern: null,
      sourceMode: null,
      isTranslating: false,
      errorMessage: null,
    }),
}));
