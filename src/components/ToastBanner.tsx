import React, { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { useFlowlyStore } from '../lib/store';
import { palette, radii, shadows, typography } from '../theme/tokens';

export function ToastBanner() {
  const toastMessage = useFlowlyStore((s) => s.toastMessage);

  useEffect(() => {
    if (toastMessage) {
      AccessibilityInfo.announceForAccessibility(toastMessage);
    }
  }, [toastMessage]);

  if (!toastMessage) return null;

  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={styles.wrapper}
    >
      <View style={styles.pill}>
        <Text
          style={[styles.text, { fontFamily: typography.fontFamily.semiBold }]}
        >
          {toastMessage}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 92,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 100,
  },
  pill: {
    backgroundColor: palette.inverseSurface,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radii.full,
    ...shadows.card,
  },
  text: {
    ...typography.labelMd,
    color: palette.inverseOnSurface,
  },
});
