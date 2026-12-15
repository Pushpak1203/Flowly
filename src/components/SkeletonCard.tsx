import React, { useEffect } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { palette, radii, spacing } from '../theme/tokens';

interface SkeletonCardProps {
  height?: number;
  style?: ViewStyle;
}

export function SkeletonCard({ height = 110, style }: SkeletonCardProps) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(0.65);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [reducedMotion, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[styles.card, { minHeight: height }, animatedStyle, style]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      <View style={styles.barWide} accessible={false} importantForAccessibility="no-hide-descendants" />
      <View style={styles.barShort} accessible={false} importantForAccessibility="no-hide-descendants" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    justifyContent: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: palette.surfaceContainer,
  },
  barWide: {
    height: 16,
    width: '72%',
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerHigh,
  },
  barShort: {
    height: 12,
    width: '48%',
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainer,
  },
});
