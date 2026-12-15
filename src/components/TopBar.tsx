import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { palette, radii, spacing, typography } from '../theme/tokens';
import { FocusablePressable } from './FocusablePressable';

interface TopBarProps {
  title?: string;
  mode?: 'brand' | 'back';
  centered?: boolean;
  onBack?: () => void;
  accentColor?: string;
}

export function TopBar({
  title = 'Flowly',
  mode = 'brand',
  centered = false,
  onBack,
  accentColor = palette.primary,
}: TopBarProps) {
  if (mode === 'back') {
    return (
      <View style={styles.header}>
        <FocusablePressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          android_ripple={{ color: palette.primaryFixed, borderless: true }}
          onPress={onBack ?? (() => router.back())}
          style={({ pressed }) => [
            styles.iconBtn,
            pressed && styles.pressed,
          ]}
        >
          <MaterialIcons
            name="arrow-back"
            size={24}
            color={palette.onSurface}
            importantForAccessibility="no-hide-descendants"
          />
        </FocusablePressable>
        <Text
          accessibilityRole="header"
          style={[styles.backTitle, { fontFamily: typography.fontFamily.bold }]}
        >
          {title}
        </Text>
        <View style={styles.spacer} accessible={false} importantForAccessibility="no-hide-descendants" />
      </View>
    );
  }

  return (
    <View style={styles.header}>
      {centered ? (
        <View
          style={styles.iconBtn}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        >
          <MaterialIcons name="spa" size={24} color={accentColor} />
        </View>
      ) : (
        <View style={styles.brandLeft}>
          <View accessible={false} importantForAccessibility="no-hide-descendants">
            <MaterialIcons name="spa" size={24} color={accentColor} />
          </View>
          <Text
            accessibilityRole="header"
            style={[
              styles.brandTitle,
              { color: accentColor, fontFamily: typography.fontFamily.bold },
            ]}
          >
            {title}
          </Text>
        </View>
      )}

      {centered && (
        <Text
          accessibilityRole="header"
          style={[
            styles.brandTitle,
            { color: accentColor, fontFamily: typography.fontFamily.bold },
          ]}
        >
          {title}
        </Text>
      )}

      <FocusablePressable
        accessibilityRole="button"
        accessibilityLabel="Reminders and Settings"
        android_ripple={{ color: palette.primaryFixed, borderless: true }}
        onPress={() => router.push('/settings')}
        style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
      >
        <MaterialIcons
          name="settings"
          size={24}
          color={palette.onSurfaceVariant}
          importantForAccessibility="no-hide-descendants"
        />
      </FocusablePressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.margin,
    paddingVertical: 10,
    backgroundColor: palette.surface,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
  },
  brandTitle: {
    ...typography.headlineMd,
    letterSpacing: -0.3,
  },
  backTitle: {
    ...typography.headlineMd,
    color: palette.onSurface,
    letterSpacing: -0.3,
    flex: 1,
    textAlign: 'center',
  },
  iconBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    width: 48,
    height: 48,
  },
  pressed: {
    backgroundColor: palette.surfaceContainerLow,
    transform: [{ scale: 0.96 }],
  },
});
