import { create } from 'zustand';
import { generateQuizQuestions, QuizEvaluationResult, QuizQuestion } from '@/features/learning/engine';
import { SessionMetrics } from '@/features/learning/engine';
import { LearningDifficulty, ValidatedLearningAnswer } from '@/schemas/learning';

interface LearningState {
  difficulty: LearningDifficulty;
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
  submitAnswer: (answer: ValidatedLearningAnswer, feedback: QuizEvaluationResult) => boolean;
  advanceQuestion: () => boolean;
  completeSession: (sessionId: string, metrics: SessionMetrics) => void;
  resetSession: () => void;
}

export const useLearningStore = create<LearningState>((set, get) => ({
  difficulty: 'beginner',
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
    set({
      difficulty,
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
