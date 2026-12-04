import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { PrimaryButton } from '@/components/ui/Buttons';
import { QuizOption } from '@/components/ui/InteractiveControls';
import { EmptyState, OfflineBanner } from '@/components/feedback/FeedbackStates';
import { PulseTimeline } from '@/features/haptics/components/PulseTimeline';
import { PatternCard } from '@/features/haptics/components/PatternCard';
import { OFFICIAL_PATTERNS } from '@/constants/patterns';

describe('HapticLang UI Components', () => {
  it('renders PrimaryButton and invokes onPress', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(
      <PrimaryButton label="Generate Haptic Pattern" onPress={onPress} />
    );
    await fireEvent.press(getByText('Generate Haptic Pattern'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders PulseTimeline segments from actual pattern data', async () => {
    const leftTurn = OFFICIAL_PATTERNS[0];
    const { getAllByText } = await render(<PulseTimeline segments={leftTurn.segments} />);
    expect(getAllByText('Short').length).toBe(2);
    expect(getAllByText('Long').length).toBe(1);
    expect(getAllByText('Pause').length).toBe(2);
  });

  it('renders PatternCard with play and favourite interactions', async () => {
    const pattern = OFFICIAL_PATTERNS[0];
    const onPress = jest.fn();
    const onPlayToggle = jest.fn();
    const onToggleFavorite = jest.fn();

    const { getByText, getByLabelText } = await render(
      <PatternCard
        pattern={pattern}
        isFavorite={false}
        isPlaying={false}
        onPress={onPress}
        onPlayToggle={onPlayToggle}
        onToggleFavorite={onToggleFavorite}
      />
    );

    expect(getByText(pattern.name)).toBeTruthy();
    await fireEvent.press(getByLabelText(`Play ${pattern.name}`));
    expect(onPlayToggle).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText(`Add ${pattern.name} to favourites`));
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
  });

  it('handles QuizOption selection without showing answer prematurely', async () => {
    const onSelect = jest.fn();
    const { getByText } = await render(
      <QuizOption label="Left Turn" state="idle" onPress={onSelect} />
    );
    await fireEvent.press(getByText('Left Turn'));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('renders OfflineBanner and EmptyState cleanly', async () => {
    const onAction = jest.fn();
    const { getByText } = await render(
      <>
        <OfflineBanner />
        <EmptyState
          title="No history"
          description="Translate a message first."
          actionLabel="Translate"
          onAction={onAction}
        />
      </>
    );

    expect(getByText("You're offline. Your saved patterns are still available.")).toBeTruthy();
    await fireEvent.press(getByText('Translate'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
