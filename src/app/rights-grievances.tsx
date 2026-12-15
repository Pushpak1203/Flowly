import React from 'react';
import {
  AccessibilityInfo,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FocusablePressable } from '../components/FocusablePressable';
import { TopBar } from '../components/TopBar';
import {
  LEGAL_PLACEHOLDERS,
  buildGrievanceMailtoUri,
  isHttpUrlResolved,
} from '../content/placeholders';
import { useFlowlyStore } from '../lib/store';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

export default function RightsAndGrievancesScreen() {
  const showToast = useFlowlyStore((s) => s.showToast);

  const handleOpenMailto = async () => {
    const uri = buildGrievanceMailtoUri(
      LEGAL_PLACEHOLDERS.GRIEVANCE_OFFICER_NAME_AND_EMAIL,
      LEGAL_PLACEHOLDERS.CONTACT_EMAIL
    );
    if (!uri) {
      const msg =
        'Contact email placeholder is not configured yet for this development build.';
      AccessibilityInfo.announceForAccessibility(msg);
      showToast(msg);
      return;
    }
    try {
      await Linking.openURL(uri);
      AccessibilityInfo.announceForAccessibility('Opening email app.');
    } catch {
      const msg = 'Unable to open an email app on this device.';
      AccessibilityInfo.announceForAccessibility(msg);
      showToast(msg);
    }
  };

  const handleOpenPublicUrl = async (
    url: string,
    label: string
  ): Promise<void> => {
    if (!isHttpUrlResolved(url)) {
      const msg = `${label} URL placeholder (${url}) is configured before release.`;
      AccessibilityInfo.announceForAccessibility(msg);
      showToast(msg);
      return;
    }
    try {
      await Linking.openURL(url);
    } catch {
      const msg = `Unable to open ${label} in your browser.`;
      AccessibilityInfo.announceForAccessibility(msg);
      showToast(msg);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <TopBar mode="back" title="Your data rights & grievances" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.introCard}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
          >
            How you control your data in Flowly
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            By default, your cycle dates, logs, and notes stay encrypted on your
            phone. If you opt into cloud sync, the server stores only opaque
            ciphertext plus minimal account metadata.
          </Text>
        </View>

        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
          >
            1. Export &amp; access your data
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            You can export a portable, documented JSON file of your decrypted
            on-device data from Settings &gt; Export JSON backup. Exports exclude
            passwords, E2EE passphrases, recovery keys, and session tokens. If
            you use Optional Encrypted Sync, raw server-held ciphertexts and
            wrapped keys are exposed by the authenticated /v1/account/export
            server endpoint.
          </Text>
          <FocusablePressable
            accessibilityRole="button"
            accessibilityLabel="Open Settings to export your JSON backup"
            onPress={() => router.push('/settings')}
            style={styles.actionBtnNeutral}
          >
            <MaterialIcons
              name="download"
              size={19}
              color={palette.primary}
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[
                styles.actionTextNeutral,
                { fontFamily: typography.fontFamily.bold },
              ]}
            >
              Go to Export JSON backup
            </Text>
          </FocusablePressable>
        </View>

        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
          >
            2. Correct or edit stored entries
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Correction happens directly on your device because the sync server
            cannot read encrypted records. Edit period dates, daily flow,
            symptoms, moods, pain ratings, and notes in the Calendar tab, or
            adjust cycle defaults below.
          </Text>
          <FocusablePressable
            accessibilityRole="button"
            accessibilityLabel="Update cycle setup defaults"
            onPress={() => router.push('/onboarding')}
            style={styles.actionBtnNeutral}
          >
            <MaterialIcons
              name="edit"
              size={19}
              color={palette.primary}
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[
                styles.actionTextNeutral,
                { fontFamily: typography.fontFamily.bold },
              ]}
            >
              Update cycle defaults
            </Text>
          </FocusablePressable>
        </View>

        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
          >
            3. Withdraw consent &amp; turn sync off
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Review or withdraw local processing, local reminder, and optional
            cloud sync consents anytime in Privacy &amp; Consent.
          </Text>
          <FocusablePressable
            accessibilityRole="button"
            accessibilityLabel="Open Privacy and Consent settings"
            onPress={() => router.push('/privacy')}
            style={styles.actionBtnNeutral}
          >
            <MaterialIcons
              name="verified-user"
              size={19}
              color={palette.primary}
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[
                styles.actionTextNeutral,
                { fontFamily: typography.fontFamily.bold },
              ]}
            >
              Open Privacy &amp; Consent
            </Text>
          </FocusablePressable>
        </View>

        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
          >
            4. Delete local or cloud data
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Local-only data can be erased in Settings &gt; Delete all data or
            Privacy &amp; Consent, or by uninstalling Flowly. If you created an
            optional sync account, use Privacy &amp; Consent &gt; Delete my
            cloud data now, or use our public deletion page if you no longer
            have the app installed. Expected processing timeline:{' '}
            {LEGAL_PLACEHOLDERS.DELETION_SLA_DAYS}.
          </Text>
          <FocusablePressable
            accessibilityRole="button"
            accessibilityLabel="Open public account deletion instructions page"
            onPress={() =>
              handleOpenPublicUrl(
                LEGAL_PLACEHOLDERS.PUBLIC_DELETE_ACCOUNT_URL,
                'Public deletion page'
              )
            }
            style={styles.actionBtnNeutral}
          >
            <MaterialIcons
              name="open-in-new"
              size={19}
              color={palette.primary}
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[
                styles.actionTextNeutral,
                { fontFamily: typography.fontFamily.bold },
              ]}
            >
              Public deletion instructions ({LEGAL_PLACEHOLDERS.PUBLIC_DELETE_ACCOUNT_URL})
            </Text>
          </FocusablePressable>
        </View>

        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
          >
            5. Raise a privacy request or grievance
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Operator: {LEGAL_PLACEHOLDERS.COMPANY_LEGAL_NAME}
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Grievance Officer: {LEGAL_PLACEHOLDERS.GRIEVANCE_OFFICER_NAME_AND_EMAIL}
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Privacy &amp; deletion contact: {LEGAL_PLACEHOLDERS.CONTACT_EMAIL}
          </Text>
          <Text
            style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
          >
            Expected response timeframe: {LEGAL_PLACEHOLDERS.RESPONSE_TIMEFRAME}
          </Text>
          <Text
            style={[styles.noteText, { fontFamily: typography.fontFamily.regular }]}
          >
            Your email app opens with a subject line only. Flowly never adds
            health logs, notes, credentials, or device identifiers to email
            messages.
          </Text>

          <FocusablePressable
            accessibilityRole="button"
            accessibilityLabel="Email privacy and grievance contact with subject only"
            onPress={handleOpenMailto}
            style={styles.actionBtnPrimary}
          >
            <MaterialIcons
              name="mail-outline"
              size={19}
              color={palette.onPrimary}
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[
                styles.actionTextPrimary,
                { fontFamily: typography.fontFamily.bold },
              ]}
            >
              Email privacy &amp; grievance contact
            </Text>
          </FocusablePressable>

          <FocusablePressable
            accessibilityRole="button"
            accessibilityLabel="Open public rights and grievance information page"
            onPress={() =>
              handleOpenPublicUrl(
                LEGAL_PLACEHOLDERS.PUBLIC_GRIEVANCE_URL,
                'Public grievance page'
              )
            }
            style={styles.actionBtnNeutral}
          >
            <MaterialIcons
              name="public"
              size={19}
              color={palette.primary}
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[
                styles.actionTextNeutral,
                { fontFamily: typography.fontFamily.bold },
              ]}
            >
              Public rights &amp; grievance page ({LEGAL_PLACEHOLDERS.PUBLIC_GRIEVANCE_URL})
            </Text>
          </FocusablePressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.surface,
  },
  scroll: {
    paddingHorizontal: spacing.margin,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  introCard: {
    backgroundColor: palette.surfaceContainerLow,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 8,
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 10,
    ...shadows.card,
  },
  cardTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  body: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
    lineHeight: 21,
  },
  noteText: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    lineHeight: 18,
  },
  actionBtnNeutral: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outlineVariant,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionTextNeutral: {
    ...typography.labelLg,
    color: palette.primary,
    flexShrink: 1,
  },
  actionBtnPrimary: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionTextPrimary: {
    ...typography.labelLg,
    color: palette.onPrimary,
    flexShrink: 1,
  },
});
