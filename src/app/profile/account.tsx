import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/feedback/FeedbackStates';
import { AppHeader } from '@/components/ui/AppHeader';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { ConfirmationModal, Toast } from '@/components/ui/InteractiveControls';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { clearAllLocalUserData } from '@/database/repositories';
import { useAppAuth } from '@/features/auth/AuthContext';
import { deleteAllCloudUserData } from '@/services/sync/syncService';

export default function AccountManagementScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isSignedIn, userId, displayName, email, getToken, signOut, deleteAccount } = useAppAuth();

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (!isSignedIn || !userId) {
    return (
      <ScreenContainer>
        <AppHeader title="Account" showBack />
        <View className="px-section pt-lg">
          <EmptyState
            icon="person-outline"
            title="Using Guest Mode"
            description="Sign in with Clerk to manage cloud account sync and profile details."
            actionLabel="Sign In"
            onAction={() => router.replace('/auth/sign-in')}
          />
        </View>
      </ScreenContainer>
    );
  }

  const handleSignOut = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await signOut();
      router.replace('/profile');
    } catch {
      setNotice("We couldn't sign you out right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (busy) return;
    setConfirmDeleteOpen(false);
    setBusy(true);
    setNotice(null);

    const cloudResult = await deleteAllCloudUserData(getToken, userId);
    if (!cloudResult.success) {
      setBusy(false);
      setNotice(cloudResult.message);
      return;
    }

    const clerkResult = await deleteAccount();
    if (!clerkResult.ok) {
      setBusy(false);
      setNotice(clerkResult.message);
      return;
    }

    await clearAllLocalUserData();
    await queryClient.invalidateQueries();
    setBusy(false);
    router.replace('/(tabs)');
  };

  return (
    <ScreenContainer>
      <AppHeader title="Account" showBack />

      <View className="px-section gap-section">
        <View className="bg-pure-white border border-border rounded-md p-section gap-compact">
          <Text className="font-headline text-headline-sm text-on-surface">
            Your Profile Details
          </Text>
          <Text className="font-body text-body-md text-on-surface">
            Name: {displayName || 'Not set'}
          </Text>
          <Text className="font-body text-body-md text-on-surface-variant">
            Email: {email || 'Not set'}
          </Text>
          <Text className="font-label text-label-xs text-muted-text">Account ID: {userId}</Text>
        </View>

        {notice ? <Toast message={notice} tone="error" /> : null}

        <View className="gap-sm">
          <SecondaryButton label="Sign Out" icon="logout" disabled={busy} onPress={handleSignOut} />
          <PrimaryButton
            label={busy ? 'Removing Account...' : 'Delete Account & Data'}
            icon="delete-forever"
            variant="danger"
            loading={busy}
            onPress={() => setConfirmDeleteOpen(true)}
          />
        </View>
      </View>

      <ConfirmationModal
        visible={confirmDeleteOpen}
        title="Delete Account Permanently?"
        message="This permanently removes your Clerk account, cloud synced patterns/history/learning records, and local device records."
        confirmLabel="Delete Permanently"
        destructive
        onConfirm={handleDeleteAccount}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </ScreenContainer>
  );
}
