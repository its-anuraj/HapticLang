import React from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { SecondaryButton } from '@/components/ui/Buttons';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { encodeSemanticMeaning } from '@/features/haptics/engine/encoder';
import { playHapticPattern } from '@/features/haptics/playback/coordinator';
import { LearningDifficulty } from '@/schemas/learning';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';
import { Colors } from '@/theme/tokens';

const STRENGTH_OPTIONS = [
  { label: 'Gentle', value: 0.5 },
  { label: 'Balanced', value: 0.75 },
  { label: 'Strong', value: 1.0 },
] as const;

export default function SettingsScreen() {
  const {
    vibrationEnabled,
    vibrationStrength,
    preferredDifficulty,
    soundFeedbackEnabled,
    reducedMotion,
    hapticPreviewEnabled,
    updatePreferences,
  } = usePreferencesStore();

  const capabilities = usePlaybackStore((s) => s.capabilities);

  const handlePreviewTest = async () => {
    const sample = encodeSemanticMeaning({
      eventType: 'notification',
      direction: 'none',
      urgency: 'normal',
      distance: 'unknown',
    });
    await playHapticPattern(sample);
  };

  return (
    <ScreenContainer bottomInsetPad={40}>
      <AppHeader title="Haptic & Accessibility Settings" showBack />

      <View className="px-section gap-section">
        <View className="bg-pure-white border border-border rounded-md p-standard gap-standard">
          <View className="flex-row items-center justify-between gap-compact">
            <View className="flex-1 gap-minimal">
              <Text className="font-label-bold text-label-lg text-on-surface">
                Enable Vibration Playback
              </Text>
              <Text className="font-body text-body-sm text-on-surface-variant">
                Turn off to use visual pulse timelines silently without vibrating.
              </Text>
            </View>
            <Switch
              value={vibrationEnabled}
              onValueChange={(val) => updatePreferences({ vibrationEnabled: val })}
              trackColor={{ false: Colors.border, true: Colors.sageGreen }}
              thumbColor={vibrationEnabled ? Colors.primary : Colors.pureWhite}
            />
          </View>

          <View className="gap-sm pt-sm border-t border-border">
            <Text className="font-label-bold text-label-md text-on-surface">
              Preferred Vibration Strength
            </Text>
            <Text className="font-body text-body-sm text-on-surface-variant">
              {capabilities?.hasAmplitudeControl
                ? 'Supported by this device motor (scales pulse amplitude within hardware limits).'
                : 'Your device uses timing-based vibration; amplitude scaling has limited effect.'}
            </Text>
            <View className="flex-row gap-sm">
              {STRENGTH_OPTIONS.map((opt) => {
                const active = Math.abs(vibrationStrength - opt.value) < 0.08;
                return (
                  <Pressable
                    key={opt.label}
                    onPress={() => updatePreferences({ vibrationStrength: opt.value })}
                    className={`flex-1 min-h-11 rounded-input border items-center justify-center ${
                      active
                        ? 'bg-primary border-primary'
                        : 'bg-surface border-border active:bg-pale-mint'
                    }`}
                  >
                    <Text
                      className={`font-label-bold text-label-md ${
                        active ? 'text-on-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <SecondaryButton
              label="Test Current Feel"
              icon="vibration"
              tone="mint"
              compact
              onPress={handlePreviewTest}
            />
          </View>
        </View>

        <View className="bg-pure-white border border-border rounded-md p-standard gap-standard">
          <View className="flex-row items-center justify-between gap-compact">
            <View className="flex-1 gap-minimal">
              <Text className="font-label-bold text-label-lg text-on-surface">
                Haptic Confirmation Cue
              </Text>
              <Text className="font-body text-body-sm text-on-surface-variant">
                Trigger a light selection pulse when starting a pattern.
              </Text>
            </View>
            <Switch
              value={soundFeedbackEnabled}
              onValueChange={(val) => updatePreferences({ soundFeedbackEnabled: val })}
              trackColor={{ false: Colors.border, true: Colors.sageGreen }}
              thumbColor={soundFeedbackEnabled ? Colors.primary : Colors.pureWhite}
            />
          </View>

          <View className="flex-row items-center justify-between gap-compact pt-sm border-t border-border">
            <View className="flex-1 gap-minimal">
              <Text className="font-label-bold text-label-lg text-on-surface">
                Reduced Motion
              </Text>
              <Text className="font-body text-body-sm text-on-surface-variant">
                Minimizes visual transitions while keeping tactile timelines clear.
              </Text>
            </View>
            <Switch
              value={reducedMotion}
              onValueChange={(val) => updatePreferences({ reducedMotion: val })}
              trackColor={{ false: Colors.border, true: Colors.sageGreen }}
              thumbColor={reducedMotion ? Colors.primary : Colors.pureWhite}
            />
          </View>

          <View className="flex-row items-center justify-between gap-compact pt-sm border-t border-border">
            <View className="flex-1 gap-minimal">
              <Text className="font-label-bold text-label-lg text-on-surface">
                Auto-Preview Highlights
              </Text>
              <Text className="font-body text-body-sm text-on-surface-variant">
                Highlight individual pulse bars as vibrations play.
              </Text>
            </View>
            <Switch
              value={hapticPreviewEnabled}
              onValueChange={(val) => updatePreferences({ hapticPreviewEnabled: val })}
              trackColor={{ false: Colors.border, true: Colors.sageGreen }}
              thumbColor={hapticPreviewEnabled ? Colors.primary : Colors.pureWhite}
            />
          </View>
        </View>

        <View className="bg-pure-white border border-border rounded-md p-standard gap-sm">
          <Text className="font-label-bold text-label-md text-on-surface">
            Default Learning Difficulty
          </Text>
          <View className="flex-row gap-sm">
            {(['beginner', 'intermediate', 'advanced'] as LearningDifficulty[]).map((diff) => {
              const active = preferredDifficulty === diff;
              return (
                <Pressable
                  key={diff}
                  onPress={() => updatePreferences({ preferredDifficulty: diff })}
                  className={`flex-1 min-h-11 rounded-input border items-center justify-center ${
                    active ? 'bg-primary border-primary' : 'bg-surface border-border'
                  }`}
                >
                  <Text
                    className={`font-label-bold text-label-sm ${
                      active ? 'text-on-primary' : 'text-on-surface-variant'
                    }`}
                  >
                    {diff.charAt(0).toUpperCase() + diff.slice(1)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </ScreenContainer>
  );
}
