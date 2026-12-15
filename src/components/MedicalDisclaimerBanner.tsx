import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { MEDICAL_BANNER_TEXT } from '../content/legal';
import { palette, radii, spacing, typography } from '../theme/tokens';
import { FocusablePressable } from './FocusablePressable';

export function MedicalDisclaimerBanner() {
  return (
    <FocusablePressable
      accessibilityRole="button"
      accessibilityLabel="Medical disclaimer. Tap to read full details."
      onPress={() => router.push('/medical-disclaimer')}
      style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
    >
      <MaterialIcons
        name="info-outline"
        size={19}
        color={palette.onSecondaryFixedVariant}
        importantForAccessibility="no-hide-descendants"
      />
      <View style={styles.textCol}>
        <Text style={[styles.text, { fontFamily: typography.fontFamily.regular }]}>
          {MEDICAL_BANNER_TEXT}
        </Text>
        <Text style={[styles.link, { fontFamily: typography.fontFamily.bold }]}>
          Read Medical Disclaimer
        </Text>
      </View>
      <MaterialIcons
        name="chevron-right"
        size={20}
        color={palette.onSecondaryFixedVariant}
        importantForAccessibility="no-hide-descendants"
      />
    </FocusablePressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: 48,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outline,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pressed: {
    opacity: 0.85,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  text: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    lineHeight: 18,
  },
  link: {
    ...typography.labelMd,
    color: palette.primary,
  },
});
