import { create } from 'zustand';
import { LearningAnswerRecord } from '@/database/repositories';
import {
  generateAdaptiveDrillQuestions,
  generateCategoryDrillQuestions,
  generateQuizQuestions,
  QuizEvaluationResult,
  QuizQuestion,
  SessionMetrics,
} from '@/features/learning/engine';
import { LearningDifficulty, ValidatedLearningAnswer } from '@/schemas/learning';
import { PatternCategory } from '@/types/haptics';

interface LearningState {
  difficulty: LearningDifficulty;
  sessionLabel: string;
  isAdaptiveDrill: boolean;
  questions: QuizQuestion[];
  currentIndex: number;
  questionStartTimeMs: number;
  sessionStartTimeMs: number;
  answers: ValidatedLearningAnswer[];
  currentFeedback: QuizEvaluationResult | null;
  lastSessionMetrics: SessionMetrics | null;
  lastSessionId: string | null;
  setDifficulty: (difficulty: LearningDifficulty) => void;
  startNewSession: (difficulty: LearningDifficulty, count?: number) => void;
  startAdaptiveDrillSession: (
    pastAnswers: LearningAnswerRecord[],
    count?: number,
    difficulty?: LearningDifficulty
  ) => void;
  startCategoryDrillSession: (
    categories: PatternCategory[],
    label: string,
    count?: number,
    difficulty?: LearningDifficulty
  ) => void;
  submitAnswer: (answer: ValidatedLearningAnswer, feedback: QuizEvaluationResult) => boolean;
  advanceQuestion: () => boolean;
  completeSession: (sessionId: string, metrics: SessionMetrics) => void;
  resetSession: () => void;
}

export const useLearningStore = create<LearningState>((set, get) => ({
  difficulty: 'beginner',
  sessionLabel: 'Guided Study',
  isAdaptiveDrill: false,
  questions: [],
  currentIndex: 0,
  questionStartTimeMs: Date.now(),
  sessionStartTimeMs: Date.now(),
  answers: [],
  currentFeedback: null,
  lastSessionMetrics: null,
  lastSessionId: null,

  setDifficulty: (difficulty) => set({ difficulty }),

  startNewSession: (difficulty, count = 6) => {
    const questions = generateQuizQuestions(difficulty, count);
    const now = Date.now();
    const sessionLabel =
      difficulty === 'beginner'
        ? 'Guided Study'
        : difficulty === 'intermediate'
          ? 'Recognition Quiz'
          : 'Advanced Decoding';
    set({
      difficulty,
      sessionLabel,
      isAdaptiveDrill: false,
      questions,
      currentIndex: 0,
      questionStartTimeMs: now,
      sessionStartTimeMs: now,
      answers: [],
      currentFeedback: null,
      lastSessionMetrics: null,
      lastSessionId: null,
    });
  },

  startAdaptiveDrillSession: (pastAnswers, count = 6, difficulty = 'intermediate') => {
    const questions = generateAdaptiveDrillQuestions(pastAnswers, count, difficulty);
    const now = Date.now();
    set({
      difficulty,
      sessionLabel: 'Adaptive Weak Drill',
      isAdaptiveDrill: true,
      questions,
      currentIndex: 0,
      questionStartTimeMs: now,
      sessionStartTimeMs: now,
      answers: [],
      currentFeedback: null,
      lastSessionMetrics: null,
      lastSessionId: null,
    });
  },

  startCategoryDrillSession: (categories, label, count = 6, difficulty = 'intermediate') => {
    const questions = generateCategoryDrillQuestions(categories, count, difficulty);
    const now = Date.now();
    set({
      difficulty,
      sessionLabel: label,
      isAdaptiveDrill: false,
      questions,
      currentIndex: 0,
      questionStartTimeMs: now,
      sessionStartTimeMs: now,
      answers: [],
      currentFeedback: null,
      lastSessionMetrics: null,
      lastSessionId: null,
    });
  },

  submitAnswer: (answer, feedback) => {
    const state = get();
    // Prevent duplicate answer submission for the same question
    if (state.answers.some((a) => a.questionId === answer.questionId)) {
      return false;
    }
    set({
      answers: [...state.answers, answer],
      currentFeedback: feedback,
    });
    return true;
  },

  advanceQuestion: () => {
    const state = get();
    const nextIdx = state.currentIndex + 1;
    if (nextIdx >= state.questions.length) {
      return false;
    }
    set({
      currentIndex: nextIdx,
      currentFeedback: null,
      questionStartTimeMs: Date.now(),
    });
    return true;
  },

  completeSession: (lastSessionId, lastSessionMetrics) =>
    set({
      lastSessionId,
      lastSessionMetrics,
    }),

  resetSession: () =>
    set({
      questions: [],
      currentIndex: 0,
      answers: [],
      currentFeedback: null,
    }),
}));
