import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { ClerkProvider, useAuth, useClerk, useUser } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { getClientEnv, isClerkConfigured } from '@/schemas/env';

export interface AppAuthContextValue {
  isConfigured: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  displayName: string | null;
  email: string | null;
  avatarUrl: string | null;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ ok: boolean; message: string }>;
}

const GuestFallbackValue: AppAuthContextValue = {
  isConfigured: false,
  isLoaded: true,
  isSignedIn: false,
  userId: null,
  displayName: null,
  email: null,
  avatarUrl: null,
  getToken: async () => null,
  signOut: async () => undefined,
  deleteAccount: async () => ({
    ok: false,
    message: 'No cloud account is signed in.',
  }),
};

const AppAuthContext = createContext<AppAuthContextValue>(GuestFallbackValue);

function ClerkAuthBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { user } = useUser();
  const clerk = useClerk();

  const stableGetToken = useCallback(async () => {
    try {
      return await getToken();
    } catch {
      return null;
    }
  }, [getToken]);

  const signOut = useCallback(async () => {
    await clerk.signOut();
  }, [clerk]);

  const deleteAccount = useCallback(async () => {
    try {
      if (!user) {
        return { ok: false, message: 'No active Clerk user found.' };
      }
      await user.delete();
      return { ok: true, message: 'Account deleted.' };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Unable to delete account right now. Please sign in again and retry.',
      };
    }
  }, [user]);

  const value = useMemo<AppAuthContextValue>(() => {
    const email = user?.primaryEmailAddress?.emailAddress ?? null;
    const displayName =
      user?.fullName?.trim() ||
      user?.firstName?.trim() ||
      (email ? email.split('@')[0] : null);

    return {
      isConfigured: true,
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      userId: userId ?? null,
      displayName,
      email,
      avatarUrl: user?.imageUrl ?? null,
      getToken: stableGetToken,
      signOut,
      deleteAccount,
    };
  }, [isLoaded, isSignedIn, userId, user, stableGetToken, signOut, deleteAccount]);

  return <AppAuthContext.Provider value={value}>{children}</AppAuthContext.Provider>;
}

export function AppAuthProvider({ children }: { children: React.ReactNode }) {
  const env = getClientEnv();
  if (!isClerkConfigured(env)) {
    return (
      <AppAuthContext.Provider value={GuestFallbackValue}>{children}</AppAuthContext.Provider>
    );
  }

  return (
    <ClerkProvider
      publishableKey={env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!}
      tokenCache={tokenCache}
    >
      <ClerkAuthBridge>{children}</ClerkAuthBridge>
    </ClerkProvider>
  );
}

export function useAppAuth(): AppAuthContextValue {
  return useContext(AppAuthContext);
}
