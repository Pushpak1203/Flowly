import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { RoseSwitch } from '../components/RoseSwitch';
import { TopBar } from '../components/TopBar';
import { CURRENT_POLICY_VERSION } from '../lib/storage';
import { useFlowlyStore } from '../lib/store';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

export default function PrivacySettingsScreen() {
  const ageGate = useFlowlyStore((s) => s.ageGate);
  const consent = useFlowlyStore((s) => s.consent);
  const updateConsent = useFlowlyStore((s) => s.updateConsent);
  const showToast = useFlowlyStore((s) => s.showToast);

  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <TopBar mode="back" title="Privacy & Consent" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Local Encryption Status */}
        <View style={styles.sageCard}>
          <View style={styles.row}>
            <MaterialIcons
              name="enhanced-encryption"
              size={22}
              color={palette.onTertiaryFixedVariant}
            />
            <Text
              style={[
                styles.sageTitle,
                { fontFamily: typography.fontFamily.bold },
              ]}
            >
              Encrypted on your device
            </Text>
          </View>
          <Text
            style={[
              styles.sageBody,
              { fontFamily: typography.fontFamily.regular },
            ]}
          >
            Your cycle logs, symptoms, moods, pain ratings, and notes are encrypted locally with XChaCha20-Poly1305 using a 256-bit key stored in your phone&apos;s secure hardware store (Keychain / Keystore).
          </Text>
        </View>

        {/* Consent Record Summary */}
        <View style={styles.card}>
          <Text
            style={[
              styles.cardTitle,
              { fontFamily: typography.fontFamily.bold },
            ]}
          >
            Your consent record
          </Text>
          <Text
            style={[styles.meta, { fontFamily: typography.fontFamily.regular }]}
          >
            Policy version: {consent?.policyVersion ?? CURRENT_POLICY_VERSION}
          </Text>
          <Text
            style={[styles.meta, { fontFamily: typography.fontFamily.regular }]}
          >
            Last updated:{' '}
            {consent?.updatedAt
              ? new Date(consent.updatedAt).toLocaleString()
              : 'Not recorded'}
          </Text>
          <Text
            style={[styles.meta, { fontFamily: typography.fontFamily.regular }]}
          >
            18+ confirmation:{' '}
            {ageGate?.isAdultDeclared
              ? `Confirmed locally (${new Date(ageGate.declaredAt).toLocaleDateString()})`
              : 'Not confirmed'}
          </Text>
        </View>

        {/* Granular Withdrawable Consents */}
        <View style={styles.card}>
          <Text
            style={[
              styles.cardTitle,
              { fontFamily: typography.fontFamily.bold },
            ]}
          >
            Manage permissions
          </Text>

          <View style={styles.permissionRow}>
            <View style={styles.permissionText}>
              <Text
                style={[
                  styles.permTitle,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                Local cycle data processing
              </Text>
              <Text
                style={[
                  styles.permSub,
                  { fontFamily: typography.fontFamily.regular },
                ]}
              >
                Required for tracking, predictions, and cycle insights on this phone.
              </Text>
            </View>
            <RoseSwitch
              value={Boolean(consent?.coreProcessingAccepted)}
              accessibilityLabel="Toggle consent for local cycle data processing"
              onValueChange={(next) => {
                if (!next) {
                  setWithdrawModalOpen(true);
                } else {
                  updateConsent({ coreProcessingAccepted: true });
                  showToast('Local processing consent enabled');
                }
              }}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.permissionRow}>
            <View style={styles.permissionText}>
              <Text
                style={[
                  styles.permTitle,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                Local reminders &amp; notifications
              </Text>
              <Text
                style={[
                  styles.permSub,
                  { fontFamily: typography.fontFamily.regular },
                ]}
              >
                Schedules local alerts on your phone only. Turning off cancels all scheduled reminders immediately.
              </Text>
            </View>
            <RoseSwitch
              value={Boolean(consent?.remindersAccepted)}
              accessibilityLabel="Toggle consent for local notification reminders"
              onValueChange={async (next) => {
                await updateConsent({ remindersAccepted: next });
                showToast(
                  next
                    ? 'Reminder consent enabled'
                    : 'Reminder consent withdrawn'
                );
              }}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.permissionRow}>
            <View style={styles.permissionText}>
              <Text
                style={[
                  styles.permTitle,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                Optional encrypted cloud sync
              </Text>
              <Text
                style={[
                  styles.permSub,
                  { fontFamily: typography.fontFamily.regular },
                ]}
              >
                Allows signing in to an E2EE sync account. Turning off signs out of sync on this device.
              </Text>
            </View>
            <RoseSwitch
              value={Boolean(consent?.syncAccepted)}
              accessibilityLabel="Toggle consent for optional encrypted cloud sync"
              onValueChange={async (next) => {
                await updateConsent({ syncAccepted: next });
                showToast(
                  next ? 'Sync consent enabled' : 'Cloud sync consent withdrawn'
                );
              }}
            />
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={withdrawModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setWithdrawModalOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setWithdrawModalOpen(false)}
        >
          <Pressable
            style={styles.modalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <Text
              style={[
                styles.modalTitle,
                { fontFamily: typography.fontFamily.bold },
              ]}
            >
              Withdraw core tracking consent?
            </Text>
            <Text
              style={[
                styles.modalBody,
                { fontFamily: typography.fontFamily.regular },
              ]}
            >
              Flowly will stop tracking and return to the consent screen. Your encrypted data stays untouched on this phone unless you delete it in Settings.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Keep consent active"
                onPress={() => setWithdrawModalOpen(false)}
                style={styles.cancelBtn}
              >
                <Text
                  style={[
                    styles.cancelText,
                    { fontFamily: typography.fontFamily.bold },
                  ]}
                >
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Withdraw core consent"
                onPress={async () => {
                  setWithdrawModalOpen(false);
                  await updateConsent({ coreProcessingAccepted: false });
                  router.replace('/consent');
                }}
                style={styles.confirmBtn}
              >
                <Text
                  style={[
                    styles.confirmText,
                    { fontFamily: typography.fontFamily.bold },
                  ]}
                >
                  Withdraw
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  sageCard: {
    backgroundColor: palette.tertiaryFixed,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sageTitle: {
    ...typography.headlineSm,
    color: palette.onTertiaryFixedVariant,
  },
  sageBody: {
    ...typography.bodyMd,
    color: palette.onTertiaryFixedVariant,
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 12,
    ...shadows.card,
  },
  cardTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  meta: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  permissionText: {
    flex: 1,
    gap: 2,
  },
  permTitle: {
    ...typography.bodyMd,
    color: palette.onSurface,
  },
  permSub: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  divider: {
    height: 1,
    backgroundColor: palette.surfaceContainerHigh,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(59, 42, 46, 0.36)',
    justifyContent: 'center',
    padding: spacing.margin,
  },
  modalCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 14,
    ...shadows.card,
  },
  modalTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  modalBody: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    ...typography.labelLg,
    color: palette.onSurface,
  },
  confirmBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    ...typography.labelLg,
    color: palette.onPrimary,
  },
});
