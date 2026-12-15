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
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { FocusablePressable } from '../components/FocusablePressable';
import { RoseSwitch } from '../components/RoseSwitch';
import {
  RoseTimePickerModal,
  formatTime12h,
} from '../components/RoseTimePickerModal';
import { TopBar } from '../components/TopBar';
import { LEGAL_PLACEHOLDERS, isHttpUrlResolved } from '../content/placeholders';
import { exportFlowlyDataAsJson } from '../lib/storage';
import { useFlowlyStore } from '../lib/store';
import { describeSyncStatus, syncClient } from '../lib/syncBridge';
import { useModalFocus } from '../lib/useModalFocus';
import type { SyncStatusSnapshot } from '../../client-sdk/src';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

const DAY_PILLS: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];

export default function SettingsScreen() {
  const reminderSettings = useFlowlyStore((s) => s.reminderSettings);
  const consent = useFlowlyStore((s) => s.consent);
  const cloudDataRetainedNotice = useFlowlyStore(
    (s) => s.cloudDataRetainedNotice
  );
  const notificationSync = useFlowlyStore((s) => s.notificationSync);
  const updateReminderSettings = useFlowlyStore((s) => s.updateReminderSettings);
  const requestNotificationsManually = useFlowlyStore(
    (s) => s.requestNotificationsManually
  );
  const resetAllData = useFlowlyStore((s) => s.resetAllData);
  const showToast = useFlowlyStore((s) => s.showToast);

  const defaultCycleLength = useFlowlyStore((s) => s.defaultCycleLength);
  const defaultPeriodLength = useFlowlyStore((s) => s.defaultPeriodLength);
  const periods = useFlowlyStore((s) => s.periods);
  const dailyLogs = useFlowlyStore((s) => s.dailyLogs);
  const showFertileWindow = useFlowlyStore((s) => s.showFertileWindow);
  const setShowFertileWindow = useFlowlyStore((s) => s.setShowFertileWindow);
  const completedSwaps = useFlowlyStore((s) => s.completedSwaps);
  const hasCompletedOnboarding = useFlowlyStore(
    (s) => s.hasCompletedOnboarding
  );

  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [localDeleteConfirmText, setLocalDeleteConfirmText] = useState('');
  const [localDeleteError, setLocalDeleteError] = useState<string | null>(null);
  const [localDeleteBusy, setLocalDeleteBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatusSnapshot>(() =>
    syncClient.getStatus()
  );
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncEmail, setSyncEmail] = useState('');
  const [syncLoginPw, setSyncLoginPw] = useState('');
  const [showSyncLoginPw, setShowSyncLoginPw] = useState(false);
  const [syncPassphrase, setSyncPassphrase] = useState('');
  const [showSyncPassphrase, setShowSyncPassphrase] = useState(false);
  const [recoveryKeyShown, setRecoveryKeyShown] = useState<string | null>(null);
  const [revealRecoveryKey, setRevealRecoveryKey] = useState(false);
  const [syncFormError, setSyncFormError] = useState<string | null>(null);
  const [focusedSyncField, setFocusedSyncField] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  const timeTriggerRef = useRef<any>(null);
  const syncTriggerRef = useRef<any>(null);
  const deleteTriggerRef = useRef<any>(null);

  const syncModalTitleRef = useModalFocus(syncModalOpen, syncTriggerRef);
  const deleteModalTitleRef = useModalFocus(confirmDeleteOpen, deleteTriggerRef);
  const anyOverlayOpen = timePickerOpen || syncModalOpen || confirmDeleteOpen;

  useEffect(() => {
    const unsub = syncClient.subscribe(setSyncStatus);
    return unsub;
  }, []);

  const syncSummary = describeSyncStatus(syncStatus);

  const handleEnableSync = async () => {
    if (syncBusy) return;
    if (syncStatus.state === 'disabled') {
      if (!syncEmail.trim() || !syncEmail.includes('@')) {
        setSyncFormError('Email: enter a valid email address to connect optional sync.');
        return;
      }
      if (syncLoginPw.length < 12) {
        setSyncFormError('Login password: enter 12 or more characters.');
        return;
      }
    }
    if (syncPassphrase.length > 0 && syncPassphrase.length < 12) {
      setSyncFormError('Separate encryption passphrase: enter 12 or more characters.');
      return;
    }
    setSyncFormError(null);
    setSyncBusy(true);
    try {
      if (syncStatus.state === 'disabled') {
        await syncClient.login({
          email: syncEmail.trim(),
          loginPassword: syncLoginPw,
          deviceLabel: 'Flowly Mobile',
        });
      }
      if (syncPassphrase.length >= 12) {
        const res = await syncClient.setupEncryption(syncPassphrase);
        setRevealRecoveryKey(false);
        setRecoveryKeyShown(res.recoveryKeyFormatted);
        showToast('E2EE sync key created');
      } else {
        showToast('Signed in — add a 12+ char passphrase to unlock sync');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect sync';
      setSyncFormError(msg);
      showToast(msg);
    } finally {
      setSyncBusy(false);
    }
  };

  const handleExportJson = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const result = await exportFlowlyDataAsJson({
        version: 2,
        consent,
        hasCompletedOnboarding,
        defaultCycleLength,
        defaultPeriodLength,
        periods,
        dailyLogs,
        reminderSettings,
        showFertileWindow,
        completedSwaps,
      });
      const msg = result.shared
        ? 'Cycle data exported as JSON'
        : 'Export ready (share sheet unavailable on this device; temporary file cleared)';
      AccessibilityInfo.announceForAccessibility(msg);
      showToast(msg);
    } catch {
      const msg = 'Unable to export data on this device';
      AccessibilityInfo.announceForAccessibility(msg);
      showToast(msg);
    } finally {
      setExporting(false);
    }
  };

  const closeLocalDeleteModal = () => {
    setConfirmDeleteOpen(false);
    setLocalDeleteConfirmText('');
    setLocalDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (localDeleteBusy) return;
    if (localDeleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      const msg =
        'Confirmation: type DELETE in capital letters to confirm permanent local deletion.';
      setLocalDeleteError(msg);
      AccessibilityInfo.announceForAccessibility(msg);
      return;
    }
    setLocalDeleteError(null);
    setLocalDeleteBusy(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      await resetAllData();
      setLocalDeleteConfirmText('');
      setConfirmDeleteOpen(false);
      AccessibilityInfo.announceForAccessibility('All data deleted from device');
      showToast('All data deleted from device');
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
      setLocalDeleteBusy(false);
    }
  };

  const anyReminderEnabled =
    reminderSettings.periodAlertEnabled ||
    reminderSettings.dailyLogEnabled ||
    reminderSettings.reliefReminderEnabled;

  const scheduledPeriodLabel = notificationSync.scheduledPeriodTriggerDate
    ? format(new Date(notificationSync.scheduledPeriodTriggerDate), 'MMM d, h:mm a')
    : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View
        style={{ flex: 1 }}
        importantForAccessibility={anyOverlayOpen ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={anyOverlayOpen}
      >
        <TopBar mode="back" title="Reminders & Settings" />

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
        {/* Real Notification Status Banner */}
        <View
          style={[
            styles.statusBanner,
            notificationSync.permission === 'granted'
              ? styles.statusBannerOk
              : styles.statusBannerWarn,
          ]}
        >
          <MaterialIcons
            name={
              notificationSync.permission === 'granted'
                ? 'notifications-active'
                : 'notifications-off'
            }
            size={20}
            color={
              notificationSync.permission === 'granted'
                ? palette.onTertiaryFixedVariant
                : palette.onPrimaryFixedVariant
            }
          />
          <View style={styles.statusTextCol}>
            <Text
              style={[
                styles.statusTitle,
                {
                  fontFamily: typography.fontFamily.bold,
                  color:
                    notificationSync.permission === 'granted'
                      ? palette.onTertiaryFixedVariant
                      : palette.onPrimaryFixedVariant,
                },
              ]}
            >
              {!anyReminderEnabled && notificationSync.permission === 'unknown'
                ? 'Local reminders are off'
                : notificationSync.permission === 'granted'
                  ? 'Local reminders active'
                  : notificationSync.permission === 'denied'
                    ? 'Notifications disabled'
                    : 'Notification permission needed'}
            </Text>
            <Text
              style={[
                styles.statusBody,
                {
                  fontFamily: typography.fontFamily.regular,
                  color:
                    notificationSync.permission === 'granted'
                      ? palette.onTertiaryFixedVariant
                      : palette.onPrimaryFixedVariant,
                },
              ]}
            >
              {!anyReminderEnabled && notificationSync.permission === 'unknown'
                ? 'Reminders default to off. Toggle any reminder below when you want local on-device alerts.'
                : scheduledPeriodLabel
                  ? `Next early period alert scheduled for ${scheduledPeriodLabel}.`
                  : notificationSync.statusMessage}
            </Text>

            {anyReminderEnabled && notificationSync.permission === 'unknown' && (
              <View style={styles.statusActionsRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Allow local notifications"
                  onPress={requestNotificationsManually}
                  style={styles.enableNotifBtn}
                >
                  <Text
                    style={[
                      styles.enableNotifText,
                      { fontFamily: typography.fontFamily.bold },
                    ]}
                  >
                    Allow notifications
                  </Text>
                </Pressable>
              </View>
            )}
            {anyReminderEnabled && notificationSync.permission === 'denied' && (
              <View style={styles.statusActionsRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open device settings"
                  onPress={() => Linking.openSettings().catch(() => {})}
                  style={styles.openSettingsBtn}
                >
                  <Text
                    style={[
                      styles.openSettingsText,
                      { fontFamily: typography.fontFamily.semiBold },
                    ]}
                  >
                    Open OS Settings
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>

        {/* Card 1: Period-coming alerts */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.iconTitleRow}>
              <View style={[styles.iconCircle, { backgroundColor: palette.primaryFixed }]}>
                <MaterialIcons
                  name="notifications-active"
                  size={22}
                  color={palette.primary}
                />
              </View>
              <View style={styles.cardLabelCol}>
                <Text
                  accessibilityRole="header"
                  style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}
                >
                  Period-coming alerts
                </Text>
                <Text style={[styles.cardSub, { fontFamily: typography.fontFamily.regular }]}>
                  Gentle heads-up before your cycle starts
                </Text>
              </View>
            </View>
            <RoseSwitch
              value={reminderSettings.periodAlertEnabled}
              accessibilityLabel="Toggle period-coming alerts"
              onValueChange={(next) =>
                updateReminderSettings({ periodAlertEnabled: next })
              }
            />
          </View>

          <View
            style={[
              styles.daysBlock,
              !reminderSettings.periodAlertEnabled && styles.dimmed,
            ]}
          >
            <Text style={[styles.subLabel, { fontFamily: typography.fontFamily.semiBold }]}>
              Notify me before
            </Text>
            <View
              style={styles.daysGrid}
              accessibilityRole="radiogroup"
              accessibilityLabel="Days before predicted period to notify"
            >
              {DAY_PILLS.map((d) => {
                const selected = reminderSettings.periodDaysBefore === d;
                return (
                  <FocusablePressable
                    key={d}
                    disabled={!reminderSettings.periodAlertEnabled}
                    accessibilityRole="radio"
                    accessibilityLabel={`${d} days before period`}
                    accessibilityState={{
                      checked: selected,
                      disabled: !reminderSettings.periodAlertEnabled,
                    }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      updateReminderSettings({ periodDaysBefore: d });
                    }}
                    style={[
                      styles.dayPill,
                      selected && styles.dayPillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayPillText,
                        { fontFamily: typography.fontFamily.semiBold },
                        selected && styles.dayPillTextSelected,
                      ]}
                    >
                      {d}d
                    </Text>
                  </FocusablePressable>
                );
              })}
            </View>
          </View>
          <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
            Purpose: Schedules a local notification on this device before your predicted period window. No remote push tokens are collected.
          </Text>
        </View>

        {/* Card 2: Daily log reminder */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.iconTitleRow}>
              <View style={[styles.iconCircle, { backgroundColor: palette.secondaryFixed }]}>
                <MaterialIcons
                  name="edit-calendar"
                  size={22}
                  color={palette.secondary}
                />
              </View>
              <View style={styles.cardLabelCol}>
                <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}>
                  Daily log reminder
                </Text>
                <Text style={[styles.cardSub, { fontFamily: typography.fontFamily.regular }]}>
                  Check in with your mood &amp; symptoms
                </Text>
              </View>
            </View>
            <RoseSwitch
              value={reminderSettings.dailyLogEnabled}
              accessibilityLabel="Toggle daily log reminder"
              onValueChange={(next) =>
                updateReminderSettings({ dailyLogEnabled: next })
              }
            />
          </View>

          <View
            style={[
              styles.timeRow,
              !reminderSettings.dailyLogEnabled && styles.dimmed,
            ]}
          >
            <Text style={[styles.subLabel, { fontFamily: typography.fontFamily.semiBold }]}>
              Reminder time
            </Text>
            <FocusablePressable
              ref={timeTriggerRef}
              disabled={!reminderSettings.dailyLogEnabled}
              accessibilityRole="button"
              accessibilityLabel={`Change daily reminder time, currently ${formatTime12h(
                reminderSettings.dailyLogHour,
                reminderSettings.dailyLogMinute
              )}`}
              accessibilityState={{ disabled: !reminderSettings.dailyLogEnabled }}
              onPress={() => setTimePickerOpen(true)}
              style={styles.timePill}
            >
              <MaterialIcons
                name="schedule"
                size={19}
                color={palette.onSecondaryFixedVariant}
                importantForAccessibility="no-hide-descendants"
              />
              <Text style={[styles.timeText, { fontFamily: typography.fontFamily.bold }]}>
                {formatTime12h(
                  reminderSettings.dailyLogHour,
                  reminderSettings.dailyLogMinute
                )}
              </Text>
            </FocusablePressable>
          </View>
          <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
            Purpose: Triggers an optional daily reminder locally on this phone at your chosen time.
          </Text>
        </View>

        {/* Card 3: Relief & self-care reminder */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.iconTitleRow}>
              <View style={[styles.iconCircle, { backgroundColor: palette.tertiaryFixed }]}>
                <MaterialIcons name="spa" size={22} color={palette.tertiary} />
              </View>
              <View style={styles.cardLabelCol}>
                <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}>
                  Relief &amp; self-care reminder
                </Text>
                <Text style={[styles.cardSub, { fontFamily: typography.fontFamily.regular }]}>
                  Gentle prompts for rest, tea, or warmth
                </Text>
              </View>
            </View>
            <RoseSwitch
              value={reminderSettings.reliefReminderEnabled}
              accessibilityLabel="Toggle relief and self-care reminder"
              onValueChange={(next) =>
                updateReminderSettings({ reliefReminderEnabled: next })
              }
            />
          </View>
          <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
            Purpose: Schedules optional self-care reminder prompts locally on this device only.
          </Text>
        </View>

        {/* Privacy & Consent Card */}
        <View style={styles.privacyCard}>
          <View
            style={styles.privacyIcon}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            <MaterialIcons name="eco" size={20} color={palette.tertiary} />
          </View>
          <View style={styles.privacyTextCol}>
            <Text
              accessibilityRole="header"
              style={[styles.privacyTitle, { fontFamily: typography.fontFamily.bold }]}
            >
              Encrypted local storage &amp; optional sync
            </Text>
            <Text style={[styles.privacyBody, { fontFamily: typography.fontFamily.regular }]}>
              Your cycle, mood, and symptom logs are encrypted on this device with a key stored in OS Keychain/Keystore (expo-secure-store). If you leave Optional Encrypted Sync off, nothing is uploaded. If you opt into Encrypted Sync, records are end-to-end encrypted before leaving your device; the sync server still sees your email, hashed IP, ciphertext sizes, timestamps, and audit event types.
            </Text>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Manage privacy and consent settings"
              onPress={() => router.push('/privacy')}
              style={styles.privacyLinkBtn}
            >
              <MaterialIcons name="verified-user" size={18} color={palette.primary} importantForAccessibility="no-hide-descendants" />
              <Text style={[styles.privacyLinkText, { fontFamily: typography.fontFamily.bold }]}>
                Privacy &amp; Consent
              </Text>
            </FocusablePressable>
          </View>
        </View>

        {/* Opt-in End-to-End Encrypted Sync Card */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.iconTitleRow}>
              <View
                style={[styles.iconCircle, { backgroundColor: palette.primaryFixed }]}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
              >
                <MaterialIcons name="lock" size={22} color={palette.primary} />
              </View>
              <View style={styles.cardLabelCol}>
                <Text
                  accessibilityRole="header"
                  style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}
                >
                  {syncSummary.title}
                </Text>
                <Text
                  accessibilityLiveRegion="polite"
                  style={[styles.cardSub, { fontFamily: typography.fontFamily.regular }]}
                >
                  {syncSummary.detail}
                </Text>
              </View>
            </View>
          </View>
          <Text style={[styles.syncWarningText, { fontFamily: typography.fontFamily.semiBold }]}>
            If you lose your passphrase and recovery key, we cannot recover your data.
          </Text>
          {!consent?.syncAccepted && syncStatus.state === 'disabled' ? (
            <View style={styles.dataButtons}>
              <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
                {cloudDataRetainedNotice
                  ? 'Cloud sync consent is off and this device is signed out. Previously synced encrypted records remain on the server until you delete your cloud account in Privacy & Consent.'
                  : 'Optional encrypted sync consent is off. Turn on Optional Encrypted Sync in Privacy & Consent if you want to back up encrypted records across devices.'}
              </Text>
              <FocusablePressable
                accessibilityRole="button"
                accessibilityLabel="Open Privacy and Consent to review sync consent"
                onPress={() => router.push('/privacy')}
                style={styles.dataBtnSecondary}
              >
                <MaterialIcons name="verified-user" size={19} color={palette.primary} importantForAccessibility="no-hide-descendants" />
                <Text style={[styles.dataBtnSecondaryText, { fontFamily: typography.fontFamily.bold }]}>
                  Manage sync consent
                </Text>
              </FocusablePressable>
            </View>
          ) : (
            <View style={styles.dataButtons}>
              <FocusablePressable
                ref={syncTriggerRef}
                accessibilityRole="button"
                accessibilityLabel="Configure optional encrypted sync"
                onPress={() => setSyncModalOpen(true)}
                style={styles.dataBtnSecondary}
              >
                <MaterialIcons name="sync-lock" size={19} color={palette.primary} importantForAccessibility="no-hide-descendants" />
                <Text style={[styles.dataBtnSecondaryText, { fontFamily: typography.fontFamily.bold }]}>
                  {syncStatus.state === 'disabled'
                    ? 'Set up optional encrypted sync'
                    : 'Manage encrypted sync'}
                </Text>
              </FocusablePressable>
              {syncStatus.encryptionActive && (
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Sync now"
                  onPress={async () => {
                    const res = await syncClient.flushSync();
                    showToast(res.synced ? 'Encrypted sync complete' : 'Queued offline');
                  }}
                  style={styles.dataBtnNeutral}
                >
                  <MaterialIcons name="sync" size={19} color={palette.onSurface} importantForAccessibility="no-hide-descendants" />
                  <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                    Sync now
                  </Text>
                </FocusablePressable>
              )}
            </View>
          )}
        </View>

        {/* Cycle Display Preferences */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.iconTitleRow}>
              <View style={[styles.iconCircle, { backgroundColor: palette.goldFixed }]}>
                <MaterialIcons name="wb-sunny" size={22} color={palette.goldDeep} />
              </View>
              <View style={styles.cardLabelCol}>
                <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}>
                  Show estimated fertile window (not for contraception)
                </Text>
                <Text style={[styles.cardSub, { fontFamily: typography.fontFamily.regular }]}>
                  Off by default. When on, Calendar and Cycle Ring display mathematical mid-cycle estimates (never contraception or fertility advice).
                </Text>
              </View>
            </View>
            <RoseSwitch
              value={showFertileWindow}
              accessibilityLabel="Show estimated fertile window, not for contraception"
              onValueChange={(next) => setShowFertileWindow(next)}
            />
          </View>
        </View>

        {/* Data Controls */}
        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
          >
            Your data controls
          </Text>

          <View style={styles.dataButtons}>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Export cycle data as JSON"
              accessibilityState={{ disabled: exporting }}
              onPress={handleExportJson}
              style={styles.dataBtnSecondary}
            >
              <MaterialIcons name="download" size={19} color={palette.primary} importantForAccessibility="no-hide-descendants" />
              <Text style={[styles.dataBtnSecondaryText, { fontFamily: typography.fontFamily.bold }]}>
                {exporting ? 'Preparing export...' : 'Export JSON backup'}
              </Text>
            </FocusablePressable>

            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Update cycle setup"
              onPress={() => router.push('/onboarding')}
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="tune" size={19} color={palette.onSurface} importantForAccessibility="no-hide-descendants" />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Update cycle defaults
              </Text>
            </FocusablePressable>

            <FocusablePressable
              ref={deleteTriggerRef}
              accessibilityRole="button"
              accessibilityLabel="Delete all cycle data"
              onPress={() => setConfirmDeleteOpen(true)}
              style={styles.dataBtnDanger}
            >
              <MaterialIcons name="delete-outline" size={19} color={palette.error} importantForAccessibility="no-hide-descendants" />
              <Text style={[styles.dataBtnDangerText, { fontFamily: typography.fontFamily.bold }]}>
                Delete all data
              </Text>
            </FocusablePressable>
          </View>
        </View>

        {/* Legal & Medical Documents */}
        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
          >
            Legal &amp; Medical Notices
          </Text>
          <View style={styles.dataButtons}>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Read Privacy Policy"
              onPress={() => router.push('/privacy-policy')}
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="description" size={19} color={palette.primary} importantForAccessibility="no-hide-descendants" />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Privacy Policy
              </Text>
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Read Terms of Service"
              onPress={() => router.push('/terms')}
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="gavel" size={19} color={palette.primary} importantForAccessibility="no-hide-descendants" />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Terms of Service
              </Text>
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Read Medical Disclaimer"
              onPress={() => router.push('/medical-disclaimer')}
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="health-and-safety" size={19} color={palette.primary} importantForAccessibility="no-hide-descendants" />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Medical Disclaimer
              </Text>
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Your data rights and grievances"
              onPress={() => router.push('/rights-grievances')}
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="support-agent" size={19} color={palette.primary} importantForAccessibility="no-hide-descendants" />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Your data rights &amp; grievances
              </Text>
            </FocusablePressable>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Open public account deletion instructions"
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
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="open-in-new" size={19} color={palette.primary} importantForAccessibility="no-hide-descendants" />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Public deletion page ({LEGAL_PLACEHOLDERS.PUBLIC_DELETE_ACCOUNT_URL})
              </Text>
            </FocusablePressable>
          </View>
        </View>

        {/* Subtle Medical Disclaimer Card */}
        <FocusablePressable
          accessibilityRole="button"
          accessibilityLabel="Medical disclaimer summary. Tap to read full details."
          onPress={() => router.push('/medical-disclaimer')}
          style={styles.disclaimerCard}
        >
          <MaterialIcons
            name="info-outline"
            size={19}
            color={palette.onSurfaceVariant}
            importantForAccessibility="no-hide-descendants"
          />
          <Text style={[styles.disclaimerText, { fontFamily: typography.fontFamily.regular }]}>
            Flowly is designed for personal wellness tracking and cycle awareness. Predictions are statistical estimates only—not for contraception, fertility planning, diagnosis, or medical treatment. Always consult a healthcare provider with any health concerns.
          </Text>
        </FocusablePressable>
        </ScrollView>
      </View>

      <RoseTimePickerModal
        visible={timePickerOpen}
        hour={reminderSettings.dailyLogHour}
        minute={reminderSettings.dailyLogMinute}
        returnFocusRef={timeTriggerRef}
        onConfirm={(h, m) => {
          updateReminderSettings({ dailyLogHour: h, dailyLogMinute: m });
          showToast(`Daily reminder set to ${formatTime12h(h, m)}`);
        }}
        onClose={() => setTimePickerOpen(false)}
      />

      {/* Optional Encrypted Sync Setup Modal */}
      <Modal
        visible={syncModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSyncModalOpen(false)}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Close sync dialog"
            onPress={() => setSyncModalOpen(false)}
          />
          <ScrollView
            contentContainerStyle={styles.modalScrollWrap}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.modalCard}>
              <Text
                ref={syncModalTitleRef}
                accessibilityRole="header"
                style={[styles.modalTitle, { fontFamily: typography.fontFamily.bold }]}
              >
                Optional Encrypted Sync
              </Text>
              <Text style={[styles.modalBody, { fontFamily: typography.fontFamily.regular }]}>
                Flowly encrypts every record before leaving your device. The server never sees your decryption key, passphrase, or recovery key—it still sees your email, hashed IP, ciphertext sizes, timestamps, and audit event types. Keep your E2EE passphrase separate from your login password. If you lose both your passphrase and recovery key, we cannot recover your data.
              </Text>

              {recoveryKeyShown ? (
                <View style={styles.recoveryBox}>
                  <View style={styles.recoveryHeaderRow}>
                    <Text
                      accessibilityRole="header"
                      style={[styles.recoveryHeading, { fontFamily: typography.fontFamily.bold }]}
                    >
                      Save this Recovery Key once:
                    </Text>
                    <FocusablePressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        revealRecoveryKey
                          ? 'Hide recovery key'
                          : 'Show recovery key on screen'
                      }
                      accessibilityState={{ checked: revealRecoveryKey }}
                      onPress={() => {
                        setRevealRecoveryKey((prev) => {
                          const next = !prev;
                          AccessibilityInfo.announceForAccessibility(
                            next
                              ? 'Recovery key revealed on screen. Keep it private.'
                              : 'Recovery key hidden.'
                          );
                          return next;
                        });
                      }}
                      style={styles.showHideBtn}
                    >
                      <Text style={[styles.showHideText, { fontFamily: typography.fontFamily.bold }]}>
                        {revealRecoveryKey ? 'Hide' : 'Show'}
                      </Text>
                    </FocusablePressable>
                  </View>
                  {revealRecoveryKey ? (
                    <Text
                      selectable
                      accessibilityLabel="Recovery key text, press and hold to copy"
                      style={[styles.recoveryValue, { fontFamily: typography.fontFamily.bold }]}
                    >
                      {recoveryKeyShown}
                    </Text>
                  ) : (
                    <Text
                      accessibilityLabel="Recovery key hidden. Activate Show to reveal and copy it."
                      style={[styles.recoveryValue, { fontFamily: typography.fontFamily.bold }]}
                    >
                      ••••-••••-••••-•••• (tap Show to reveal and copy)
                    </Text>
                  )}
                </View>
              ) : (
                <View style={styles.syncInputs}>
                  {syncStatus.state === 'disabled' && (
                    <>
                      <View style={styles.fieldGroup}>
                        <Text style={[styles.inputLabel, { fontFamily: typography.fontFamily.semiBold }]}>
                          Email
                        </Text>
                        <TextInput
                          value={syncEmail}
                          onChangeText={(t) => {
                            setSyncEmail(t);
                            if (syncFormError) setSyncFormError(null);
                          }}
                          onFocus={() => setFocusedSyncField('email')}
                          onBlur={() => setFocusedSyncField(null)}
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
                            styles.syncInput,
                            focusedSyncField === 'email' && styles.inputFocused,
                            { fontFamily: typography.fontFamily.regular },
                          ]}
                        />
                        <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
                          Purpose: Identifies your optional sync account for sign-in, verification, and account deletion.
                        </Text>
                      </View>
                      <View style={styles.fieldGroup}>
                        <Text style={[styles.inputLabel, { fontFamily: typography.fontFamily.semiBold }]}>
                          Login password (12+ chars)
                        </Text>
                        <View style={styles.passwordRow}>
                          <TextInput
                            value={syncLoginPw}
                            onChangeText={(t) => {
                              setSyncLoginPw(t);
                              if (syncFormError) setSyncFormError(null);
                            }}
                            onFocus={() => setFocusedSyncField('loginPw')}
                            onBlur={() => setFocusedSyncField(null)}
                            placeholder="At least 12 characters"
                            placeholderTextColor={palette.mutedText}
                            selectionColor={palette.rose}
                            cursorColor={palette.primary}
                            secureTextEntry={!showSyncLoginPw}
                            autoComplete="current-password"
                            textContentType="password"
                            accessibilityLabel="Login password, minimum 12 characters"
                            style={[
                              styles.syncInput,
                              styles.passwordInput,
                              focusedSyncField === 'loginPw' && styles.inputFocused,
                              { fontFamily: typography.fontFamily.regular },
                            ]}
                          />
                          <FocusablePressable
                            accessibilityRole="button"
                            accessibilityLabel={
                              showSyncLoginPw ? 'Hide login password' : 'Show login password'
                            }
                            accessibilityState={{ checked: showSyncLoginPw }}
                            onPress={() => setShowSyncLoginPw((s) => !s)}
                            style={styles.showHideBtn}
                          >
                            <Text style={[styles.showHideText, { fontFamily: typography.fontFamily.bold }]}>
                              {showSyncLoginPw ? 'Hide' : 'Show'}
                            </Text>
                          </FocusablePressable>
                        </View>
                        <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
                          Purpose: Authenticates your device session with the sync server. Never used to encrypt health data.
                        </Text>
                      </View>
                    </>
                  )}
                  <View style={styles.fieldGroup}>
                    <Text style={[styles.inputLabel, { fontFamily: typography.fontFamily.semiBold }]}>
                      Separate E2EE passphrase (12+ chars)
                    </Text>
                    <View style={styles.passwordRow}>
                      <TextInput
                        value={syncPassphrase}
                        onChangeText={(t) => {
                          setSyncPassphrase(t);
                          if (syncFormError) setSyncFormError(null);
                        }}
                        onFocus={() => setFocusedSyncField('passphrase')}
                        onBlur={() => setFocusedSyncField(null)}
                        placeholder="Separate from login password"
                        placeholderTextColor={palette.mutedText}
                        selectionColor={palette.rose}
                        cursorColor={palette.primary}
                        secureTextEntry={!showSyncPassphrase}
                        autoComplete="off"
                        importantForAutofill="no"
                        textContentType="none"
                        autoCorrect={false}
                        autoCapitalize="none"
                        spellCheck={false}
                        accessibilityLabel="Separate E2EE encryption passphrase, minimum 12 characters"
                        style={[
                          styles.syncInput,
                          styles.passwordInput,
                          focusedSyncField === 'passphrase' && styles.inputFocused,
                          { fontFamily: typography.fontFamily.regular },
                        ]}
                      />
                      <FocusablePressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          showSyncPassphrase ? 'Hide encryption passphrase' : 'Show encryption passphrase'
                        }
                        accessibilityState={{ checked: showSyncPassphrase }}
                        onPress={() => setShowSyncPassphrase((s) => !s)}
                        style={styles.showHideBtn}
                      >
                        <Text style={[styles.showHideText, { fontFamily: typography.fontFamily.bold }]}>
                          {showSyncPassphrase ? 'Hide' : 'Show'}
                        </Text>
                      </FocusablePressable>
                    </View>
                    <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
                      Purpose: Stays on your phone to derive your local encryption key (KEK) so the server only stores ciphertext.
                    </Text>
                  </View>

                  {syncFormError && (
                    <Text
                      accessibilityLiveRegion="polite"
                      accessibilityRole="alert"
                      style={[styles.errorText, { fontFamily: typography.fontFamily.semiBold }]}
                    >
                      {syncFormError}
                    </Text>
                  )}

                  <View style={styles.modalLegalRow}>
                    <FocusablePressable
                      accessibilityRole="button"
                      accessibilityLabel="Read Privacy Policy before creating sync account"
                      onPress={() => {
                        setSyncModalOpen(false);
                        router.push('/privacy-policy');
                      }}
                      style={styles.modalLegalBtn}
                    >
                      <Text style={[styles.modalLegalText, { fontFamily: typography.fontFamily.bold }]}>
                        Privacy Policy
                      </Text>
                    </FocusablePressable>
                    <FocusablePressable
                      accessibilityRole="button"
                      accessibilityLabel="Read Terms of Service before creating sync account"
                      onPress={() => {
                        setSyncModalOpen(false);
                        router.push('/terms');
                      }}
                      style={styles.modalLegalBtn}
                    >
                      <Text style={[styles.modalLegalText, { fontFamily: typography.fontFamily.bold }]}>
                        Terms of Service
                      </Text>
                    </FocusablePressable>
                  </View>
                </View>
              )}

              <View style={styles.modalActions}>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Close sync dialog"
                  onPress={() => {
                    setRecoveryKeyShown(null);
                    setRevealRecoveryKey(false);
                    setSyncModalOpen(false);
                  }}
                  style={styles.modalCancelBtn}
                >
                  <Text style={[styles.modalCancelText, { fontFamily: typography.fontFamily.bold }]}>
                    Close
                  </Text>
                </FocusablePressable>
                {!recoveryKeyShown && (
                  <FocusablePressable
                    accessibilityRole="button"
                    accessibilityLabel="Connect encrypted sync"
                    accessibilityState={{ disabled: syncBusy }}
                    disabled={syncBusy}
                    onPress={handleEnableSync}
                    style={styles.modalConfirmRoseBtn}
                  >
                    <Text style={[styles.modalDeleteText, { fontFamily: typography.fontFamily.bold }]}>
                      {syncBusy ? 'Working...' : 'Connect'}
                    </Text>
                  </FocusablePressable>
                )}
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={confirmDeleteOpen}
        transparent
        animationType="fade"
        onRequestClose={closeLocalDeleteModal}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Cancel delete dialog"
            onPress={closeLocalDeleteModal}
          />
          <ScrollView
            contentContainerStyle={styles.modalScrollWrap}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.modalCard}>
              <Text
                ref={deleteModalTitleRef}
                accessibilityRole="header"
                style={[styles.modalTitle, { fontFamily: typography.fontFamily.bold }]}
              >
                Delete all Flowly data?
              </Text>
              <Text style={[styles.modalBody, { fontFamily: typography.fontFamily.regular }]}>
                This cannot be undone. It permanently removes your cycle history, daily logs, notes, reminder schedules, cached export files, local encryption key, and consent record from this device (and clears local sync tokens). If you used Optional Cloud Sync, delete your cloud account separately in Privacy &amp; Consent. You may want to export a JSON backup first.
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
                  onFocus={() => setFocusedSyncField('localDeleteConfirm')}
                  onBlur={() => setFocusedSyncField(null)}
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
                    styles.syncInput,
                    focusedSyncField === 'localDeleteConfirm' && styles.inputFocused,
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
                  accessibilityLabel="Cancel delete"
                  onPress={closeLocalDeleteModal}
                  style={styles.modalCancelBtn}
                >
                  <Text style={[styles.modalCancelText, { fontFamily: typography.fontFamily.bold }]}>
                    Cancel
                  </Text>
                </FocusablePressable>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Confirm delete all data"
                  accessibilityState={{ disabled: localDeleteBusy }}
                  disabled={localDeleteBusy}
                  onPress={handleConfirmDelete}
                  style={styles.modalDeleteBtn}
                >
                  <Text style={[styles.modalDeleteText, { fontFamily: typography.fontFamily.bold }]}>
                    {localDeleteBusy ? 'Deleting...' : 'Delete all'}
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
  statusBanner: {
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  statusBannerOk: {
    backgroundColor: palette.tertiaryFixed,
  },
  statusBannerWarn: {
    backgroundColor: palette.primaryFixed,
  },
  statusTextCol: {
    flex: 1,
    gap: 4,
  },
  statusTitle: {
    ...typography.labelLg,
  },
  statusBody: {
    ...typography.bodySm,
  },
  statusActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  enableNotifBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    justifyContent: 'center',
  },
  enableNotifText: {
    ...typography.labelMd,
    color: palette.onPrimary,
  },
  openSettingsBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLowest,
    justifyContent: 'center',
  },
  openSettingsText: {
    ...typography.labelMd,
    color: palette.onPrimaryFixedVariant,
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 14,
    ...shadows.card,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  iconTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabelCol: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  cardSub: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  dimmed: {
    opacity: 0.45,
  },
  daysBlock: {
    gap: 10,
  },
  subLabel: {
    ...typography.labelMd,
    color: palette.onSurfaceVariant,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayPill: {
    flexGrow: 1,
    minWidth: 52,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPillSelected: {
    backgroundColor: palette.primaryFixed,
    borderWidth: 1.5,
    borderColor: palette.primary,
  },
  dayPillText: {
    ...typography.labelMd,
    color: palette.onSurfaceVariant,
  },
  dayPillTextSelected: {
    color: palette.onPrimaryFixedVariant,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timePill: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radii.full,
    backgroundColor: palette.secondaryFixed,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeText: {
    ...typography.labelLg,
    color: palette.onSecondaryFixedVariant,
  },
  privacyCard: {
    backgroundColor: palette.tertiaryFixedTint,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    ...shadows.soft,
  },
  privacyIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: palette.tertiaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyTextCol: {
    flex: 1,
    gap: 4,
  },
  privacyTitle: {
    ...typography.headlineSm,
    color: palette.onTertiaryFixedVariant,
  },
  privacyBody: {
    ...typography.bodyMd,
    color: palette.onTertiaryFixedVariant,
  },
  dataButtons: {
    gap: 10,
  },
  dataBtnSecondary: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.primaryFixed,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dataBtnSecondaryText: {
    ...typography.labelLg,
    color: palette.primary,
  },
  dataBtnNeutral: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dataBtnNeutralText: {
    ...typography.labelLg,
    color: palette.onSurface,
  },
  dataBtnDanger: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.errorContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dataBtnDangerText: {
    ...typography.labelLg,
    color: palette.error,
  },
  disclaimerCard: {
    backgroundColor: palette.surfaceContainerLow,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  disclaimerText: {
    flex: 1,
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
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
    flexWrap: 'wrap',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    ...typography.labelLg,
    color: palette.onSurface,
  },
  modalDeleteBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDeleteText: {
    ...typography.labelLg,
    color: palette.onError,
  },
  syncWarningText: {
    ...typography.bodySm,
    color: palette.onPrimaryFixedVariant,
    backgroundColor: palette.primaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.default,
  },
  syncInputs: {
    gap: 10,
  },
  fieldGroup: {
    gap: 4,
  },
  inputLabel: {
    ...typography.labelMd,
    color: palette.onSurface,
  },
  syncInput: {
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
  recoveryBox: {
    backgroundColor: palette.secondaryFixed,
    borderRadius: radii.default,
    padding: 12,
    gap: 6,
  },
  recoveryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  recoveryHeading: {
    ...typography.labelMd,
    color: palette.onSecondaryFixedVariant,
  },
  recoveryValue: {
    ...typography.bodySm,
    color: palette.onSecondaryFixed,
  },
  modalConfirmRoseBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  purposeText: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    lineHeight: 18,
  },
  privacyLinkBtn: {
    minHeight: 48,
    marginTop: 10,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: palette.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'flex-start',
  },
  privacyLinkText: {
    ...typography.labelLg,
    color: palette.primary,
  },
  modalLegalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  modalLegalBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    backgroundColor: palette.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalLegalText: {
    ...typography.labelMd,
    color: palette.onPrimaryFixedVariant,
  },
});
