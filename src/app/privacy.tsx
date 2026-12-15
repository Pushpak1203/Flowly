import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FocusablePressable } from '../components/FocusablePressable';
import { RoseSwitch } from '../components/RoseSwitch';
import { TopBar } from '../components/TopBar';
import { LEGAL_PLACEHOLDERS, isHttpUrlResolved } from '../content/placeholders';
import { CURRENT_POLICY_VERSION } from '../lib/storage';
import { useFlowlyStore } from '../lib/store';
import { syncClient } from '../lib/syncBridge';
import { useModalFocus } from '../lib/useModalFocus';
import type { SyncStatusSnapshot } from '../../client-sdk/src';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

export default function PrivacySettingsScreen() {
  const consent = useFlowlyStore((s) => s.consent);
  const cloudDataRetainedNotice = useFlowlyStore(
    (s) => s.cloudDataRetainedNotice
  );
  const updateConsent = useFlowlyStore((s) => s.updateConsent);
  const withdrawSyncSignOutOnly = useFlowlyStore(
    (s) => s.withdrawSyncSignOutOnly
  );
  const withdrawSyncAndDeleteCloud = useFlowlyStore(
    (s) => s.withdrawSyncAndDeleteCloud
  );
  const resetAllData = useFlowlyStore((s) => s.resetAllData);
  const showToast = useFlowlyStore((s) => s.showToast);

  const [syncStatus, setSyncStatus] = useState<SyncStatusSnapshot>(() =>
    syncClient.getStatus()
  );
  const [withdrawCoreOpen, setWithdrawCoreOpen] = useState(false);
  const [confirmLocalDeleteOpen, setConfirmLocalDeleteOpen] = useState(false);
  const [localDeleteConfirmText, setLocalDeleteConfirmText] = useState('');
  const [localDeleteError, setLocalDeleteError] = useState<string | null>(null);
  const [localBusy, setLocalBusy] = useState(false);

  const [withdrawSyncOpen, setWithdrawSyncOpen] = useState(false);
  const [deleteCloudFormOpen, setDeleteCloudFormOpen] = useState(false);
  const [deleteEmail, setDeleteEmail] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [cloudFormError, setCloudFormError] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);

  const coreSwitchRef = useRef<any>(null);
  const syncSwitchRef = useRef<any>(null);
  const cloudDeleteBtnRef = useRef<any>(null);
  const cloudDeleteSourceRef = useRef<any>(null);

  const withdrawCoreTitleRef = useModalFocus(withdrawCoreOpen, coreSwitchRef);
  const confirmLocalTitleRef = useModalFocus(confirmLocalDeleteOpen, coreSwitchRef);
  const withdrawSyncTitleRef = useModalFocus(withdrawSyncOpen, syncSwitchRef);
  const deleteCloudTitleRef = useModalFocus(deleteCloudFormOpen, cloudDeleteSourceRef);
  const anyModalOpen =
    withdrawCoreOpen ||
    confirmLocalDeleteOpen ||
    withdrawSyncOpen ||
    deleteCloudFormOpen;

  useEffect(() => {
    return syncClient.subscribe((snap) => setSyncStatus(snap));
  }, []);

  const hasActiveSyncSession = syncStatus.state !== 'disabled';

  const closeLocalDeleteModal = () => {
    setConfirmLocalDeleteOpen(false);
    setLocalDeleteConfirmText('');
    setLocalDeleteError(null);
  };

  const closeCloudDeleteModal = () => {
    setDeleteCloudFormOpen(false);
    setDeletePassword('');
    setShowDeletePassword(false);
    setDeleteConfirmText('');
    setCloudFormError(null);
  };

  const handleDeleteLocalDataNow = async () => {
    if (localBusy) return;
    if (localDeleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      const msg =
        'Confirmation: type DELETE in capital letters to confirm permanent local deletion.';
      setLocalDeleteError(msg);
      AccessibilityInfo.announceForAccessibility(msg);
      return;
    }
    setLocalDeleteError(null);
    setLocalBusy(true);
    try {
      await resetAllData();
      setLocalDeleteConfirmText('');
      setConfirmLocalDeleteOpen(false);
      setWithdrawCoreOpen(false);
      AccessibilityInfo.announceForAccessibility(
        'All local data deleted from this device'
      );
      showToast('All local data deleted from this device');
      router.replace('/consent');
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Unable to delete local data: ${err.message}`
          : 'Unable to delete local data on this device. Nothing was confirmed erased.';
      setLocalDeleteError(msg);
      AccessibilityInfo.announceForAccessibility(msg);
      showToast('Local deletion failed');
    } finally {
      setLocalBusy(false);
    }
  };

  const handleToggleSync = async (next: boolean) => {
    if (next) {
      await updateConsent({ syncAccepted: true });
      showToast('Optional sync consent enabled');
      return;
    }

    if (hasActiveSyncSession) {
      setWithdrawSyncOpen(true);
    } else {
      await withdrawSyncSignOutOnly(false);
      showToast('Cloud sync consent withdrawn');
    }
  };

  const handleSignOutOnly = async () => {
    setWithdrawSyncOpen(false);
    await withdrawSyncSignOutOnly(true);
    showToast('Signed out; encrypted cloud data stays on server until deleted');
  };

  const handleDeleteCloudDataNow = async () => {
    if (cloudBusy) return;
    if (!deleteEmail.trim()) {
      setCloudFormError('Sync account email: enter the email linked to your sync account.');
      return;
    }
    if (!deletePassword) {
      setCloudFormError('Login password: enter your sync login password to confirm.');
      return;
    }
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setCloudFormError('Confirmation: type DELETE in capital letters to confirm permanent cloud deletion.');
      return;
    }
    setCloudFormError(null);
    setCloudBusy(true);
    try {
      await withdrawSyncAndDeleteCloud(deleteEmail.trim(), deletePassword);
      setDeleteEmail('');
      setDeletePassword('');
      setShowDeletePassword(false);
      setDeleteConfirmText('');
      setDeleteCloudFormOpen(false);
      setWithdrawSyncOpen(false);
      AccessibilityInfo.announceForAccessibility(
        'Cloud account and synced encrypted data deleted'
      );
      showToast('Cloud account and synced encrypted data deleted');
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : 'Unable to delete cloud data';
      const isNetworkFailure =
        err instanceof TypeError ||
        /network|fetch|offline|timeout|failed to fetch/i.test(rawMsg);
      const msg = isNetworkFailure
        ? 'Offline or network error: could not reach the sync server. Your cloud account was NOT deleted.'
        : rawMsg;
      setCloudFormError(msg);
      AccessibilityInfo.announceForAccessibility(msg);
      showToast('Cloud deletion did not complete');
    } finally {
      setCloudBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View
        style={{ flex: 1 }}
        importantForAccessibility={anyModalOpen ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={anyModalOpen}
      >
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
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              accessibilityRole="header"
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
            Your cycle logs, symptoms, moods, pain ratings, and notes are encrypted locally with XChaCha20-Poly1305 using a 256-bit key stored in your phone&apos;s Keychain / Keystore.
          </Text>
        </View>

        {cloudDataRetainedNotice && (
          <View style={styles.noticeCard}>
            <MaterialIcons
              name="cloud-off"
              size={22}
              color={palette.onPrimaryFixedVariant}
              importantForAccessibility="no-hide-descendants"
            />
            <View style={styles.noticeBodyCol}>
              <Text
                accessibilityRole="header"
                style={[
                  styles.noticeTitle,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Cloud data remains until deleted
              </Text>
              <Text
                style={[
                  styles.noticeBody,
                  { fontFamily: typography.fontFamily.regular },
                ]}
              >
                Cloud sync consent is off and this device is signed out, but encrypted records uploaded previously remain on the sync server until you delete your cloud account.
              </Text>
              <FocusablePressable
                ref={cloudDeleteBtnRef}
                accessibilityRole="button"
                accessibilityLabel="Delete my cloud data now"
                onPress={() => {
                  cloudDeleteSourceRef.current = cloudDeleteBtnRef.current;
                  setDeleteCloudFormOpen(true);
                }}
                style={styles.inlineDangerBtn}
              >
                <Text
                  style={[
                    styles.inlineDangerText,
                    { fontFamily: typography.fontFamily.bold },
                  ]}
                >
                  Delete my cloud data now
                </Text>
              </FocusablePressable>
            </View>
          </View>
        )}

        {/* Consent Record Summary */}
        <View style={styles.card}>
          <Text
            accessibilityRole="header"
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
        </View>

        {/* Granular Withdrawable Consents */}
        <View style={styles.card}>
          <Text
            accessibilityRole="header"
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
                Required for tracking, predictions, and cycle insights on this phone. Withdrawing stops all tracking and predictions immediately.
              </Text>
            </View>
            <RoseSwitch
              ref={coreSwitchRef}
              value={Boolean(consent?.coreProcessingAccepted)}
              accessibilityLabel="Toggle consent for local cycle data processing"
              onValueChange={(next) => {
                if (!next) {
                  setWithdrawCoreOpen(true);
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
                {hasActiveSyncSession
                  ? 'Signed in. Turning off signs this device out and lets you delete cloud data.'
                  : 'Allows signing in to an optional sync account. Currently signed out.'}
              </Text>
            </View>
            <RoseSwitch
              ref={syncSwitchRef}
              value={Boolean(consent?.syncAccepted)}
              accessibilityLabel="Toggle consent for optional encrypted cloud sync"
              onValueChange={handleToggleSync}
            />
          </View>

          {hasActiveSyncSession && (
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Delete my cloud data now"
              onPress={() => {
                cloudDeleteSourceRef.current = syncSwitchRef.current;
                setDeleteCloudFormOpen(true);
              }}
              style={styles.inlineDangerBtn}
            >
              <Text
                style={[
                  styles.inlineDangerText,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Delete my cloud data now
              </Text>
            </FocusablePressable>
          )}
        </View>

        {/* Legal & Medical Documents */}
        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[
              styles.cardTitle,
              { fontFamily: typography.fontFamily.bold },
            ]}
          >
            Legal &amp; Medical Policies
          </Text>
          <View style={styles.legalLinksCol}>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Read Privacy Policy"
              onPress={() => router.push('/privacy-policy')}
              style={styles.legalLinkBtn}
            >
              <Text
                style={[
                  styles.legalLinkText,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Privacy Policy
              </Text>
              <MaterialIcons name="chevron-right" size={20} color={palette.primary} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Read Terms of Service"
              onPress={() => router.push('/terms')}
              style={styles.legalLinkBtn}
            >
              <Text
                style={[
                  styles.legalLinkText,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Terms of Service
              </Text>
              <MaterialIcons name="chevron-right" size={20} color={palette.primary} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Read Medical Disclaimer"
              onPress={() => router.push('/medical-disclaimer')}
              style={styles.legalLinkBtn}
            >
              <Text
                style={[
                  styles.legalLinkText,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Medical Disclaimer
              </Text>
              <MaterialIcons name="chevron-right" size={20} color={palette.primary} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Your data rights and grievances"
              onPress={() => router.push('/rights-grievances')}
              style={styles.legalLinkBtn}
            >
              <Text
                style={[
                  styles.legalLinkText,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Your data rights &amp; grievances
              </Text>
              <MaterialIcons name="chevron-right" size={20} color={palette.primary} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Open public account deletion instructions page"
              onPress={() => {
                if (isHttpUrlResolved(LEGAL_PLACEHOLDERS.PUBLIC_DELETE_ACCOUNT_URL)) {
                  Linking.openURL(LEGAL_PLACEHOLDERS.PUBLIC_DELETE_ACCOUNT_URL).catch(
                    () => showToast('Unable to open browser')
                  );
                } else {
                  showToast(
                    `Public deletion page placeholder (${LEGAL_PLACEHOLDERS.PUBLIC_DELETE_ACCOUNT_URL}) is set before release.`
                  );
                }
              }}
              style={styles.legalLinkBtn}
            >
              <Text
                style={[
                  styles.legalLinkText,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Public deletion page ({LEGAL_PLACEHOLDERS.PUBLIC_DELETE_ACCOUNT_URL})
              </Text>
              <MaterialIcons name="open-in-new" size={20} color={palette.primary} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>
          </View>
        </View>
        </ScrollView>
      </View>

      {/* Withdraw Core Processing Modal */}
      <Modal
        visible={withdrawCoreOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setWithdrawCoreOpen(false)}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Cancel withdrawing consent"
            onPress={() => setWithdrawCoreOpen(false)}
          />
          <ScrollView contentContainerStyle={styles.modalScrollWrap} showsVerticalScrollIndicator={false}>
            <View style={styles.modalCard}>
              <Text
                ref={withdrawCoreTitleRef}
                accessibilityRole="header"
                style={[
                  styles.modalTitle,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Withdraw local processing consent?
              </Text>
              <Text
                style={[
                  styles.modalBody,
                  { fontFamily: typography.fontFamily.regular },
                ]}
              >
                Withdrawing stops all cycle predictions, symptom/mood logging, phase insights, and scheduled reminders immediately, and returns Flowly to the consent screen. Your encrypted data stays locked on this phone unless you delete it below.
              </Text>
              <View style={styles.modalStack}>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Withdraw and stop local processing"
                  onPress={async () => {
                    setWithdrawCoreOpen(false);
                    await updateConsent({
                      coreProcessingAccepted: false,
                      remindersAccepted: false,
                    });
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
                    Withdraw &amp; stop processing
                  </Text>
                </FocusablePressable>

                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete all my local data now"
                  onPress={() => {
                    setWithdrawCoreOpen(false);
                    setConfirmLocalDeleteOpen(true);
                  }}
                  style={styles.dangerBtn}
                >
                  <Text
                    style={[
                      styles.dangerBtnText,
                      { fontFamily: typography.fontFamily.bold },
                    ]}
                  >
                    Delete all my local data now
                  </Text>
                </FocusablePressable>

                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Keep consent active"
                  onPress={() => setWithdrawCoreOpen(false)}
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
                </FocusablePressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Confirm Local Data Deletion Modal */}
      <Modal
        visible={confirmLocalDeleteOpen}
        transparent
        animationType="fade"
        onRequestClose={closeLocalDeleteModal}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Cancel local deletion dialog"
            onPress={closeLocalDeleteModal}
          />
          <ScrollView
            contentContainerStyle={styles.modalScrollWrap}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.modalCard}>
              <Text
                ref={confirmLocalTitleRef}
                accessibilityRole="header"
                style={[
                  styles.modalTitle,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Delete all local data now?
              </Text>
              <Text
                style={[
                  styles.modalBody,
                  { fontFamily: typography.fontFamily.regular },
                ]}
              >
                This cannot be undone. It permanently erases your cycle history, daily logs, notes, scheduled reminder notifications, cached export files, local encryption key, and consent record from this device (and signs out local sync tokens). Any encrypted backup previously uploaded to the sync server remains unless deleted separately.
              </Text>
              <View style={styles.fieldGroup}>
                <Text style={[styles.inputLabel, { fontFamily: typography.fontFamily.semiBold }]}>
                  Confirmation (type DELETE)
                </Text>
                <TextInput
                  value={localDeleteConfirmText}
                  onChangeText={(t) => {
                    setLocalDeleteConfirmText(t);
                    if (localDeleteError) setLocalDeleteError(null);
                  }}
                  onFocus={() => setFocusedField('localDeleteConfirm')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Type DELETE"
                  placeholderTextColor={palette.mutedText}
                  selectionColor={palette.rose}
                  cursorColor={palette.primary}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  autoCorrect={false}
                  autoCapitalize="none"
                  spellCheck={false}
                  accessibilityLabel="Confirmation, type DELETE in capital letters"
                  style={[
                    styles.input,
                    focusedField === 'localDeleteConfirm' && styles.inputFocused,
                    { fontFamily: typography.fontFamily.regular },
                  ]}
                />
              </View>
              {localDeleteError && (
                <Text
                  accessibilityLiveRegion="polite"
                  accessibilityRole="alert"
                  style={[styles.errorText, { fontFamily: typography.fontFamily.semiBold }]}
                >
                  {localDeleteError}
                </Text>
              )}
              <View style={styles.modalActions}>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel deleting local data"
                  onPress={closeLocalDeleteModal}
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
                </FocusablePressable>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Confirm delete all local data"
                  accessibilityState={{ disabled: localBusy }}
                  disabled={localBusy}
                  onPress={handleDeleteLocalDataNow}
                  style={styles.hardDeleteBtn}
                >
                  <Text
                    style={[
                      styles.confirmText,
                      { fontFamily: typography.fontFamily.bold },
                    ]}
                  >
                    {localBusy ? 'Deleting...' : 'Delete everything'}
                  </Text>
                </FocusablePressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Withdraw Cloud Sync Modal */}
      <Modal
        visible={withdrawSyncOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setWithdrawSyncOpen(false)}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Cancel withdrawing cloud sync"
            onPress={() => setWithdrawSyncOpen(false)}
          />
          <ScrollView contentContainerStyle={styles.modalScrollWrap} showsVerticalScrollIndicator={false}>
            <View style={styles.modalCard}>
              <Text
                ref={withdrawSyncTitleRef}
                accessibilityRole="header"
                style={[
                  styles.modalTitle,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Withdraw cloud sync consent?
              </Text>
              <Text
                style={[
                  styles.modalBody,
                  { fontFamily: typography.fontFamily.regular },
                ]}
              >
                This signs this device out and stops future uploads. If you sign out without deleting your account, encrypted records already uploaded stay on the server until you delete them.
              </Text>
              <View style={styles.modalStack}>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete my cloud data now"
                  onPress={() => {
                    setWithdrawSyncOpen(false);
                    setDeleteCloudFormOpen(true);
                  }}
                  style={styles.dangerBtn}
                >
                  <Text
                    style={[
                      styles.dangerBtnText,
                      { fontFamily: typography.fontFamily.bold },
                    ]}
                  >
                    Delete my cloud data now
                  </Text>
                </FocusablePressable>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Sign out only and keep cloud data"
                  onPress={handleSignOutOnly}
                  style={styles.confirmBtn}
                >
                  <Text
                    style={[
                      styles.confirmText,
                      { fontFamily: typography.fontFamily.bold },
                    ]}
                  >
                    Sign out only (cloud data stays)
                  </Text>
                </FocusablePressable>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel withdrawing sync consent"
                  onPress={() => setWithdrawSyncOpen(false)}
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
                </FocusablePressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Delete Cloud Account Form Modal (DELETE /v1/account) */}
      <Modal
        visible={deleteCloudFormOpen}
        transparent
        animationType="fade"
        onRequestClose={closeCloudDeleteModal}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Cancel deleting cloud account"
            onPress={closeCloudDeleteModal}
          />
          <ScrollView
            contentContainerStyle={styles.modalScrollWrap}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.modalCard}>
              <Text
                ref={deleteCloudTitleRef}
                accessibilityRole="header"
                style={[
                  styles.modalTitle,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                Delete cloud account &amp; data
              </Text>
              <Text
                style={[
                  styles.modalBody,
                  { fontFamily: typography.fontFamily.regular },
                ]}
              >
                Calls DELETE /v1/account to permanently erase your sync account, devices, wrapped keys, and encrypted server records. Local logs on this phone are kept unless you erase them separately.
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={[styles.inputLabel, { fontFamily: typography.fontFamily.semiBold }]}>
                  Sync account email
                </Text>
                <TextInput
                  value={deleteEmail}
                  onChangeText={(t) => {
                    setDeleteEmail(t);
                    if (cloudFormError) setCloudFormError(null);
                  }}
                  onFocus={() => setFocusedField('deleteEmail')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="you@example.com"
                  placeholderTextColor={palette.mutedText}
                  selectionColor={palette.rose}
                  cursorColor={palette.primary}
                  autoCapitalize="none"
                  autoComplete="email"
                  textContentType="emailAddress"
                  keyboardType="email-address"
                  accessibilityLabel="Sync account email"
                  style={[
                    styles.input,
                    focusedField === 'deleteEmail' && styles.inputFocused,
                    { fontFamily: typography.fontFamily.regular },
                  ]}
                />
                <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
                  Purpose: Identifies the sync account to erase.
                </Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.inputLabel, { fontFamily: typography.fontFamily.semiBold }]}>
                  Login password
                </Text>
                <View style={styles.passwordRow}>
                  <TextInput
                    value={deletePassword}
                    onChangeText={(t) => {
                      setDeletePassword(t);
                      if (cloudFormError) setCloudFormError(null);
                    }}
                    onFocus={() => setFocusedField('deletePassword')}
                    onBlur={() => setFocusedField(null)}
                    placeholder="Enter login password"
                    placeholderTextColor={palette.mutedText}
                    selectionColor={palette.rose}
                    cursorColor={palette.primary}
                    secureTextEntry={!showDeletePassword}
                    autoComplete="current-password"
                    textContentType="password"
                    accessibilityLabel="Login password"
                    style={[
                      styles.input,
                      styles.passwordInput,
                      focusedField === 'deletePassword' && styles.inputFocused,
                      { fontFamily: typography.fontFamily.regular },
                    ]}
                  />
                  <FocusablePressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      showDeletePassword ? 'Hide login password' : 'Show login password'
                    }
                    accessibilityState={{ checked: showDeletePassword }}
                    onPress={() => setShowDeletePassword((s) => !s)}
                    style={styles.showHideBtn}
                  >
                    <Text style={[styles.showHideText, { fontFamily: typography.fontFamily.bold }]}>
                      {showDeletePassword ? 'Hide' : 'Show'}
                    </Text>
                  </FocusablePressable>
                </View>
                <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
                  Purpose: Re-authenticates you before permanent server account deletion.
                </Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.inputLabel, { fontFamily: typography.fontFamily.semiBold }]}>
                  Confirmation (type DELETE)
                </Text>
                <TextInput
                  value={deleteConfirmText}
                  onChangeText={(t) => {
                    setDeleteConfirmText(t);
                    if (cloudFormError) setCloudFormError(null);
                  }}
                  onFocus={() => setFocusedField('deleteConfirm')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Type DELETE"
                  placeholderTextColor={palette.mutedText}
                  selectionColor={palette.rose}
                  cursorColor={palette.primary}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  autoCorrect={false}
                  autoCapitalize="none"
                  spellCheck={false}
                  accessibilityLabel="Confirmation, type DELETE in capital letters"
                  style={[
                    styles.input,
                    focusedField === 'deleteConfirm' && styles.inputFocused,
                    { fontFamily: typography.fontFamily.regular },
                  ]}
                />
              </View>

              {cloudFormError && (
                <Text
                  accessibilityLiveRegion="polite"
                  accessibilityRole="alert"
                  style={[styles.errorText, { fontFamily: typography.fontFamily.semiBold }]}
                >
                  {cloudFormError}
                </Text>
              )}

              <View style={styles.modalActions}>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel cloud deletion"
                  onPress={closeCloudDeleteModal}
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
                </FocusablePressable>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Confirm permanent cloud deletion"
                  accessibilityState={{ disabled: cloudBusy }}
                  onPress={handleDeleteCloudDataNow}
                  disabled={cloudBusy}
                  style={styles.hardDeleteBtn}
                >
                  <Text
                    style={[
                      styles.confirmText,
                      { fontFamily: typography.fontFamily.bold },
                    ]}
                  >
                    {cloudBusy ? 'Deleting...' : 'Delete cloud data'}
                  </Text>
                </FocusablePressable>
              </View>
            </View>
          </ScrollView>
        </View>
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
  noticeCard: {
    backgroundColor: palette.primaryFixed,
    borderRadius: radii.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  noticeBodyCol: {
    flex: 1,
    gap: 8,
  },
  noticeTitle: {
    ...typography.labelLg,
    color: palette.onPrimaryFixedVariant,
  },
  noticeBody: {
    ...typography.bodySm,
    color: palette.onPrimaryFixedVariant,
    lineHeight: 19,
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
  inlineDangerBtn: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.errorContainer,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  inlineDangerText: {
    ...typography.labelLg,
    color: palette.error,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: palette.backdrop,
    justifyContent: 'center',
    padding: spacing.margin,
  },
  modalScrollWrap: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 12,
    ...shadows.card,
  },
  modalTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  modalBody: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
    lineHeight: 20,
  },
  modalStack: {
    gap: 10,
  },
  modalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  cancelBtn: {
    minHeight: 48,
    flexGrow: 1,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  cancelText: {
    ...typography.labelLg,
    color: palette.onSurface,
  },
  confirmBtn: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  confirmText: {
    ...typography.labelLg,
    color: palette.onPrimary,
  },
  dangerBtn: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.errorContainer,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  dangerBtnText: {
    ...typography.labelLg,
    color: palette.error,
  },
  hardDeleteBtn: {
    minHeight: 48,
    flex: 1,
    borderRadius: radii.full,
    backgroundColor: palette.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  fieldGroup: {
    gap: 4,
  },
  inputLabel: {
    ...typography.labelMd,
    color: palette.onSurface,
  },
  input: {
    minHeight: 48,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: palette.outline,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...typography.bodyMd,
    color: palette.onSurface,
  },
  inputFocused: {
    borderWidth: 2,
    borderColor: palette.focusRing,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordInput: {
    flex: 1,
  },
  showHideBtn: {
    minWidth: 56,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  showHideText: {
    ...typography.labelMd,
    color: palette.primary,
  },
  errorText: {
    ...typography.bodySm,
    color: palette.error,
    backgroundColor: palette.errorContainer,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.default,
  },
  purposeText: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    lineHeight: 17,
  },
  legalLinksCol: {
    gap: 8,
  },
  legalLinkBtn: {
    minHeight: 48,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLow,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  legalLinkText: {
    ...typography.labelLg,
    color: palette.primary,
  },
});
