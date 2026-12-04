import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { isClerkAPIResponseError } from '@clerk/expo';
import { useSignIn } from '@clerk/expo/legacy';
import { useRouter } from 'expo-router';
import { AppHeader } from '@/components/ui/AppHeader';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { InputField } from '@/components/ui/InputField';
import { Toast } from '@/components/ui/InteractiveControls';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppAuth } from '@/features/auth/AuthContext';

function ClerkSignInForm() {
  const router = useRouter();
  const { isLoaded, signIn, setActive } = useSignIn();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async () => {
    if (!isLoaded) return;
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const attempt = await signIn.create({
        identifier: email.trim(),
        password,
      });

      if (attempt.status === 'complete' && attempt.createdSessionId) {
        await setActive({ session: attempt.createdSessionId });
        router.replace('/profile');
      } else {
        setErrorMsg('Additional verification is required to complete sign-in.');
      }
    } catch (err) {
      if (isClerkAPIResponseError(err)) {
        setErrorMsg(err.errors[0]?.longMessage || err.errors[0]?.message || 'Sign-in failed.');
      } else {
        setErrorMsg('Unable to sign in right now. Please check your connection and credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="gap-standard">
      <View className="bg-pure-white border border-border rounded-md p-section gap-compact">
        <InputField
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          placeholder="you@example.com"
        />

        <InputField
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          placeholder="Enter your password"
        />

        {errorMsg ? <Toast message={errorMsg} tone="error" /> : null}

        <PrimaryButton
          label={loading ? 'Signing In...' : 'Sign In'}
          icon="login"
          loading={loading}
          onPress={handleSignIn}
        />
      </View>

      <SecondaryButton
        label="Need an account? Sign Up"
        onPress={() => router.replace('/auth/sign-up')}
      />
    </View>
  );
}

export default function SignInScreen() {
  const router = useRouter();
  const { isConfigured } = useAppAuth();

  return (
    <ScreenContainer>
      <AppHeader title="Sign In" subtitle="Sync your patterns and learning progress." showBack />

      <View className="px-section gap-standard">
        {isConfigured ? (
          <ClerkSignInForm />
        ) : (
          <View className="bg-pure-white border border-border rounded-md p-section gap-compact">
            <Toast
              tone="info"
              message="Clerk authentication is not configured in .env yet (EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY). You can continue using all core HapticLang features offline in Guest Mode."
            />
            <Text className="font-body text-body-sm text-on-surface-variant">
              Add your Clerk Publishable Key in `.env` and rebuild to enable cloud accounts.
            </Text>
            <SecondaryButton
              label="Continue as Guest"
              icon="arrow-forward"
              onPress={() => router.replace('/(tabs)')}
            />
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}
