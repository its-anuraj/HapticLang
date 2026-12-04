import React, { useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ErrorState, LoadingState } from '@/components/feedback/FeedbackStates';
import { AppHeader } from '@/components/ui/AppHeader';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { MessageInput } from '@/components/ui/InputField';
import { CategoryChip, Toast } from '@/components/ui/InteractiveControls';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { EXAMPLE_MESSAGES } from '@/constants/patterns';
import { useAppAuth } from '@/features/auth/AuthContext';
import {
  DIRECTION_LABELS,
  DISTANCE_LABELS,
  EVENT_METADATA,
  URGENCY_LABELS,
} from '@/features/haptics/codebook/v1';
import { MessageInputSchema } from '@/schemas/semantic';
import { defaultTranslatorProvider, TranslatorServiceError } from '@/services/ai/translator';
import { useTranslatorStore } from '@/store/translatorStore';
import { Colors } from '@/theme/tokens';
import {
  DIRECTIONS,
  DISTANCES,
  EVENT_TYPES,
  SemanticMeaning,
  URGENCIES,
} from '@/types/haptics';

interface SelectFieldOption<T extends string> {
  value: T;
  label: string;
}

function SemanticPickerField<T extends string>({
  label,
  valueLabel,
  options,
  selectedValue,
  onSelect,
}: {
  label: string;
  valueLabel: string;
  options: SelectFieldOption<T>[];
  selectedValue: T;
  onSelect: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <View className="flex-1 gap-minimal">
      <Text className="font-label text-label-sm text-on-surface-variant">{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${valueLabel}`}
        className="min-h-11 px-compact py-sm rounded-input bg-surface border border-border flex-row items-center justify-between active:bg-pale-mint"
      >
        <Text className="font-label text-label-md text-on-surface flex-1" numberOfLines={1}>
          {valueLabel}
        </Text>
        <MaterialIcons name="expand-more" size={18} color={Colors.onSurfaceVariant} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          onPress={() => setOpen(false)}
          className="flex-1 bg-black/35 justify-end"
        >
          <Pressable
            onPress={() => undefined}
            className="bg-pure-white rounded-t-sheet border-t border-border p-section gap-compact max-h-[70%]"
          >
            <View className="flex-row items-center justify-between pb-sm border-b border-border">
              <Text className="font-headline text-headline-md text-on-surface">
                Choose {label}
              </Text>
              <Pressable
                onPress={() => setOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close picker"
                className="w-10 h-10 rounded-full bg-pale-mint items-center justify-center"
              >
                <MaterialIcons name="close" size={20} color={Colors.primary} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View className="gap-sm py-sm">
                {options.map((opt) => {
                  const active = opt.value === selectedValue;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => {
                        onSelect(opt.value);
                        setOpen(false);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={`min-h-12 px-standard py-compact rounded-input border flex-row items-center justify-between ${
                        active
                          ? 'bg-soft-mint border-primary'
                          : 'bg-surface border-border active:bg-pale-mint'
                      }`}
                    >
                      <Text className="font-label-bold text-label-lg text-on-surface">
                        {opt.label}
                      </Text>
                      {active ? (
                        <MaterialIcons name="check-circle" size={20} color={Colors.primary} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function TranslatorView({ showBack = false }: { showBack?: boolean }) {
  const router = useRouter();
  const { isSignedIn, getToken } = useAppAuth();
  const {
    messageInput,
    aiResult,
    editableSemantic,
    sourceMode,
    isTranslating,
    errorMessage,
    setMessageInput,
    setTranslating,
    setTranslationSuccess,
    setTranslationError,
    updateSemanticField,
    enableManualSelection,
    compileCurrentPattern,
    clearError,
  } = useTranslatorStore();

  const [validationError, setValidationError] = useState<string | null>(null);
  const requestSeqRef = useRef<number>(0);

  const eventOptions = useMemo(
    () =>
      EVENT_TYPES.map((value) => ({
        value,
        label: EVENT_METADATA[value].label,
      })),
    []
  );
  const directionOptions = useMemo(
    () => DIRECTIONS.map((value) => ({ value, label: DIRECTION_LABELS[value] })),
    []
  );
  const distanceOptions = useMemo(
    () => DISTANCES.map((value) => ({ value, label: DISTANCE_LABELS[value] })),
    []
  );
  const urgencyOptions = useMemo(
    () => URGENCIES.map((value) => ({ value, label: URGENCY_LABELS[value] })),
    []
  );

  const handleUnderstandMessage = async () => {
    if (isTranslating) return;
    setValidationError(null);
    clearError();

    const parsed = MessageInputSchema.safeParse({ message: messageInput });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Please enter a valid message.');
      return;
    }

    const requestId = ++requestSeqRef.current;
    setTranslating(true);

    try {
      const token = isSignedIn ? await getToken() : null;
      const interpretation = await defaultTranslatorProvider.translateMessage(
        parsed.data.message,
        { authToken: token }
      );
      if (requestId !== requestSeqRef.current) return;
      setTranslationSuccess(parsed.data.message, interpretation);
    } catch (err) {
      if (requestId !== requestSeqRef.current) return;
      if (err instanceof TranslatorServiceError) {
        setTranslationError(err.message);
      } else {
        setTranslationError(
          "We couldn't understand that message right now. Try again or pick the meaning below."
        );
      }
    }
  };

  const handleGeneratePattern = () => {
    compileCurrentPattern();
    router.push('/translator/result');
  };

  const confidencePercent = aiResult ? Math.round(aiResult.confidence * 100) : null;
  const needsReview =
    Boolean(aiResult?.requiresConfirmation) || editableSemantic.eventType === 'unknown';

  return (
    <ScreenContainer bottomInsetPad={104}>
      <AppHeader
        title="Create Haptic Message"
        subtitle="Describe what you want someone to feel."
        showBack={showBack}
        badgeText={aiResult ? 'Step 2 of 2' : 'Step 1 of 2'}
        badgeTone="sky"
      />

      <View className="px-section gap-section">
        <MessageInput
          value={messageInput}
          onChangeText={(txt) => {
            setValidationError(null);
            setMessageInput(txt);
          }}
          onClear={() => {
            setValidationError(null);
            setMessageInput('');
          }}
          placeholder="Type any instruction, alert, or status update..."
          error={validationError}
        />

        <View className="gap-sm">
          <Text className="font-label text-label-md text-on-surface-variant">Try an example</Text>
          <View className="flex-row flex-wrap gap-sm">
            {EXAMPLE_MESSAGES.map((example) => (
              <CategoryChip
                key={example}
                label={example}
                selected={messageInput.trim() === example}
                onPress={() => {
                  setValidationError(null);
                  setMessageInput(example);
                }}
              />
            ))}
          </View>
        </View>

        <View className="gap-sm">
          <PrimaryButton
            label={isTranslating ? 'Understanding...' : 'Understand Message'}
            icon="psychology"
            loading={isTranslating}
            onPress={handleUnderstandMessage}
          />
          {!aiResult ? (
            <SecondaryButton
              label="Select Meaning Manually"
              icon="tune"
              tone="mint"
              onPress={() => {
                clearError();
                enableManualSelection();
              }}
            />
          ) : null}
        </View>

        {isTranslating ? <LoadingState message="Understanding your message..." /> : null}

        {errorMessage ? (
          <ErrorState
            title="Couldn't read that message"
            message={errorMessage}
            retryLabel="Try Again"
            onRetry={handleUnderstandMessage}
            secondaryLabel="Choose Meaning Manually"
            onSecondary={() => {
              clearError();
              enableManualSelection();
            }}
          />
        ) : null}

        {aiResult ? (
          <View className="bg-pure-white border border-border rounded-md p-section gap-standard">
            <View className="flex-row items-center justify-between gap-compact">
              <View className="flex-row items-center gap-sm flex-1">
                <View className="w-8 h-8 rounded-sm bg-soft-sky items-center justify-center">
                  <MaterialIcons name="hub" size={18} color={Colors.onSoftSky} />
                </View>
                <Text className="font-headline text-headline-sm text-on-surface" numberOfLines={1}>
                  Message Details
                </Text>
              </View>

              <View
                className={`px-compact py-minimal rounded-full ${
                  sourceMode === 'manual' ? 'bg-soft-mint' : 'bg-soft-sky'
                }`}
              >
                <Text
                  className={`font-label text-label-sm ${
                    sourceMode === 'manual' ? 'text-on-soft-mint' : 'text-on-soft-sky'
                  }`}
                >
                  {sourceMode === 'manual'
                    ? 'Manual Choice'
                    : `Auto · ${confidencePercent}%`}
                </Text>
              </View>
            </View>

            <Text className="font-body text-body-sm text-on-surface-variant">
              Check or adjust the details below before creating your vibration pattern.
            </Text>

            {needsReview ? (
              <Toast
                tone="warning"
                message={
                  editableSemantic.eventType === 'unknown'
                    ? "We couldn't match a specific pattern. Pick an Event Type below to create your vibration."
                    : 'Please double-check these details — the message could mean more than one thing.'
                }
              />
            ) : null}

            <View className="gap-compact">
              <View className="flex-row gap-compact">
                <SemanticPickerField
                  label="Event Type"
                  valueLabel={EVENT_METADATA[editableSemantic.eventType].label}
                  options={eventOptions}
                  selectedValue={editableSemantic.eventType}
                  onSelect={(val) => updateSemanticField('eventType', val as SemanticMeaning['eventType'])}
                />
                <SemanticPickerField
                  label="Direction"
                  valueLabel={DIRECTION_LABELS[editableSemantic.direction]}
                  options={directionOptions}
                  selectedValue={editableSemantic.direction}
                  onSelect={(val) => updateSemanticField('direction', val as SemanticMeaning['direction'])}
                />
              </View>

              <View className="flex-row gap-compact">
                <SemanticPickerField
                  label="Distance"
                  valueLabel={DISTANCE_LABELS[editableSemantic.distance]}
                  options={distanceOptions}
                  selectedValue={editableSemantic.distance}
                  onSelect={(val) => updateSemanticField('distance', val as SemanticMeaning['distance'])}
                />
                <SemanticPickerField
                  label="Urgency"
                  valueLabel={URGENCY_LABELS[editableSemantic.urgency]}
                  options={urgencyOptions}
                  selectedValue={editableSemantic.urgency}
                  onSelect={(val) => updateSemanticField('urgency', val as SemanticMeaning['urgency'])}
                />
              </View>
            </View>

            <View className="gap-sm pt-minimal">
              <PrimaryButton
                label="Generate Pattern"
                icon="vibration"
                onPress={handleGeneratePattern}
              />
              <SecondaryButton
                label="Check Meaning Again"
                icon="refresh"
                disabled={isTranslating}
                onPress={handleUnderstandMessage}
              />
            </View>
          </View>
        ) : null}
      </View>
    </ScreenContainer>
  );
}
