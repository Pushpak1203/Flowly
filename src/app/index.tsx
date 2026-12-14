import React from 'react';
import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SkeletonCard } from '../components/SkeletonCard';
import { useFlowlyStore } from '../lib/store';
import { palette, spacing } from '../theme/tokens';

export default function IndexGate() {
  const hydrated = useFlowlyStore((s) => s.hydrated);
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
