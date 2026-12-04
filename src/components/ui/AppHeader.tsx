import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors } from '@/theme/tokens';

export function HapticLangLogoMark({ size = 40 }: { size?: number }) {
  return (
    <View
      className="rounded-sm bg-soft-mint border border-border flex-row items-center justify-center gap-[3px]"
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View className="w-[2.5px] h-2.5 rounded-full bg-primary" />
      <View className="w-[2.5px] h-4 rounded-full bg-primary" />
      <View className="w-[2.5px] h-3 rounded-full bg-primary" />
      <View className="w-[2.5px] h-2 rounded-full bg-primary" />
    </View>
  );
}

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  backLabel?: string;
  onBack?: () => void;
  badgeText?: string;
  badgeTone?: 'mint' | 'sky' | 'warning';
  rightSlot?: React.ReactNode;
  showBrand?: boolean;
}

export function AppHeader({
  title,
  subtitle,
  showBack = false,
  backLabel = 'Go back',
  onBack,
  badgeText,
  badgeTone = 'mint',
  rightSlot,
  showBrand = false,
}: AppHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const badgeBg =
    badgeTone === 'sky'
      ? 'bg-soft-sky'
      : badgeTone === 'warning'
        ? 'bg-pale-mint border border-warning'
        : 'bg-soft-mint';
  const badgeTextColor =
    badgeTone === 'sky'
      ? 'text-on-soft-sky'
      : badgeTone === 'warning'
        ? 'text-on-warning'
        : 'text-on-soft-mint';

  if (showBack) {
    return (
      <View className="px-section pt-standard pb-standard flex-row items-center justify-between gap-compact">
        <View className="flex-row items-center gap-compact flex-1">
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            className="w-11 h-11 rounded-full bg-pale-mint border border-border items-center justify-center active:bg-soft-mint"
          >
            <MaterialIcons name="arrow-back" size={20} color={Colors.primary} />
          </Pressable>
          <View className="flex-1">
            <Text
              className="font-headline text-headline-md text-on-surface"
              numberOfLines={1}
              accessibilityRole="header"
            >
              {title}
            </Text>
            {subtitle ? (
              <Text className="font-body text-body-sm text-on-surface-variant" numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {badgeText ? (
          <View className={`px-compact py-minimal rounded-full ${badgeBg}`}>
            <Text className={`font-label text-label-sm ${badgeTextColor}`}>{badgeText}</Text>
          </View>
        ) : null}
        {rightSlot}
      </View>
    );
  }

  return (
    <View className="px-section pt-standard pb-standard gap-compact">
      {showBrand ? (
        <View className="flex-row items-center justify-between gap-compact">
          <View className="flex-row items-center gap-compact">
            <HapticLangLogoMark />
            <Text className="font-headline text-headline-sm text-on-surface">HapticLang</Text>
          </View>
          {rightSlot}
        </View>
      ) : null}

      <View className="flex-row items-start justify-between gap-compact">
        <View className="flex-1 gap-minimal">
          <Text
            className="font-headline text-headline-lg text-on-surface"
            accessibilityRole="header"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text className="font-body text-body-md text-on-surface-variant">{subtitle}</Text>
          ) : null}
        </View>
        {!showBrand && badgeText ? (
          <View className={`px-compact py-minimal rounded-full ${badgeBg}`}>
            <Text className={`font-label text-label-sm ${badgeTextColor}`}>{badgeText}</Text>
          </View>
        ) : null}
        {!showBrand ? rightSlot : null}
      </View>
    </View>
  );
}
