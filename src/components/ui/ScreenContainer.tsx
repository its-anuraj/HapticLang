import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ScrollViewProps,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { OfflineBanner } from '@/components/feedback/FeedbackStates';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';

interface ScreenContainerProps {
  children: React.ReactNode;
  scroll?: boolean;
  bottomInsetPad?: number;
  showOfflineBanner?: boolean;
  scrollProps?: Omit<ScrollViewProps, 'children'>;
}

export function ScreenContainer({
  children,
  scroll = true,
  bottomInsetPad = 24,
  showOfflineBanner = true,
  scrollProps,
}: ScreenContainerProps) {
  const { isOffline } = useNetworkStatus();
  const insets = useSafeAreaInsets();
  const resolvedBottomPad = Math.max(bottomInsetPad, insets.bottom + 12);

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {showOfflineBanner && isOffline ? <OfflineBanner /> : null}
        {scroll ? (
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: resolvedBottomPad, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            {...scrollProps}
          >
            {children}
          </ScrollView>
        ) : (
          <View className="flex-1">{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
