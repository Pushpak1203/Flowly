import React from 'react';
import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SkeletonCard } from '../components/SkeletonCard';
import { CURRENT_POLICY_VERSION } from '../lib/storage';
import { useFlowlyStore } from '../lib/store';
import { palette, spacing } from '../theme/tokens';

export default function IndexGate() {
  const hydrated = useFlowlyStore((s) => s.hydrated);
  const recoveryError = useFlowlyStore((s) => s.recoveryError);
  const ageGate = useFlowlyStore((s) => s.ageGate);
  const consent = useFlowlyStore((s) => s.consent);
  const hasCompletedOnboarding = useFlowlyStore((s) => s.hasCompletedOnboarding);

  if (!hydrated) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.stack}>
          <SkeletonCard height={220} />
          <SkeletonCard height={120} />
          <SkeletonCard height={96} />
        </View>
      </SafeAreaView>
    );
  }

  if (recoveryError) {
    return <Redirect href="/recovery" />;
  }

  const needsConsent =
    !ageGate?.isAdultDeclared ||
    !consent ||
    !consent.coreProcessingAccepted ||
    consent.policyVersion !== CURRENT_POLICY_VERSION;

  if (needsConsent) {
    return <Redirect href="/consent" />;
  }

  return (
    <Redirect href={hasCompletedOnboarding ? '/(tabs)' : '/onboarding'} />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.background,
  },
  stack: {
    padding: spacing.margin,
    gap: spacing.md,
    marginTop: spacing.xl,
  },
});
