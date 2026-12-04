import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { isClerkAPIResponseError } from '@clerk/expo';
import { useSignUp } from '@clerk/expo/legacy';
import { useRouter } from 'expo-router';
import { AppHeader } from '@/components/ui/AppHeader';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { InputField } from '@/components/ui/InputField';
import { Toast } from '@/components/ui/InteractiveControls';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppAuth } from '@/features/auth/AuthContext';

function ClerkSignUpForm() {
  const router = useRouter();
  const { isLoaded, signUp, setActive } = useSignUp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [pendingVerification, setPendingVerification] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignUp = async () => {
    if (!isLoaded) return;
    setErrorMsg(null);
    if (!email.trim() || password.length < 8) {
      setErrorMsg('Enter a valid email and a password of at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      await signUp.create({
        emailAddress: email.trim(),
        password,
      });
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setPendingVerification(true);
    } catch (err) {
      if (isClerkAPIResponseError(err)) {
        setErrorMsg(err.errors[0]?.longMessage || err.errors[0]?.message || 'Sign-up failed.');
      } else {
        setErrorMsg('Unable to create account right now.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!isLoaded) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      const attempt = await signUp.attemptEmailAddressVerification({
        code: code.trim(),
      });
      if (attempt.status === 'complete' && attempt.createdSessionId) {
        await setActive({ session: attempt.createdSessionId });
        router.replace('/profile');
      } else {
        setErrorMsg('Verification incomplete. Please double-check your code.');
      }
    } catch (err) {
      if (isClerkAPIResponseError(err)) {
        setErrorMsg(
          err.errors[0]?.longMessage || err.errors[0]?.message || 'Verification failed.'
        );
      } else {
        setErrorMsg('Could not verify code right now.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (pendingVerification) {
    return (
      <View className="bg-pure-white border border-border rounded-md p-section gap-compact">
        <Text className="font-headline text-headline-sm text-on-surface">
          Check your email
        </Text>
        <Text className="font-body text-body-sm text-on-surface-variant">
          Enter the 6-digit verification code sent to {email}.
        </Text>
        <InputField
          label="Verification Code"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          placeholder="123456"
        />
        {errorMsg ? <Toast message={errorMsg} tone="error" /> : null}
        <PrimaryButton
          label={loading ? 'Verifying...' : 'Verify Email'}
          icon="check"
          loading={loading}
          onPress={handleVerifyCode}
        />
      </View>
    );
  }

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
          placeholder="Minimum 8 characters"
        />

        {errorMsg ? <Toast message={errorMsg} tone="error" /> : null}

        <PrimaryButton
          label={loading ? 'Creating Account...' : 'Create Account'}
          icon="person-add"
          loading={loading}
          onPress={handleSignUp}
        />
      </View>

      <SecondaryButton
        label="Already have an account? Sign In"
        onPress={() => router.replace('/auth/sign-in')}
      />
    </View>
  );
}

export default function SignUpScreen() {
  const router = useRouter();
  const { isConfigured } = useAppAuth();

  return (
    <ScreenContainer>
      <AppHeader
        title="Create Account"
        subtitle="Back up custom patterns and learning progress."
        showBack
      />

      <View className="px-section gap-standard">
        {isConfigured ? (
          <ClerkSignUpForm />
        ) : (
          <View className="bg-pure-white border border-border rounded-md p-section gap-compact">
            <Toast
              tone="info"
              message="Clerk authentication is not configured in .env yet (EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY). Core features work offline in Guest Mode."
            />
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
