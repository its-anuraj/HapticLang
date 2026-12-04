import { create } from 'zustand';
import { HapticSegment, LibraryPattern, PatternCategory } from '@/types/haptics';

export type PulsePresetDuration = 'soft' | 'medium' | 'firm';

export const PRESET_DURATIONS_MS: Record<PulsePresetDuration, { short: number; long: number; pause: number; amp: number }> = {
  soft: { short: 100, long: 260, pause: 130, amp: 145 },
  medium: { short: 160, long: 380, pause: 120, amp: 205 },
  firm: { short: 210, long: 480, pause: 105, amp: 250 },
};

interface EditorState {
  editingId: string | null;
  name: string;
  description: string;
  category: PatternCategory;
  segments: HapticSegment[];
  durationPreset: PulsePresetDuration;
  repeatCount: 1 | 2 | 3;
  selectedIndex: number | null;
  loadPattern: (pattern?: LibraryPattern | null) => void;
  setName: (name: string) => void;
  setDescription: (description: string) => void;
  setCategory: (category: PatternCategory) => void;
  setDurationPreset: (preset: PulsePresetDuration) => void;
  setRepeatCount: (repeat: 1 | 2 | 3) => void;
  setSelectedIndex: (idx: number | null) => void;
  addSegment: (kind: 'short' | 'long' | 'pause') => void;
  updateSegmentDuration: (idx: number, deltaMs: number) => void;
  removeSegment: (idx?: number) => void;
  resetDraft: () => void;
}

const DEFAULT_SEGMENTS: HapticSegment[] = [
  { type: 'pulse', durationMs: 160, amplitude: 205, label: 'Short' },
  { type: 'pause', durationMs: 120, amplitude: 0, label: 'Pause' },
  { type: 'pulse', durationMs: 380, amplitude: 225, label: 'Long' },
  { type: 'pause', durationMs: 120, amplitude: 0, label: 'Pause' },
  { type: 'pulse', durationMs: 160, amplitude: 205, label: 'Short' },
];

export const useEditorStore = create<EditorState>((set, get) => ({
  editingId: null,
  name: '',
  description: '',
  category: 'Notifications',
  segments: DEFAULT_SEGMENTS,
  durationPreset: 'medium',
  repeatCount: 1,
  selectedIndex: null,

  loadPattern: (pattern) => {
    if (!pattern) {
      set({
        editingId: null,
        name: '',
        description: '',
        category: 'Notifications',
        segments: DEFAULT_SEGMENTS.map((s) => ({ ...s })),
        durationPreset: 'medium',
        repeatCount: 1,
        selectedIndex: null,
      });
      return;
    }
    set({
      editingId: pattern.isCustom ? pattern.id : null,
      name: pattern.isCustom ? pattern.name : `${pattern.name} Custom`,
      description: pattern.meaning,
      category: pattern.category,
      segments: pattern.segments.map((s) => ({ ...s })),
      durationPreset: 'medium',
      repeatCount: 1,
      selectedIndex: null,
    });
  },

  setName: (name) => set({ name }),
  setDescription: (description) => set({ description }),
  setCategory: (category) => set({ category }),
  setDurationPreset: (durationPreset) => set({ durationPreset }),
  setRepeatCount: (repeatCount) => set({ repeatCount }),
  setSelectedIndex: (selectedIndex) => set({ selectedIndex }),

  addSegment: (kind) => {
    const { segments, durationPreset } = get();
    if (segments.length >= 24) return;
    const preset = PRESET_DURATIONS_MS[durationPreset];
    const nextSeg: HapticSegment =
      kind === 'pause'
        ? { type: 'pause', durationMs: preset.pause, amplitude: 0, label: 'Pause' }
        : kind === 'short'
          ? { type: 'pulse', durationMs: preset.short, amplitude: preset.amp, label: 'Short' }
          : { type: 'pulse', durationMs: preset.long, amplitude: Math.min(255, preset.amp + 20), label: 'Long' };
    set({ segments: [...segments, nextSeg], selectedIndex: segments.length });
  },

  updateSegmentDuration: (idx, deltaMs) => {
    const { segments } = get();
    if (idx < 0 || idx >= segments.length) return;
    const target = segments[idx];
    const min = 40;
    const max = target.type === 'pulse' ? 1500 : 2000;
    const nextDuration = Math.max(min, Math.min(max, target.durationMs + deltaMs));
    const updated = segments.map((s, i) => (i === idx ? { ...s, durationMs: nextDuration } : s));
    set({ segments: updated });
  },

  removeSegment: (idx) => {
    const { segments, selectedIndex } = get();
    if (segments.length === 0) return;
    const targetIdx = idx !== undefined ? idx : selectedIndex !== null ? selectedIndex : segments.length - 1;
    const next = segments.filter((_, i) => i !== targetIdx);
    set({ segments: next, selectedIndex: null });
  },

  resetDraft: () =>
    set({
      editingId: null,
      name: '',
      description: '',
      category: 'Notifications',
      segments: DEFAULT_SEGMENTS.map((s) => ({ ...s })),
      durationPreset: 'medium',
      repeatCount: 1,
      selectedIndex: null,
    }),
}));
