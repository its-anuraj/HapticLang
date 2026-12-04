import {
  encodeSemanticMeaning,
  getPatternTimingSignature,
} from '@/features/haptics/engine/encoder';
import {
  calculateTotalDurationMs,
  HapticValidationError,
} from '@/features/haptics/engine/validator';
import { OFFICIAL_PATTERNS } from '@/constants/patterns';
import {
  CODEBOOK_VERSION,
  DIRECTIONS,
  DISTANCES,
  EVENT_TYPES,
  URGENCIES,
} from '@/types/haptics';

describe('Deterministic Haptic Encoding Engine (Codebook v1.0)', () => {
  it('generates identical output for identical semantic input', () => {
    const input = {
      eventType: 'cab_arrival',
      direction: 'left',
      urgency: 'normal',
      distance: 'near',
    } as const;

    const first = encodeSemanticMeaning(input);
    const second = encodeSemanticMeaning({ ...input });

    expect(first).toEqual(second);
    expect(first.codebookVersion).toBe(CODEBOOK_VERSION);
    expect(first.playable).toBe(true);
    expect(first.segments.length).toBeGreaterThan(0);
    expect(first.totalDurationMs).toBe(calculateTotalDurationMs(first.segments));
  });

  it('produces zero collisions across all 840 supported semantic combinations', () => {
    const supportedEvents = EVENT_TYPES.filter((e) => e !== 'unknown');
    const seenSignatures = new Map<string, string>();
    let totalChecked = 0;

    for (const eventType of supportedEvents) {
      for (const direction of DIRECTIONS) {
        for (const urgency of URGENCIES) {
          for (const distance of DISTANCES) {
            const semantic = { eventType, direction, urgency, distance };
            const pattern = encodeSemanticMeaning(semantic);
            expect(pattern.playable).toBe(true);

            const sig = getPatternTimingSignature(pattern);
            const label = JSON.stringify(semantic);
            const existing = seenSignatures.get(sig);
            if (existing) {
              throw new Error(`Collision detected between ${existing} and ${label} -> ${sig}`);
            }
            seenSignatures.set(sig, label);
            totalChecked += 1;
          }
        }
      }
    }

    expect(totalChecked).toBe(7 * 6 * 5 * 4);
    expect(seenSignatures.size).toBe(840);
  });

  it('rejects invalid semantic input with a controlled HapticValidationError', () => {
    expect(() =>
      encodeSemanticMeaning({
        eventType: 'teleport_arrival',
        direction: 'left',
        urgency: 'normal',
        distance: 'near',
      })
    ).toThrow(HapticValidationError);

    expect(() =>
      encodeSemanticMeaning({
        eventType: 'navigation',
      })
    ).toThrow(HapticValidationError);
  });

  it('generates NO vibration for unsupported ("unknown") semantic event meanings', () => {
    const unsupported = encodeSemanticMeaning({
      eventType: 'unknown',
      direction: 'unknown',
      urgency: 'normal',
      distance: 'unknown',
    });

    expect(unsupported.playable).toBe(false);
    expect(unsupported.reason).toBe('UNSUPPORTED_MEANING');
    expect(unsupported.segments).toEqual([]);
    expect(unsupported.totalDurationMs).toBe(0);
  });

  it('keeps official pattern library waveforms distinct and within comfortable duration limits', () => {
    const signatures = new Set<string>();
    for (const pattern of OFFICIAL_PATTERNS) {
      const sig = getPatternTimingSignature(pattern);
      expect(signatures.has(sig)).toBe(false);
      signatures.add(sig);
      expect(pattern.totalDurationMs).toBeGreaterThanOrEqual(200);
      expect(pattern.totalDurationMs).toBeLessThanOrEqual(3500);
    }
  });

  it('keeps Left Turn and Right Turn asymmetric and recognizable', () => {
    const leftTurn = encodeSemanticMeaning({
      eventType: 'navigation',
      direction: 'left',
      urgency: 'normal',
      distance: 'unknown',
    });
    const rightTurn = encodeSemanticMeaning({
      eventType: 'navigation',
      direction: 'right',
      urgency: 'normal',
      distance: 'unknown',
    });

    expect(leftTurn.segments[0].durationMs).toBeLessThan(leftTurn.segments[4].durationMs);
    expect(rightTurn.segments[0].durationMs).toBeGreaterThan(rightTurn.segments[4].durationMs);
    expect(getPatternTimingSignature(leftTurn)).not.toBe(getPatternTimingSignature(rightTurn));
  });
});
