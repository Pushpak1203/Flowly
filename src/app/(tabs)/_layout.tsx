import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusablePressable } from '../../components/FocusablePressable';
import { CURRENT_POLICY_VERSION } from '../../lib/storage';
import { useFlowlyStore } from '../../lib/store';
import { palette, radii, shadows, typography } from '../../theme/tokens';

type FlowlyTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

const TAB_CONFIG: Record<
  string,
  { label: string; icon: keyof typeof MaterialIcons.glyphMap }
> = {
  index: { label: 'Home', icon: 'home' },
  calendar: { label: 'Calendar', icon: 'calendar-month' },
  relief: { label: 'Relief', icon: 'self-improvement' },
  mood: { label: 'Mood', icon: 'mood' },
  nutrition: { label: 'Nutrition', icon: 'restaurant' },
};

function FlowlyTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: FlowlyTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.barContainer,
        { paddingBottom: Math.max(8, insets.bottom) },
      ]}
      accessibilityRole="tablist"
    >
      {state.routes.map((route, index) => {
        const config = TAB_CONFIG[route.name] ?? {
          label: route.name,
          icon: 'circle' as const,
        };
        const isFocused = state.index === index;
        const { options } = descriptors[route.key];

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        return (
          <FocusablePressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? config.label}
            android_ripple={{ color: palette.primaryFixed, borderless: false }}
            onPress={onPress}
            style={[styles.tabItem, isFocused && styles.tabItemActive]}
          >
            <MaterialIcons
              name={config.icon}
              size={22}
              color={isFocused ? palette.primary : palette.onSurfaceVariant}
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[
                styles.tabLabel,
                {
                  fontFamily: isFocused
                    ? typography.fontFamily.bold
                    : typography.fontFamily.semiBold,
                  color: isFocused ? palette.primary : palette.onSurfaceVariant,
                },
              ]}
            >
              {config.label}
            </Text>
          </FocusablePressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const recoveryError = useFlowlyStore((s) => s.recoveryError);
  const consent = useFlowlyStore((s) => s.consent);

  if (recoveryError) {
    return <Redirect href="/recovery" />;
  }
  if (
    !consent?.coreProcessingAccepted ||
    consent.policyVersion !== CURRENT_POLICY_VERSION
  ) {
    return <Redirect href="/consent" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.onSurfaceVariant,
      }}
      tabBar={(props) => <FlowlyTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="relief" options={{ title: 'Relief' }} />
      <Tabs.Screen name="mood" options={{ title: 'Mood' }} />
      <Tabs.Screen name="nutrition" options={{ title: 'Nutrition' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  barContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: palette.surfaceContainerLowest,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingTop: 8,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: palette.outlineVariant,
    ...shadows.sheet,
  },
  tabItem: {
    flex: 1,
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabItemActive: {
    backgroundColor: palette.primaryFixed,
  },
  tabLabel: {
    ...typography.labelSm,
    textAlign: 'center',
  },
});
