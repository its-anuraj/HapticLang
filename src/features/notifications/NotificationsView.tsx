import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { EmptyState } from '@/components/feedback/FeedbackStates';
import { AppHeader } from '@/components/ui/AppHeader';
import { PrimaryButton, SecondaryButton, SectionHeader } from '@/components/ui/Buttons';
import { CategoryChip, ConfirmationModal, Toast } from '@/components/ui/InteractiveControls';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { STANDARD_SIGNALS } from '@/features/haptics/codebook/signals';
import { playStandardSignal, stopPlayback } from '@/features/haptics/playback/coordinator';
import { VoiceNavigationCard } from '@/features/notifications/components/VoiceNavigationCard';
import {
  useClearNotificationEventsMutation,
  useNotificationEvents,
} from '@/hooks/useDataQueries';
import { usePlaybackLifecycle } from '@/hooks/usePlaybackLifecycle';
import { NotificationCategory, NotificationDeliveryStatus } from '@/schemas/notification';
import { useNotificationStore } from '@/store/notificationStore';
import { usePlaybackStore } from '@/store/playbackStore';
import { Colors } from '@/theme/tokens';
import { formatRelativeTimestamp } from '@/utils/date';

type FilterChip = 'all' | 'emergency' | 'incoming_call' | 'messages' | 'navigation' | 'other';

const FILTER_OPTIONS: { id: FilterChip; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'emergency', label: 'Emergency' },
  { id: 'incoming_call', label: 'Calls' },
  { id: 'messages', label: 'Messages' },
  { id: 'navigation', label: 'Navigation' },
  { id: 'other', label: 'Other' },
];

function formatCategoryLabel(category: NotificationCategory): string {
  switch (category) {
    case 'incoming_call':
      return 'Incoming Call';
    case 'important_message':
      return 'Important Msg';
    case 'app_alert':
      return 'App Alert';
    case 'emergency':
      return 'Emergency';
    case 'navigation':
      return 'Navigation';
    case 'reminder':
      return 'Reminder';
    case 'message':
      return 'Message';
    case 'general':
      return 'General';
  }
}

function formatDeliveryLabel(status: NotificationDeliveryStatus): string {
  switch (status) {
    case 'played':
      return 'Played';
    case 'queued':
      return 'Queued';
    case 'handled_in_background':
      return 'Background Fallback';
    case 'muted_quiet_hours':
      return 'Muted (Quiet Hours)';
    case 'muted_settings':
      return 'Muted (Vibration Off)';
    case 'fallback_uncertain':
      return 'Safety Fallback';
    case 'dismissed':
      return 'Dismissed';
    case 'deduplicated':
      return 'Deduplicated';
  }
}

function matchesCategoryFilter(category: NotificationCategory, filter: FilterChip): boolean {
  if (filter === 'all') return true;
  if (filter === 'messages') return category === 'message' || category === 'important_message';
  if (filter === 'other') return category === 'reminder' || category === 'app_alert' || category === 'general';
  return category === filter;
}

