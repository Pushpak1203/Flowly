import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { FocusablePressable } from '../components/FocusablePressable';
import { RoseSwitch } from '../components/RoseSwitch';
import { POLICY_WHAT_CHANGED } from '../content/legal';
import { CURRENT_POLICY_VERSION } from '../lib/storage';
import { useFlowlyStore } from '../lib/store';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

export default function ConsentScreen() {
  const existingConsent = useFlowlyStore((s) => s.consent);
  const hasCompletedOnboarding = useFlowlyStore((s) => s.hasCompletedOnboarding);
  const saveFirstLaunchConsent = useFlowlyStore(
    (s) => s.saveFirstLaunchConsent
  );

  // All consent toggles start UNTICKED (false) by default
  const [coreAccepted, setCoreAccepted] = useState(false);
  const [remindersAccepted, setRemindersAccepted] = useState(false);
  const [syncAccepted, setSyncAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isPolicyUpdate =
    Boolean(existingConsent) &&
    existingConsent?.policyVersion !== CURRENT_POLICY_VERSION;

  const handleContinue = async () => {
    if (!coreAccepted || submitting) return;
    setSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    await saveFirstLaunchConsent({
      coreProcessingAccepted: coreAccepted,
      remindersAccepted,
      syncAccepted,
    });
    router.replace(hasCompletedOnboarding ? '/(tabs)' : '/onboarding');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <View style={styles.badge}>
            <MaterialIcons name="lock" size={16} color={palette.primary} importantForAccessibility="no-hide-descendants" />
            <Text
              style={[
                styles.badgeText,
                { fontFamily: typography.fontFamily.semiBold },
              ]}
            >
              Privacy &amp; Consent • v{CURRENT_POLICY_VERSION}
            </Text>
          </View>
          <Text
            accessibilityRole="header"
            style={[styles.heading, { fontFamily: typography.fontFamily.bold }]}
          >
            {isPolicyUpdate
              ? 'Our privacy terms updated'
              : 'Choose what you share with Flowly'}
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Every choice starts off. Turn on only what you want—you can change or withdraw consent anytime in Settings &gt; Privacy &amp; Consent.
          </Text>
          {isPolicyUpdate && (
            <View style={styles.updateBox}>
              <Text
                accessibilityRole="header"
                style={[
                  styles.updateTitle,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                What changed in {CURRENT_POLICY_VERSION}
              </Text>
              <Text
                style={[
                  styles.updateText,
                  { fontFamily: typography.fontFamily.regular },
                ]}
              >
                {POLICY_WHAT_CHANGED}
              </Text>
            </View>
          )}
        </View>

        {/* 1. Required: On-device cycle processing */}
        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleTextCol}>
              <Text
                style={[
                  styles.tagRequired,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Required for app features
              </Text>
              <Text
                accessibilityRole="header"
                style={[
                  styles.cardTitle,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Local cycle &amp; symptom tracking
              </Text>
            </View>
            <RoseSwitch
              value={coreAccepted}
              accessibilityLabel="Allow local processing of cycle, symptom, mood, and pain data on this device"
              onValueChange={setCoreAccepted}
            />
          </View>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Stores your period dates, flow, symptoms, mood, pain, and notes encrypted on this phone so Flowly can calculate your cycle phases, prediction window, pain relief order, and food tips.
          </Text>
        </View>

        {/* 2. Optional: Local reminders */}
        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleTextCol}>
              <Text
                style={[
                  styles.tagOptional,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                Optional
              </Text>
              <Text
                accessibilityRole="header"
                style={[
                  styles.cardTitle,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Local reminders &amp; alerts
              </Text>
            </View>
            <RoseSwitch
              value={remindersAccepted}
              accessibilityLabel="Optional: allow local scheduled notification reminders"
              onValueChange={setRemindersAccepted}
            />
          </View>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Lets Flowly schedule local reminders on your phone (for example before your predicted period). Flowly does not collect remote push tokens.
          </Text>
        </View>

        {/* 3. Optional: Encrypted Cloud Sync */}
        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleTextCol}>
              <Text
                style={[
                  styles.tagOptional,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                Optional
              </Text>
              <Text
                accessibilityRole="header"
                style={[
                  styles.cardTitle,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Optional encrypted cloud sync
              </Text>
            </View>
            <RoseSwitch
              value={syncAccepted}
              accessibilityLabel="Optional: allow setting up end-to-end encrypted cloud backup in Settings"
              onValueChange={setSyncAccepted}
            />
          </View>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Leave off to keep 100% of your data only on this phone. Turn on if you may later set up an encrypted backup account in Settings (requires your email and a separate encryption passphrase; our server still sees your email, hashed IP, ciphertext sizes, and timestamps).
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.bold, marginTop: 6 }]}
          >
            If you lose both your passphrase and your recovery key, your cloud data cannot be recovered by us.
          </Text>
        </View>

        {/* Zero analytics disclosure */}
        <View style={styles.sageBox}>
          <MaterialIcons name="eco" size={20} color={palette.tertiary} importantForAccessibility="no-hide-descendants" />
          <Text
            style={[
              styles.sageText,
              { fontFamily: typography.fontFamily.semiBold },
            ]}
          >
            No analytics or ad trackers: Flowly includes zero analytics SDKs and never sells or shares your health data.
          </Text>
        </View>

        {/* Legal documents prior to consent */}
        <View style={styles.legalLinksCard}>
          <Text
            accessibilityRole="header"
            style={[
              styles.legalHeading,
              { fontFamily: typography.fontFamily.bold },
            ]}
          >
            Read our policies before continuing
          </Text>
          <View style={styles.legalRow}>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Read Privacy Policy"
              onPress={() => router.push('/privacy-policy')}
              style={styles.legalChipBtn}
            >
              <Text
                style={[
                  styles.legalChipText,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Privacy Policy
              </Text>
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Read Terms of Service"
              onPress={() => router.push('/terms')}
              style={styles.legalChipBtn}
            >
              <Text
                style={[
                  styles.legalChipText,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Terms of Service
              </Text>
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Read Medical Disclaimer"
              onPress={() => router.push('/medical-disclaimer')}
              style={styles.legalChipBtn}
            >
              <Text
                style={[
                  styles.legalChipText,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Medical Disclaimer
              </Text>
            </FocusablePressable>
          </View>
        </View>

        <FocusablePressable
          accessibilityRole="button"
          accessibilityLabel="Continue with selected privacy preferences"
          accessibilityState={{ disabled: !coreAccepted || submitting }}
          disabled={!coreAccepted || submitting}
          onPress={handleContinue}
          style={[
            styles.ctaBtn,
            (!coreAccepted || submitting) && styles.ctaDisabled,
          ]}
        >
          <Text
            style={[
              styles.ctaText,
              (!coreAccepted || submitting) && styles.ctaDisabledText,
              { fontFamily: typography.fontFamily.bold },
            ]}
          >
            {coreAccepted
              ? 'Continue'
              : 'Turn on Required tracking above to continue'}
          </Text>
        </FocusablePressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
  },
  scroll: {
    padding: spacing.margin,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  headerBlock: {
    gap: 8,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.primaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  badgeText: {
    ...typography.labelSm,
    color: palette.onPrimaryFixedVariant,
  },
  heading: {
    ...typography.headlineLg,
    color: palette.onSurface,
  },
  body: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
  },
  card: {
    width: '100%',
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 12,
    ...shadows.card,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleTextCol: {
    flex: 1,
    gap: 2,
  },
  tagRequired: {
    ...typography.labelSm,
    color: palette.primary,
  },
  tagOptional: {
    ...typography.labelSm,
    color: palette.tertiary,
  },
  cardTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  sageBox: {
    backgroundColor: palette.tertiaryFixed,
    borderRadius: radii.default,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  sageText: {
    flex: 1,
    ...typography.bodySm,
    color: palette.onTertiaryFixedVariant,
  },
  ctaBtn: {
    minHeight: 54,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    marginTop: 4,
    ...shadows.cta,
  },
  ctaDisabled: {
    backgroundColor: palette.surfaceContainerHighest,
    borderWidth: 1,
    borderColor: palette.outline,
    shadowOpacity: 0,
    elevation: 0,
  },
  ctaText: {
    ...typography.labelLg,
    color: palette.onPrimary,
    textAlign: 'center',
  },
  ctaDisabledText: {
    color: palette.onSurfaceVariant,
  },
  updateBox: {
    backgroundColor: palette.primaryFixed,
    borderRadius: radii.default,
    padding: spacing.md,
    gap: 4,
    marginTop: 4,
  },
  updateTitle: {
    ...typography.labelMd,
    color: palette.onPrimaryFixedVariant,
  },
  updateText: {
    ...typography.bodySm,
    color: palette.onPrimaryFixedVariant,
    lineHeight: 19,
  },
  legalLinksCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 10,
    ...shadows.soft,
  },
  legalHeading: {
    ...typography.labelMd,
    color: palette.onSurface,
  },
  legalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  legalChipBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: palette.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legalChipText: {
    ...typography.labelMd,
    color: palette.onPrimaryFixedVariant,
  },
});
