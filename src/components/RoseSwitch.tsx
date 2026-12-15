import React, { useState } from 'react';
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
export const RoseSwitch = React.forwardRef<any, RoseSwitchProps>(function RoseSwitch(
  { value, onValueChange, accessibilityLabel },
  ref
) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      ref={ref}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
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
            borderColor: focused
              ? palette.focusRing
              : value
                ? palette.primary
                : palette.outline,
            borderWidth: focused ? 2 : 1.5,
          },
        ]}
      >
        <View
          style={[
            styles.thumb,
            { transform: [{ translateX: value ? 22 : 2 }] },
          ]}
        />
      </View>
    </Pressable>
  );
});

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
    borderWidth: 1,
    borderColor: palette.outline,
    ...shadows.soft,
  },
});