export function NotificationsView({ showBack = true }: { showBack?: boolean }) {
  const playbackOwnerId = usePlaybackLifecycle('screen_notifications');

  const {
    status,
    installedApps,
    loadingStatus,
    loadingApps,
    lastError,
    refreshStatus,
    loadInstalledApps,
    toggleAppPackage,
    selectRecommendedApps,
    setMonitoringEnabled,
    setBackgroundHapticsEnabled,
    setEmergencyPassThrough,
    openAccessSettings,
    openBatterySettings,
    rebindService,
  } = useNotificationStore();

  const { data: events = [], isLoading: loadingEvents } = useNotificationEvents();
  const clearEventsMutation = useClearNotificationEventsMutation();

  const playbackStatus = usePlaybackStore((s) => s.status);
  const activePatternId = usePlaybackStore((s) => s.activePatternId);

  const [filter, setFilter] = useState<FilterChip>('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [appQuery, setAppQuery] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'success' | 'info' | 'warning' | 'error'>('info');

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const filteredEvents = useMemo(
    () => events.filter((item) => matchesCategoryFilter(item.category, filter)),
    [events, filter]
  );

  const filteredApps = useMemo(() => {
    const q = appQuery.trim().toLowerCase();
    if (!q) return installedApps;
    return installedApps.filter(
      (app) =>
        app.appName.toLowerCase().includes(q) ||
        app.packageName.toLowerCase().includes(q)
    );
  }, [installedApps, appQuery]);

  const handleOpenPicker = async () => {
    setPickerOpen(true);
    if (status.supported && installedApps.length === 0) {
      await loadInstalledApps();
    }
  };

  const handleSelectRecommended = async () => {
    await selectRecommendedApps();
    setToastTone('success');
    setToastMessage('Recommended communication, navigation, and calendar apps added.');
  };

  const handleRebind = async () => {
    const ok = await rebindService();
    setToastTone(ok ? 'success' : 'warning');
    setToastMessage(
      ok
        ? 'Requested Android notification service reconnection.'
        : 'Could not request rebind. Ensure Notification Access is enabled first.'
    );
  };

  const handleClearLog = async () => {
    setConfirmClearOpen(false);
    await clearEventsMutation.mutateAsync();
    setToastTone('info');
    setToastMessage('Local notification log cleared.');
  };

  const headerBadge = !status.supported
    ? 'Build Req'
    : !status.permissionGranted
      ? 'Needs Access'
      : status.serviceConnected
        ? 'Listening'
        : 'Rebind';

  const headerBadgeTone = !status.supported
    ? 'sky'
    : !status.permissionGranted || !status.serviceConnected
      ? 'warning'
      : 'mint';

  return (
    <ScreenContainer bottomInsetPad={showBack ? 40 : 96}>
      <AppHeader
        title="Notifications"
        subtitle="On-device Android tactile alerts"
        showBack={showBack}
        badgeText={headerBadge}
        badgeTone={headerBadgeTone}
      />

      <View className="px-section gap-section">
        {toastMessage ? <Toast message={toastMessage} tone={toastTone} /> : null}
        {lastError ? <Toast message={lastError} tone="error" /> : null}

        {/* Service & Permission Status */}
        <View
          className="bg-pure-white border border-border rounded-md p-standard gap-standard"
          accessibilityLiveRegion="polite"
        >
          <View className="flex-row items-center justify-between gap-compact">
            <View className="flex-row items-center gap-compact flex-1">
              <View className="w-10 h-10 rounded-sm bg-soft-mint items-center justify-center">
                <MaterialIcons
                  name={
                    !status.supported
                      ? 'phonelink-setup'
                      : status.permissionGranted
                        ? 'notifications-active'
                        : 'notifications-off'
                  }
                  size={22}
                  color={Colors.primary}
                />
              </View>
              <View className="flex-1 gap-minimal">
                <Text className="font-headline text-headline-sm text-on-surface">
                  {!status.supported
                    ? 'Android Native Listener Unavailable Here'
                    : !status.permissionGranted
                      ? 'Notification Access Required'
                      : status.serviceConnected
                        ? 'Notification Listener Active'
                        : 'Permission Granted — Service Disconnected'}
                </Text>
                <Text className="font-body text-body-sm text-on-surface-variant">
                  {!status.supported
                    ? 'Live Android notification monitoring requires the Android dev client or APK build. Web, iOS, and Expo Go cannot host Android NotificationListenerService.'
                    : !status.permissionGranted
                      ? 'Enable HapticLang under Android Notification Access settings to translate allowed notifications into vibration patterns locally.'
                      : status.serviceConnected
                        ? 'Notifications from selected apps are classified privately on your device.'
                        : 'Android paused the listener binding. Tap Rebind Listener Service or toggle access off and on.'}
                </Text>
              </View>
            </View>
          </View>

          {status.supported ? (
            <View className="gap-sm">
              {!status.permissionGranted ? (
                <PrimaryButton
                  label="Open Notification Access Settings"
                  icon="settings"
                  onPress={() => void openAccessSettings()}
                />
              ) : !status.serviceConnected ? (
                <PrimaryButton
                  label="Rebind Listener Service"
                  icon="refresh"
                  onPress={() => void handleRebind()}
                />
              ) : null}

              <View className="flex-row gap-sm">
                <View className="flex-1">
                  <SecondaryButton
                    label={loadingStatus ? 'Checking...' : 'Refresh Status'}
                    icon="sync"
                    compact
                    onPress={() => void refreshStatus()}
                  />
                </View>
                {status.permissionGranted && !status.batteryOptimizationIgnored ? (
                  <View className="flex-1">
                    <SecondaryButton
                      label="Battery Settings"
                      icon="battery-alert"
                      tone="mint"
                      compact
                      onPress={() => void openBatterySettings()}
                    />
                  </View>
                ) : null}
              </View>

              {status.permissionGranted ? (
                <View className="bg-pale-mint border border-border rounded-input p-compact flex-row items-center gap-sm">
                  <MaterialIcons
                    name={status.batteryOptimizationIgnored ? 'verified' : 'info-outline'}
                    size={18}
                    color={status.batteryOptimizationIgnored ? Colors.primary : Colors.warning}
                  />
                  <Text className="font-body text-body-sm text-on-surface flex-1">
                    {status.batteryOptimizationIgnored
                      ? 'Unrestricted background battery is active so alerts remain reliable when the screen is off.'
                      : 'Android battery optimization may delay background alerts. Exempt HapticLang in Battery Settings for reliability.'}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Monitoring & Safety Controls */}
        <View className="bg-pure-white border border-border rounded-md p-standard gap-standard">
          <SectionHeader title="Monitoring Rules" />

          <View className="flex-row items-center justify-between gap-compact">
            <View className="flex-1 gap-minimal">
              <Text className="font-label-bold text-label-md text-on-surface">
                Monitor Selected Apps
              </Text>
              <Text className="font-body text-body-sm text-on-surface-variant">
                Convert incoming notifications from your allowlist into tactile alerts.
              </Text>
            </View>
            <Switch
              value={status.monitoringEnabled}
              disabled={!status.supported}
              onValueChange={(val) => void setMonitoringEnabled(val)}
              trackColor={{ false: Colors.border, true: Colors.sageGreen }}
              thumbColor={status.monitoringEnabled ? Colors.primary : Colors.pureWhite}
              accessibilityLabel="Monitor Selected Apps"
            />
          </View>

          <View className="flex-row items-center justify-between gap-compact pt-sm border-t border-border">
            <View className="flex-1 gap-minimal">
              <Text className="font-label-bold text-label-md text-on-surface">
                Background Vibrator Fallback
              </Text>
              <Text className="font-body text-body-sm text-on-surface-variant">
                Play category tactile cues directly in Android when HapticLang is closed.
              </Text>
            </View>
            <Switch
              value={status.backgroundHapticsEnabled}
              disabled={!status.supported}
              onValueChange={(val) => void setBackgroundHapticsEnabled(val)}
              trackColor={{ false: Colors.border, true: Colors.sageGreen }}
              thumbColor={status.backgroundHapticsEnabled ? Colors.primary : Colors.pureWhite}
              accessibilityLabel="Background Vibrator Fallback"
            />
          </View>

          <View className="flex-row items-center justify-between gap-compact pt-sm border-t border-border">
            <View className="flex-1 gap-minimal">
              <Text className="font-label-bold text-label-md text-on-surface">
                Emergency Pass-Through
              </Text>
              <Text className="font-body text-body-sm text-on-surface-variant">
                Allow critical weather, cell broadcast, or alarm alerts even if their app is unselected.
              </Text>
            </View>
            <Switch
              value={status.emergencyPassThrough}
              disabled={!status.supported}
              onValueChange={(val) => void setEmergencyPassThrough(val)}
              trackColor={{ false: Colors.border, true: Colors.sageGreen }}
              thumbColor={status.emergencyPassThrough ? Colors.primary : Colors.pureWhite}
              accessibilityLabel="Emergency Pass-Through"
            />
          </View>
        </View>

        {/* Voice Feedback & Push-to-Talk Nav Commands */}
        <VoiceNavigationCard />

        {/* Monitored Apps Allowlist */}
        <View className="bg-pure-white border border-border rounded-md p-standard gap-compact">
          <SectionHeader
            title="Monitored Apps"
            actionLabel="Choose Apps"
            onAction={() => void handleOpenPicker()}
          />
          <Text className="font-body text-body-sm text-on-surface-variant">
            {status.monitoredPackages.length === 0
              ? 'No non-emergency apps selected yet. Choose apps like WhatsApp, Messages, Phone, or Maps so unrelated noise stays silent.'
              : `${status.monitoredPackages.length} app${
                  status.monitoredPackages.length === 1 ? '' : 's'
                } allowed to trigger tactile alerts.`}
          </Text>

          {status.monitoredPackages.length > 0 ? (
            <View className="flex-row flex-wrap gap-sm">
              {status.monitoredPackages.slice(0, 6).map((pkg) => {
                const match = installedApps.find((a) => a.packageName === pkg);
                return (
                  <View
                    key={pkg}
                    className="px-compact py-minimal rounded-full bg-pale-mint border border-border"
                  >
                    <Text className="font-label text-label-sm text-on-surface">
                      {match?.appName ?? pkg.split('.').slice(-1)[0]}
                    </Text>
                  </View>
                );
              })}
              {status.monitoredPackages.length > 6 ? (
                <View className="px-compact py-minimal rounded-full bg-soft-sky">
                  <Text className="font-label text-label-sm text-on-soft-sky">
                    +{status.monitoredPackages.length - 6} more
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          <View className="flex-row gap-sm pt-minimal">
            <View className="flex-1">
              <SecondaryButton
                label="Choose Apps"
                icon="apps"
                compact
                onPress={() => void handleOpenPicker()}
              />
            </View>
            {status.supported ? (
              <View className="flex-1">
                <SecondaryButton
                  label="Add Recommended"
                  icon="auto-awesome"
                  tone="mint"
                  compact
                  onPress={() => void handleSelectRecommended()}
                />
              </View>
            ) : null}
          </View>
        </View>

        {/* On-Device Notification Event Feed */}
        <View className="gap-compact">
          <SectionHeader
            title="Recent Processed Notifications"
            actionLabel={events.length > 0 ? 'Clear Log' : undefined}
            onAction={events.length > 0 ? () => setConfirmClearOpen(true) : undefined}
          />

          <View className="flex-row flex-wrap gap-sm">
            {FILTER_OPTIONS.map((opt) => (
              <CategoryChip
                key={opt.id}
                label={opt.label}
                selected={filter === opt.id}
                onPress={() => setFilter(opt.id)}
              />
            ))}
          </View>

          {loadingEvents ? (
            <View className="bg-pure-white border border-border rounded-md p-standard flex-row items-center gap-compact">
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text className="font-body text-body-sm text-on-surface-variant">
                Loading on-device notification log...
              </Text>
            </View>
          ) : filteredEvents.length === 0 ? (
            <EmptyState
              icon="notifications-none"
              title="No recorded notifications yet"
              description={
                filter === 'all'
                  ? 'Allowed Android notifications are processed locally and recorded here with their tactile signal and delivery status.'
                  : 'No recorded notifications match this category filter yet.'
              }
            />
          ) : (
            <View className="gap-compact">
              {filteredEvents.map((item) => {
                const signalDef = item.signalId ? STANDARD_SIGNALS[item.signalId] : null;
                const isPlaying =
                  playbackStatus === 'playing' &&
                  signalDef !== null &&
                  activePatternId === signalDef.patternId;

                return (
                  <View
                    key={item.id}
                    accessible
                    accessibilityLabel={`${item.appName}, ${formatCategoryLabel(item.category)}. ${item.title}. ${formatDeliveryLabel(item.deliveryStatus)}.`}
                    className="bg-pure-white border border-border rounded-md p-standard gap-sm"
                  >
                    <View className="flex-row items-center justify-between gap-sm">
                      <View className="flex-row items-center gap-sm flex-1">
                        <View className="px-sm py-minimal rounded-full bg-soft-mint">
                          <Text className="font-label text-label-sm text-on-soft-mint">
                            {formatCategoryLabel(item.category)}
                          </Text>
                        </View>
                        <Text
                          className="font-label-bold text-label-md text-on-surface flex-1"
                          numberOfLines={1}
                        >
                          {item.appName}
                        </Text>
                      </View>
                      <Text className="font-body text-body-sm text-on-surface-variant">
                        {formatRelativeTimestamp(item.receivedAt)}
                      </Text>
                    </View>

                    <Text className="font-label-bold text-label-lg text-on-surface">
                      {item.title}
                    </Text>

                    {item.bodyPreview ? (
                      <Text
                        className="font-body text-body-sm text-on-surface-variant"
                        numberOfLines={2}
                      >
                        {item.bodyPreview}
                      </Text>
                    ) : null}

                    <View className="flex-row flex-wrap items-center justify-between gap-sm pt-minimal border-t border-border">
                      <View className="flex-row flex-wrap items-center gap-sm flex-1">
                        <View className="px-sm py-minimal rounded-full bg-pale-mint border border-border">
                          <Text className="font-label text-label-sm text-on-surface">
                            {signalDef ? signalDef.name : 'Spoken / Screen Fallback'}
                          </Text>
                        </View>
                        <View className="px-sm py-minimal rounded-full bg-soft-sky">
                          <Text className="font-label text-label-sm text-on-soft-sky">
                            {formatDeliveryLabel(item.deliveryStatus)}
                          </Text>
                        </View>
                        <Text className="font-body text-body-sm text-on-surface-variant">
                          {Math.round(item.confidence * 100)}% conf
                        </Text>
                      </View>

                      {signalDef && item.signalId ? (
                        <Pressable
                          onPress={() => {
                            if (isPlaying) {
                              stopPlayback('stopped', { ownerId: playbackOwnerId });
                            } else if (item.signalId) {
                              void playStandardSignal(item.signalId, {
                                ownerId: playbackOwnerId,
                                source: 'user',
                              });
                            }
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={
                            isPlaying
                              ? `Stop tactile preview for ${signalDef.name}`
                              : `Replay ${signalDef.name} tactile pattern`
                          }
                          className="px-compact py-sm rounded-full bg-primary active:opacity-90 flex-row items-center gap-minimal min-h-10"
                        >
                          <MaterialIcons
                            name={isPlaying ? 'stop' : 'vibration'}
                            size={16}
                            color={Colors.onPrimary}
                          />
                          <Text className="font-label text-label-sm text-on-primary">
                            {isPlaying ? 'Stop' : 'Feel Again'}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* Installed Apps Allowlist Modal */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-pure-white rounded-t-lg border-t border-border p-section max-h-[82%] gap-standard">
            <View className="flex-row items-center justify-between gap-compact">
              <View className="flex-1">
                <Text className="font-headline text-headline-md text-on-surface">
                  Select Monitored Apps
                </Text>
                <Text className="font-body text-body-sm text-on-surface-variant">
                  Only checked apps vibrate unless Emergency Pass-Through triggers.
                </Text>
              </View>
              <Pressable
                onPress={() => setPickerOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close app picker"
                className="w-11 h-11 rounded-full bg-pale-mint border border-border items-center justify-center"
              >
                <MaterialIcons name="close" size={20} color={Colors.onSurface} />
              </Pressable>
            </View>

            {status.supported ? (
              <>
                <TextInput
                  value={appQuery}
                  onChangeText={setAppQuery}
                  placeholder="Search installed apps..."
                  placeholderTextColor={Colors.onSurfaceVariant}
                  accessibilityLabel="Search installed apps"
                  className="bg-surface border border-border rounded-input px-standard py-compact font-body text-body-md text-on-surface"
                />

                {loadingApps ? (
                  <View className="py-lg items-center gap-sm">
                    <ActivityIndicator size="small" color={Colors.primary} />
                    <Text className="font-body text-body-sm text-on-surface-variant">
                      Reading launchable apps on device...
                    </Text>
                  </View>
                ) : (
                  <FlatList
                    data={filteredApps}
                    keyExtractor={(item) => item.packageName}
                    style={{ maxHeight: 360 }}
                    ItemSeparatorComponent={() => <View className="h-2" />}
                    ListEmptyComponent={() => (
                      <Text className="font-body text-body-sm text-on-surface-variant py-standard text-center">
                        No matching installed apps found.
                      </Text>
                    )}
                    renderItem={({ item }) => {
                      const selected = status.monitoredPackages.includes(item.packageName);
                      return (
                        <Pressable
                          onPress={() => void toggleAppPackage(item.packageName)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: selected }}
                          accessibilityLabel={`${item.appName}${item.recommended ? ', recommended' : ''}`}
                          className={`min-h-12 px-standard py-sm rounded-input border flex-row items-center justify-between gap-compact ${
                            selected ? 'bg-pale-mint border-primary' : 'bg-pure-white border-border'
                          }`}
                        >
                          <View className="flex-1 gap-minimal">
                            <View className="flex-row items-center gap-sm">
                              <Text
                                className="font-label-bold text-label-md text-on-surface"
                                numberOfLines={1}
                              >
                                {item.appName}
                              </Text>
                              {item.recommended ? (
                                <View className="px-sm py-minimal rounded-full bg-soft-mint">
                                  <Text className="font-label text-label-sm text-on-soft-mint">
                                    Recommended
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                            <Text
                              className="font-body text-body-sm text-on-surface-variant"
                              numberOfLines={1}
                            >
                              {item.packageName}
                            </Text>
                          </View>
                          <MaterialIcons
                            name={selected ? 'check-box' : 'check-box-outline-blank'}
                            size={24}
                            color={selected ? Colors.primary : Colors.onSurfaceVariant}
                          />
                        </Pressable>
                      );
                    }}
                  />
                )}

                <View className="flex-row gap-sm">
                  <View className="flex-1">
                    <SecondaryButton
                      label="Add Recommended"
                      tone="mint"
                      onPress={() => void handleSelectRecommended()}
                    />
                  </View>
                  <View className="flex-1">
                    <PrimaryButton label="Done" onPress={() => setPickerOpen(false)} />
                  </View>
                </View>
              </>
            ) : (
              <EmptyState
                icon="android"
                title="Android Build Required"
                description="Installed app discovery queries PackageManager inside the Android dev client or APK build. Install the Android build to configure app-specific notifications."
                actionLabel="Close"
                onAction={() => setPickerOpen(false)}
              />
            )}
          </View>
        </View>
      </Modal>

      <ConfirmationModal
        visible={confirmClearOpen}
        title="Clear Notification Log?"
        message="This permanently removes the local on-device history of processed notifications. Your app allowlist stays intact."
        confirmLabel="Clear Log"
        destructive
        onConfirm={() => void handleClearLog()}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </ScreenContainer>
  );
}
