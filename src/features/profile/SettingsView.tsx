import React from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppHeader } from '@/components/ui/AppHeader';
import { SecondaryButton, SectionHeader } from '@/components/ui/Buttons';
import { Toast } from '@/components/ui/InteractiveControls';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { encodeSemanticMeaning } from '@/features/haptics/engine/encoder';
import { playHapticPattern } from '@/features/haptics/playback/coordinator';
import { LearningDifficulty } from '@/schemas/learning';
import { usePlaybackStore } from '@/store/playbackStore';
import { usePreferencesStore } from '@/store/preferencesStore';
import { Colors } from '@/theme/tokens';
import { PatternSpeed } from '@/types/haptics';

const STRENGTH_OPTIONS = [
  { label: 'Gentle', value: 0.5 },
  { label: 'Balanced', value: 0.75 },
  { label: 'Strong', value: 1.0 },
] as const;

const SPEED_OPTIONS: { label: string; value: PatternSpeed }[] = [
  { label: 'Slow', value: 'slow' },
  { label: 'Normal', value: 'normal' },
  { label: 'Fast', value: 'fast' },
];

export function SettingsView({ showBack = true }: { showBack?: boolean }) {
  const router = useRouter();
  const {
    vibrationEnabled,
    vibrationStrength,
    patternSpeed,
    defaultRepetition,
    quietHoursEnabled,
    quietHoursStartHour,
    quietHoursEndHour,
    emergencyOverrideQuietHours,
    preferredDifficulty,
    soundFeedbackEnabled,
    reducedMotion,
    hapticPreviewEnabled,
    updatePreferences,
  } = usePreferencesStore();

  const capabilities = usePlaybackStore((s) => s.capabilities);
  const lastAdaptationNote = usePlaybackStore((s) => s.lastAdaptationNote);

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
    <ScreenContainer bottomInsetPad={showBack ? 40 : 96}>
      <AppHeader title="Haptic & Accessibility Settings" showBack={showBack} />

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

            {lastAdaptationNote ? <Toast message={lastAdaptationNote} tone="info" /> : null}
          </View>

          <View className="gap-sm pt-sm border-t border-border">
            <Text className="font-label-bold text-label-md text-on-surface">
              Pattern Speed
            </Text>
            <Text className="font-body text-body-sm text-on-surface-variant">
              Slow down vibrations for easier recognition or speed up quick cues.
            </Text>
            <View className="flex-row gap-sm" accessibilityRole="radiogroup">
              {SPEED_OPTIONS.map((opt) => {
                const active = patternSpeed === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => updatePreferences({ patternSpeed: opt.value })}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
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
          </View>

          <View className="gap-sm pt-sm border-t border-border">
            <Text className="font-label-bold text-label-md text-on-surface">
              Pattern Repetition
            </Text>
            <View className="flex-row gap-sm" accessibilityRole="radiogroup">
              {([1, 2, 3] as const).map((rep) => {
                const active = defaultRepetition === rep;
                return (
                  <Pressable
                    key={rep}
                    onPress={() => updatePreferences({ defaultRepetition: rep })}
                    accessibilityRole="radio"
                    accessibilityLabel={`Repeat ${rep} ${rep === 1 ? 'time' : 'times'}`}
                    accessibilityState={{ checked: active }}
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
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      {rep}x
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View className="bg-pure-white border border-border rounded-md p-standard gap-standard">
          <View className="flex-row items-center justify-between gap-compact">
            <View className="flex-1 gap-minimal">
              <Text className="font-label-bold text-label-lg text-on-surface">
                Quiet Hours ({String(quietHoursStartHour).padStart(2, '0')}:00 –{' '}
                {String(quietHoursEndHour).padStart(2, '0')}:00)
              </Text>
              <Text className="font-body text-body-sm text-on-surface-variant">
                Silence routine notification vibrations overnight while keeping manual practice active.
              </Text>
            </View>
            <Switch
              value={quietHoursEnabled}
              accessibilityLabel="Enable Quiet Hours"
              onValueChange={(val) => updatePreferences({ quietHoursEnabled: val })}
              trackColor={{ false: Colors.border, true: Colors.sageGreen }}
              thumbColor={quietHoursEnabled ? Colors.primary : Colors.pureWhite}
            />
          </View>

          {quietHoursEnabled ? (
            <View className="flex-row items-center justify-between gap-compact pt-sm border-t border-border">
              <View className="flex-1 gap-minimal">
                <Text className="font-label-bold text-label-md text-on-surface">
                  Allow Emergency Alerts During Quiet Hours
                </Text>
                <Text className="font-body text-body-sm text-on-surface-variant">
                  Critical safety alerts still vibrate even while Quiet Hours are on.
                </Text>
              </View>
              <Switch
                value={emergencyOverrideQuietHours}
                accessibilityLabel="Allow Emergency Alerts During Quiet Hours"
                onValueChange={(val) => updatePreferences({ emergencyOverrideQuietHours: val })}
                trackColor={{ false: Colors.border, true: Colors.sageGreen }}
                thumbColor={emergencyOverrideQuietHours ? Colors.primary : Colors.pureWhite}
              />
            </View>
          ) : null}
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

        {/* Quick Navigation to Tools, History & Account */}
        <View className="bg-pure-white border border-border rounded-md p-standard gap-compact">
          <SectionHeader title="Tools, History & Account" />
          <View className="gap-sm">
            {[
              {
                label: 'Message Translator',
                sub: 'Convert text notifications or phrases into tactile patterns',
                icon: 'translate' as const,
                route: '/translator',
              },
              {
                label: 'Pattern Library',
                sub: 'Browse all official HapticLang signals and meanings',
                icon: 'grid-view' as const,
                route: '/patterns',
              },
              {
                label: 'Custom Pattern Editor',
                sub: 'Design and test your own vibration sequences',
                icon: 'tune' as const,
                route: '/patterns/custom',
              },
              {
                label: 'Translation History',
                sub: 'Replay and manage past message conversions',
                icon: 'history' as const,
                route: '/(tabs)/history',
              },
              {
                label: 'Profile & Cloud Backup',
                sub: 'Hardware diagnostics, local storage wipe & optional sync',
                icon: 'person' as const,
                route: '/profile',
              },
            ].map((item) => (
              <Pressable
                key={item.route}
                onPress={() => router.push(item.route as never)}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                className="min-h-12 px-compact py-sm rounded-input border border-border bg-surface flex-row items-center justify-between gap-compact active:bg-pale-mint"
              >
                <View className="flex-row items-center gap-compact flex-1">
                  <View className="w-9 h-9 rounded-sm bg-soft-mint items-center justify-center">
                    <MaterialIcons name={item.icon} size={18} color={Colors.primary} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-label-bold text-label-md text-on-surface">
                      {item.label}
                    </Text>
                    <Text className="font-body text-body-sm text-on-surface-variant">
                      {item.sub}
                    </Text>
                  </View>
                </View>
                <MaterialIcons name="chevron-right" size={20} color={Colors.onSurfaceVariant} />
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </ScreenContainer>
  );
}
