# HapticLang Codebook Specification (v1.0)

> **Important Notice:** HapticLang's tactile vocabulary is an application-defined communication codebook (`v1.0`), not a universal medical or safety standard. It is an assistive supplemental layer and must not replace emergency alerts, medical devices, or primary safety warnings.

## 1. Design Principles

1. **Deterministic & Versioned:** Given identical validated semantic input `(eventType, direction, urgency, distance)` and `codebookVersion: "1.0"`, the encoder always yields the exact same `patternId`, `segments[]`, `totalDurationMs`, and `description`.
2. **Composable Grammar (Zero Prefix Ambiguity):** Instead of hand-maintaining 800+ unrelated patterns, HapticLang uses a 4-slot grammar with **disjoint pulse durations** and **clear inter-slot pauses** (`230ms–250ms` between slots vs `60ms–110ms` inside a slot).
3. **Collision-Free:** Because each slot uses non-overlapping pulse duration tokens, no two distinct supported semantic tuples can accidentally compile into identical waveforms.
4. **Hardware-Safe Bounds:** Total pattern duration is kept learnable and concise (typically `320ms` to `2,400ms`), and amplitudes (`1..255`) gracefully degrade to timing-only waveforms on devices without hardware amplitude control.
5. **No Vibration for Unsupported Meaning:** When `eventType === "unknown"` (unsupported semantic meaning), the encoder outputs `playable: false` with `segments: []` — never guessing an arbitrary vibration.

---

## 2. Composable 4-Slot Grammar

```
[ Slot 0: Urgency Prefix ] ──240ms──► [ Slot 1: Event Motif ] ──230ms──► [ Slot 2: Direction ] ──250ms──► [ Slot 3: Distance ]
      (omitted if normal)                   (always present)               (omitted if none)           (omitted if unknown)
```

### Slot 0 — Urgency Modifier (Prefix)

| Urgency | Pulse Sequence (ms) | Intensity (0–255) | Meaning |
| --- | --- | --- | --- |
| `normal` | *(omitted)* | `190` base | Standard attention |
| `low` | `[70]` + `240` pause | `120` | Gentle subtle tap |
| `high` | `[90, 65, 90]` + `240` pause | `240` | Crisp double alert tap |
| `critical` | `[85, 60, 85, 60, 260]` + `240` pause | `255` | Urgent SOS-style rapid burst |
| `unknown` | `[60]` + `240` pause | `140` | Unconfirmed / tentative cue |

*Disjoint Check:* No Event motif begins with `60ms`, `70ms`, `85ms`, or `90ms`.

### Slot 1 — Event Signature

| Event Type | Sub-Condition | Pulse Sequence (ms, `pulse/pause/...`) | Default Amp | Human Cue |
| --- | --- | --- | --- | --- |
| `task_complete` | — | `[320]` | `185` | Single calm confirmation hold |
| `success` | — | `[110, 90, 360]` | `140 → 220` | Ascending light tap then warm hold |
| `notification` | — | `[180, 110, 180]` | `185` | Double gentle pulse |
| `warning` | — | `[130, 75, 130, 75, 130]` | `235` | Three crisp rapid pulses |
| `delivery_arrival` | — | `[230, 95, 230]` | `200` | Two steady door knocks |
| `cab_arrival` | — | `[130, 90, 340, 90, 130]` | `205` | Short-long-short pickup signature |
| `navigation` | `direction = left` | `[130, 100, 130, 100, 360]` | `200` | Short → Pause → Short → Pause → Long |
| `navigation` | `direction = right` | `[360, 100, 130, 100, 130]` | `200` | Long → Pause → Short → Pause → Short |
| `navigation` | `direction = forward` | `[220, 95, 220, 95, 360]` | `200` | Medium → Medium → Long |
| `navigation` | `direction = backward` | `[360, 95, 220, 95, 220]` | `200` | Long → Medium → Medium |
| `navigation` | `direction = none` | `[190, 95, 280]` | `190` | Steady rising orientation cue |
| `navigation` | `direction = unknown` | `[190, 95, 190]` | `180` | Unspecified direction ping |
| `unknown` | *(any)* | *(none — `playable: false`)* | `0` | Unsupported semantic meaning |

### Slot 2 — Direction Signature (Appended after `230ms` pause for non-`navigation` events)

