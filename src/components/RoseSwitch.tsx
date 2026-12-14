import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { palette, radii, shadows } from '../theme/tokens';

interface RoseSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
}

/**
 * Custom rose-themed switch avoiding Android/iOS default green/blue system tints.
 */
export function RoseSwitch({
  value,
  onValueChange,
  accessibilityLabel,
}: RoseSwitchProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onValueChange(!value);
      }}
      style={styles.hitZone}
    >
      <View
        style={[
          styles.track,
          {
            backgroundColor: value
              ? palette.primary
              : palette.surfaceContainerHighest,
          },
        ]}
      >
        <View
          style={[
            styles.thumb,
            { transform: [{ translateX: value ? 24 : 2 }] },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hitZone: {
    minWidth: 56,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    width: 52,
    height: 30,
    borderRadius: radii.full,
    justifyContent: 'center',
  },
  thumb: {
    width: 24,
    height: 24,
    borderRadius: radii.full,
    backgroundColor: palette.onPrimary,
    ...shadows.soft,
  },
});
