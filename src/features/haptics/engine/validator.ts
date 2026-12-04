import { PatternSegmentsSchema } from '@/schemas/pattern';
import { HapticPattern, HapticSegment } from '@/types/haptics';
import { classifyPulseLabel } from '@/features/haptics/codebook/v1';

export class HapticValidationError extends Error {
  readonly code: string;

  constructor(message: string, code = 'HAPTIC_VALIDATION_ERROR') {
    super(message);
    this.name = 'HapticValidationError';
    this.code = code;
  }
}

export function calculateTotalDurationMs(segments: HapticSegment[]): number {
  return segments.reduce((total, seg) => total + seg.durationMs, 0);
}

export function formatPulseSequenceText(segments: HapticSegment[]): string {
  if (segments.length === 0) return 'No vibration generated';
  return segments
    .map((seg) => (seg.type === 'pause' ? 'Pause' : seg.label ?? classifyPulseLabel(seg.durationMs)))
    .join(' → ');
}

export function formatDurationCompact(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function validatePatternSegments(segments: unknown): HapticSegment[] {
  const result = PatternSegmentsSchema.safeParse(segments);
  if (!result.success) {
    const firstIssue = result.error.issues[0]?.message ?? 'Invalid haptic waveform segments.';
    throw new HapticValidationError(firstIssue, 'INVALID_SEGMENTS');
  }
  return result.data;
}

/**
 * Scales pulse amplitudes by a 0.35..1.0 user strength factor without altering
 * deterministic pulse/pause durations.
 */
export function scalePatternIntensity(
  pattern: HapticPattern,
  strength: number
): HapticPattern {
  const clamped = Math.max(0.35, Math.min(1, strength));
  return {
    ...pattern,
    segments: pattern.segments.map((seg) =>
      seg.type === 'pulse'
        ? { ...seg, amplitude: Math.max(30, Math.min(255, Math.round(seg.amplitude * clamped))) }
        : seg
    ),
  };
}