| Direction | Pulse Sequence (ms) | Intensity | Notes |
| --- | --- | --- | --- |
| `left` | `[105, 80, 295]` | `205` | Short lead-in into long anchor |
| `right` | `[295, 80, 105]` | `205` | Long anchor into short trail |
| `forward` | `[155, 80, 295]` | `205` | Medium into long forward push |
| `backward` | `[295, 80, 155]` | `205` | Long pull-back into medium |
| `unknown` | `[105, 80, 105]` | `165` | Ambiguous directional prompt |
| `none` | *(omitted)* | — | Non-spatial event |

*Disjoint Check:* Direction pulses (`105, 155, 295`) are completely disjoint from Distance pulses (`78, 145, 430`).

### Slot 3 — Distance Signature (Appended after `250ms` pause when not `unknown`)

| Distance | Pulse Sequence (ms) | Intensity | Tactile Metaphor |
| --- | --- | --- | --- |
| `near` | `[78, 70, 78, 70, 78]` | `220` | Rapid close proximity ticks |
| `medium` | `[145, 90, 145]` | `185` | Moderate double spacing |
| `far` | `[430]` | `155` | Single low-intensity distant echo |
| `unknown` | *(omitted)* | — | Distance unspecified |

---

## 3. Reference Pattern Examples (`v1.0`)

1. **Task Completed** (`task_complete`, `none`, `normal`, `unknown`) → `320ms` (`[320]`)
2. **Success** (`success`, `none`, `normal`, `unknown`) → `560ms` (`[110, 90, 360]`)
3. **Important Notification** (`notification`, `none`, `normal`, `unknown`) → `470ms` (`[180, 110, 180]`)
4. **Warning** (`warning`, `none`, `normal`, `unknown`) → `540ms` (`[130, 75, 130, 75, 130]`)
5. **Left Turn** (`navigation`, `left`, `normal`, `unknown`) → `820ms` (`[130, 100, 130, 100, 360]`)
6. **Right Turn** (`navigation`, `right`, `normal`, `unknown`) → `820ms` (`[360, 100, 130, 100, 130]`)
7. **Cab Waiting on Left (Nearby)** (`cab_arrival`, `left`, `normal`, `near`) → `2,124ms`
8. **Urgent Rear Hazard Nearby** (`warning`, `backward`, `critical`, `near`) → `2,704ms`

---

## 4. Collision Guarantee

Across all `7` supported `eventType`s × `6` `direction`s × `5` `urgency` levels × `4` `distance`s = **840 distinct semantic combinations**, every combination yields a strictly unique timing array `(segments)`. Verified by automated exhaustive unit tests in `src/features/haptics/engine/__tests__/encoder.test.ts`.

---

## 5. Standardized Accessibility & Navigation Signals (`v1.1` / Phase 1 Extension)

Building cleanly on top of Codebook `v1.0` without altering any legacy `hl_v1_*` patterns, the centralized **Haptic Engine** ([hapticEngine.ts](file:///c:/Users/ajsin/Desktop/HapticLang/src/features/haptics/engine/hapticEngine.ts) + [signals.ts](file:///c:/Users/ajsin/Desktop/HapticLang/src/features/haptics/codebook/signals.ts)) defines **21 standardized, non-colliding tactile signals**:

- **Navigation & Timing:** `LEFT`, `RIGHT`, `STRAIGHT`, `KEEP_LEFT`, `KEEP_RIGHT`, `TURN_AROUND`, `STOP`, `ARRIVAL`, `REROUTING`, `NAV_CANCELLED`, `IMMEDIATE`, `UPCOMING`, `DISTANCE_FAR`, `CONFIRMATION`
- **Notifications & Safety:** `CALL`, `MESSAGE`, `IMPORTANT_MESSAGE`, `REMINDER`, `GENERAL_NOTIFICATION`, `DANGER`, `EMERGENCY`

Each cue differentiates meaning using asymmetric duration contours, boundary pauses, intensity modulation (`hasAmplitudeControl`-aware), and repetition—supporting direction+distance composition (`composeNavigationSignal`) and priority arbitration (`EMERGENCY` preemption and Quiet Hours override). Verified collision-free across all 21 standardized signals and 27 library patterns in `src/features/haptics/engine/__tests__/hapticEngine.test.ts`.
