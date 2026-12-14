import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { palette, radii, spacing, typography } from '../theme/tokens';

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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          android_ripple={{ color: palette.primaryFixed, borderless: true }}
          onPress={onBack ?? (() => router.back())}
          style={({ pressed }) => [
            styles.iconBtn,
            pressed && styles.pressed,
          ]}
        >
          <MaterialIcons name="arrow-back" size={24} color={palette.onSurface} />
        </Pressable>
        <Text
          style={[styles.backTitle, { fontFamily: typography.fontFamily.bold }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        <View style={styles.spacer} />
      </View>
    );
  }

  return (
    <View style={styles.header}>
      {centered ? (
        <View style={styles.iconBtn} accessible={false}>
          <MaterialIcons name="spa" size={24} color={accentColor} />
        </View>
      ) : (
        <View style={styles.brandLeft}>
          <MaterialIcons name="spa" size={24} color={accentColor} />
          <Text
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
          style={[
            styles.brandTitle,
            { color: accentColor, fontFamily: typography.fontFamily.bold },
          ]}
        >
          {title}
        </Text>
      )}

      <Pressable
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
        />
      </Pressable>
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
