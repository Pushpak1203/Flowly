import React, { useState } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { BotanicalIllustration } from '../components/Illustrations';
import { RoseSwitch } from '../components/RoseSwitch';
import { POLICY_WHAT_CHANGED } from '../content/legal';
import { CURRENT_POLICY_VERSION } from '../lib/storage';
import { useFlowlyStore } from '../lib/store';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

type AgeGateStep = 'ask_age' | 'under_18_exit' | 'consent_choices';

export default function ConsentScreen() {
  const ageGate = useFlowlyStore((s) => s.ageGate);
  const existingConsent = useFlowlyStore((s) => s.consent);
  const hasCompletedOnboarding = useFlowlyStore((s) => s.hasCompletedOnboarding);
  const saveFirstLaunchConsent = useFlowlyStore(
    (s) => s.saveFirstLaunchConsent
  );

  // If user already passed 18+ gate previously and only policy version updated, skip straight to consent choices
  const [step, setStep] = useState<AgeGateStep>(
    ageGate?.isAdultDeclared ? 'consent_choices' : 'ask_age'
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

  if (step === 'under_18_exit') {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.centeredScroll}>
          <BotanicalIllustration kind="welcome" width={140} height={112} />
          <View style={styles.card}>
            <Text
              style={[styles.title, { fontFamily: typography.fontFamily.bold }]}
            >
              Flowly is currently for adults (18+)
            </Text>
            <Text
              style={[
                styles.body,
                { fontFamily: typography.fontFamily.regular },
              ]}
            >
              Thank you for checking Flowly. Under India&apos;s digital privacy rules (DPDP Act), processing cycle and health data for anyone under 18 requires verifiable parental consent, which this version does not support yet.
            </Text>
            <Text
              style={[
                styles.body,
                { fontFamily: typography.fontFamily.regular },
              ]}
            >
              No personal data, age, or account information has been saved or sent anywhere.
            </Text>

            <View style={styles.buttonPair}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back to age question"
                onPress={() => setStep('ask_age')}
                style={styles.neutralBtn}
              >
                <Text
                  style={[
                    styles.neutralBtnText,
                    { fontFamily: typography.fontFamily.bold },
                  ]}
                >
                  Go back
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close Flowly"
                onPress={() => BackHandler.exitApp()}
                style={styles.secondaryRoseBtn}
              >
                <Text
                  style={[
                    styles.secondaryRoseBtnText,
                    { fontFamily: typography.fontFamily.bold },
                  ]}
                >
                  Exit app
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (step === 'ask_age') {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.centeredScroll}>
          <BotanicalIllustration kind="welcome" width={140} height={112} />
          <View style={styles.card}>
            <View style={styles.badge}>
              <MaterialIcons name="verified-user" size={16} color={palette.primary} />
              <Text
                style={[
                  styles.badgeText,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                Before we begin
              </Text>
            </View>
            <Text
              style={[styles.title, { fontFamily: typography.fontFamily.bold }]}
            >
              Are you 18 years or older?
            </Text>
            <Text
              style={[
                styles.body,
                { fontFamily: typography.fontFamily.regular },
              ]}
            >
              Flowly asks this once to follow privacy rules for health apps. We do not ask for or store your date of birth or exact age, and nothing is sent to a server.
            </Text>

            <View style={styles.buttonStack}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Yes, I am 18 or older"
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setStep('consent_choices');
                }}
                style={styles.neutralChoiceBtn}
              >
                <Text
                  style={[
                    styles.neutralChoiceText,
                    { fontFamily: typography.fontFamily.bold },
                  ]}
                >
                  Yes, I am 18 or older
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="No, I am under 18"
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setStep('under_18_exit');
                }}
                style={styles.neutralChoiceBtn}
              >
                <Text
                  style={[
                    styles.neutralChoiceText,
                    { fontFamily: typography.fontFamily.bold },
                  ]}
                >
                  No, I am under 18
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <View style={styles.badge}>
            <MaterialIcons name="lock" size={16} color={palette.primary} />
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
          <MaterialIcons name="eco" size={20} color={palette.tertiary} />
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
            style={[
              styles.legalHeading,
              { fontFamily: typography.fontFamily.bold },
            ]}
          >
            Read our policies before continuing
          </Text>
          <View style={styles.legalRow}>
            <Pressable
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
            </Pressable>
            <Pressable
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
            </Pressable>
            <Pressable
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
            </Pressable>
          </View>
        </View>

        <Pressable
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
              { fontFamily: typography.fontFamily.bold },
            ]}
          >
            {coreAccepted
              ? 'Continue'
              : 'Turn on Required tracking above to continue'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
  },
  centeredScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.margin,
    gap: spacing.lg,
    alignItems: 'center',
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
  title: {
    ...typography.headlineMd,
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
  buttonStack: {
    gap: 10,
    marginTop: 6,
  },
  neutralChoiceBtn: {
    minHeight: 52,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  neutralChoiceText: {
    ...typography.labelLg,
    color: palette.onSurface,
  },
  buttonPair: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  neutralBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  neutralBtnText: {
    ...typography.labelLg,
    color: palette.onSurface,
  },
  secondaryRoseBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryRoseBtnText: {
    ...typography.labelLg,
    color: palette.onPrimaryFixedVariant,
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
    shadowOpacity: 0,
    elevation: 0,
  },
  ctaText: {
    ...typography.labelLg,
    color: palette.onPrimary,
    textAlign: 'center',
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
