---
name: "HapticLang — Nature-Inspired Tactile System"
description: "A calm, daylight-first, nature-inspired accessibility design system built on sage green, soft mint, sky blue, and warm white."
---

## Overview

HapticLang is an accessibility-first mobile design system crafted for calm, effortless tactile communication. Inspired by soft daylight, green landscapes, clear skies, and natural materials, the interface prioritizes clarity, generous breathing room, and low visual fatigue.

The target audience includes people with hearing impairments, pedestrians and cyclists navigating hands-free, workers in noisy environments, and anyone seeking silent, discreet communication. Every surface uses a light, breathable Minimalist & Modern Material-inspired aesthetic with subtle 1px borders, soft tonal layering, and zero dark-mode, neon, or heavy shadow clutter.

### Do's and Don'ts
- **Do** use Warm White (`#FAFBF8`) for the main canvas background and Pure White (`#FFFFFF`) for elevated cards and primary surfaces.
- **Do** use Deep Sage (`#527A65`) and Primary Sage Green (`#729B83`) as the dominant brand colors, paired with Soft Mint (`#E5F1E9`) for active navigation pills and highlighted states.
- **Do** maintain at least 44–48dp comfortable touch targets on all interactive controls and pair every color signal with a clear icon and text label.
- **Don't** use dark backgrounds, black surfaces, purple AI gradients, neon accents, excessive glassmorphism (`backdrop-blur`), or heavy drop shadows.

## Colors

The palette is anchored by **Sage Green** (`#729B83`) and **Deep Sage** (`#527A65`) for primary actions and active states, supported by **Soft Mint** (`#E5F1E9`) and **Pale Mint** (`#F0F7F2`) for gentle tonal highlights, **Sky Blue** (`#A9C9D8`) and **Soft Sky** (`#EDF5F8`) for secondary information, and **Warm White** (`#FAFBF8`) for the page canvas.

- **Primary & Brand Sage:** Deep Sage (`#527A65`) provides WCAG AA contrast with white text for primary buttons, while Primary Sage Green (`#729B83`) leads active pulse bars, icons, and brand accents.
- **Surface Hierarchy:** Warm White (`#FAFBF8`) base canvas, Pure White (`#FFFFFF`) cards, and Pale Mint (`#F0F7F2`) subtle containers.
- **Text Hierarchy:** Dark green-gray (`#26372F`) for primary readable text and `#506259` / `#75837B` for secondary metadata.

```yaml
colors:
  sage-green: "#729B83"
  on-sage-green: "#002113"
  deep-sage: "#527A65"
  on-deep-sage: "#FFFFFF"
  soft-mint: "#E5F1E9"
  on-soft-mint: "#0F3725"
  pale-mint: "#F0F7F2"
  on-pale-mint: "#26372F"
  sky-blue: "#A9C9D8"
  on-sky-blue: "#001F29"
  soft-sky: "#EDF5F8"
  on-soft-sky: "#143440"
  warm-white: "#FAFBF8"
  pure-white: "#FFFFFF"
  primary-text: "#26372F"
  secondary-text: "#506259"
  muted-text: "#75837B"
  subtle-text: "#9AA69E"
  success: "#6DAB83"
  on-success: "#002113"
  warning: "#D5A75C"
  on-warning: "#26372F"
  error: "#D47770"
  on-error: "#331014"
  info: "#7FAFC3"
  on-info: "#001F29"
  border: "#E5EBE6"
  primary: "#527A65"
  on-primary: "#FFFFFF"
  primary-container: "#E5F1E9"
  on-primary-container: "#0F3725"
  secondary: "#A9C9D8"
  on-secondary: "#001F29"
  secondary-container: "#EDF5F8"
  on-secondary-container: "#143440"
  surface: "#FAFBF8"
  on-surface: "#26372F"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F0F7F2"
  surface-container: "#E5F1E9"
  on-surface-variant: "#506259"
  outline: "#75837B"
  outline-variant: "#E5EBE6"
```

## Typography

HapticLang uses **Inter** across all display, heading, body, and UI label roles for crisp legibility at mobile sizes and 200% zoom. Line heights are generous (1.2–1.3 for headings, 1.5 for body copy) and numeric metrics use tabular numerals.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 34px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Inter"
    fontSize: 21px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 19px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-xs:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
```

## Layout & Spacing

The application is designed mobile-first for Android viewports (`390px` width) using a fluid single-column grid with `16px`–`20px` horizontal page margins and a strict `4px`-based spacing scale. Bottom navigation occupies a fixed `72px` height with safe-area padding, and main content scrolls comfortably above it.

```yaml
spacing:
  minimal: 4px
  sm: 8px
  compact: 12px
  standard: 16px
  section: 20px
  lg: 24px
  major: 32px
```

## Elevation & Depth

HapticLang relies on **tonal layering and subtle 1px outlines** (`#E5EBE6`) rather than heavy shadows. Primary cards sit in Pure White (`#FFFFFF`) on the Warm White (`#FAFBF8`) canvas with a `1px solid #E5EBE6` border and an ultra-soft ambient shadow (`0 1px 3px rgba(38, 55, 47, 0.04)`).

## Shapes

Corner radii scale proportionally with container size, creating a soft, natural, approachable tactile feel without excessive pill-rounding on large blocks.

```yaml
rounded:
  sm: 10px
  input: 14px
  DEFAULT: 14px
  md: 18px
  lg: 22px
  sheet: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is gentle, responsive, and honours `prefers-reduced-motion` (a core accessibility setting in HapticLang). Interactive state changes settle in `120ms`, while pulse visualizers animate smoothly via `transform` and `opacity` only.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  pulse-beat:
    duration: 300ms
    delay: 0ms
    timingFunction: ease-in-out
```

## Voice & Content Strategy

- **Tone of voice:** Calm, encouraging, clear, and human. Avoid technical jargon ("deterministic encoding latency") in favor of plain language ("Understanding your message...", "Pattern played successfully.").
- **Capitalisation:** Sentence case for descriptions and helper text; Title Case for screen titles, pattern names, and primary action buttons.
- **Terminology:** Consistently use "Haptic Pattern", "Pulse", "Pause", and "Play Pattern" across all screens.
- **Button labels:** Action-oriented verb phrases (`Generate Haptic Pattern`, `Understand Message`, `Play Pattern`, `Save Pattern`).
- **Empty & Error states:** Always explain what is missing and provide one clear next action.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
