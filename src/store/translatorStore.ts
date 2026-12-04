import { create } from 'zustand';
import { encodeSemanticMeaning } from '@/features/haptics/engine/encoder';
import { AIInterpretation, HapticPattern, SemanticMeaning } from '@/types/haptics';

interface TranslatorState {
  messageInput: string;
  aiResult: AIInterpretation | null;
  editableSemantic: SemanticMeaning;
  generatedPattern: HapticPattern | null;
  sourceMode: 'ai' | 'manual' | null;
  isTranslating: boolean;
  errorMessage: string | null;
  setMessageInput: (text: string) => void;
  startDraftFromHome: (text: string) => void;
  setTranslating: (loading: boolean) => void;
  setTranslationSuccess: (message: string, interpretation: AIInterpretation) => void;
  setTranslationError: (message: string) => void;
  updateSemanticField: <K extends keyof SemanticMeaning>(key: K, value: SemanticMeaning[K]) => void;
  enableManualSelection: () => void;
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

export const useTranslatorStore = create<TranslatorState>((set, get) => ({
  messageInput: '',
  aiResult: null,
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
      sourceMode: null,
      errorMessage: null,
    }),
  setTranslating: (isTranslating) => set({ isTranslating, errorMessage: null }),

  setTranslationSuccess: (message, interpretation) =>
    set({
      messageInput: message,
      aiResult: interpretation,
      editableSemantic: {
        eventType: interpretation.eventType,
        direction: interpretation.direction,
        urgency: interpretation.urgency,
        distance: interpretation.distance,
      },
      sourceMode: 'ai',
      isTranslating: false,
      errorMessage: null,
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
    set((state) => ({
      sourceMode: 'manual',
      aiResult: state.aiResult ?? {
        ...state.editableSemantic,
        confidence: 1,
        requiresConfirmation: false,
      },
    })),

  compileCurrentPattern: () => {
    const pattern = encodeSemanticMeaning(get().editableSemantic);
    set({ generatedPattern: pattern });
    return pattern;
  },

  setGeneratedPattern: (pattern, originalMessage) =>
    set((state) => ({
      generatedPattern: pattern,
      editableSemantic: pattern.semantic,
      messageInput: originalMessage ?? state.messageInput,
    })),

  clearError: () => set({ errorMessage: null }),

  resetTranslator: () =>
    set({
      messageInput: '',
      aiResult: null,
      editableSemantic: { ...DEFAULT_SEMANTIC },
      generatedPattern: null,
      sourceMode: null,
      isTranslating: false,
      errorMessage: null,
    }),
}));
