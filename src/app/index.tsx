import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { HapticLangLogoMark } from '@/components/ui/AppHeader';
import { usePreferencesStore } from '@/store/preferencesStore';
import { Colors } from '@/theme/tokens';

export default function SplashGateScreen() {
  const router = useRouter();
  const hydrated = usePreferencesStore((s) => s.hydrated);
  const onboardingCompleted = usePreferencesStore((s) => s.onboardingCompleted);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      if (onboardingCompleted) {
        router.replace('/(tabs)');
      } else {
        router.replace('/(onboarding)/welcome');
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [hydrated, onboardingCompleted, router]);

  return (
    <View className="flex-1 bg-surface items-center justify-center px-lg gap-lg">
      <HapticLangLogoMark size={72} />
      <View className="items-center gap-sm">
        <Text className="font-display text-display-lg-mobile text-on-surface">HapticLang</Text>
        <Text className="font-body text-body-md text-on-surface-variant text-center">
          Feel Information. Understand Without Looking.
        </Text>
      </View>

      <View className="flex-row items-end gap-sm h-10 pt-sm" accessibilityElementsHidden>
        <View className="w-3 h-5 rounded-sm bg-sage-green" />
        <View className="w-2 h-1.5 rounded-sm bg-soft-mint" />
        <View className="w-3 h-5 rounded-sm bg-sage-green" />
        <View className="w-2 h-1.5 rounded-sm bg-soft-mint" />
        <View className="w-6 h-8 rounded-sm bg-primary" />
      </View>

      <ActivityIndicator size="small" color={Colors.primary} />
    </View>
  );
}
