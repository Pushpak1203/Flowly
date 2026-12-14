import React, { useEffect, useState } from 'react';
import {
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
import { RoseSwitch } from '../components/RoseSwitch';
import {
  RoseTimePickerModal,
  formatTime12h,
} from '../components/RoseTimePickerModal';
import { TopBar } from '../components/TopBar';
import { exportFlowlyDataAsJson } from '../lib/storage';
import { useFlowlyStore } from '../lib/store';
import { describeSyncStatus, syncClient } from '../lib/syncBridge';
import type { SyncStatusSnapshot } from '../../client-sdk/src';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

const DAY_PILLS: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];

export default function SettingsScreen() {
  const reminderSettings = useFlowlyStore((s) => s.reminderSettings);
  const ageGate = useFlowlyStore((s) => s.ageGate);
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
  const [exporting, setExporting] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatusSnapshot>(() =>
    syncClient.getStatus()
  );
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncEmail, setSyncEmail] = useState('');
  const [syncLoginPw, setSyncLoginPw] = useState('');
  const [syncPassphrase, setSyncPassphrase] = useState('');
  const [recoveryKeyShown, setRecoveryKeyShown] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  useEffect(() => {
    const unsub = syncClient.subscribe(setSyncStatus);
    return unsub;
  }, []);

  const syncSummary = describeSyncStatus(syncStatus);

  const handleEnableSync = async () => {
    if (syncBusy) return;
    setSyncBusy(true);
    try {
      if (syncStatus.state === 'disabled') {
        await syncClient.login({
          email: syncEmail,
          loginPassword: syncLoginPw,
          deviceLabel: 'Flowly Mobile',
        });
      }
      if (syncPassphrase.length >= 12) {
        const res = await syncClient.setupEncryption(syncPassphrase);
        setRecoveryKeyShown(res.recoveryKeyFormatted);
        showToast('E2EE sync key created');
      } else {
        showToast('Signed in — add a 12+ char passphrase to unlock sync');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to connect sync');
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
        ageGate,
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
      showToast(
        result.shared ? 'Cycle data exported' : `Saved to ${result.uri}`
      );
    } catch {
      showToast('Unable to export data on this device');
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmDelete = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    setConfirmDeleteOpen(false);
    await resetAllData();
    showToast('All data deleted from device');
    router.replace('/consent');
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
                <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}>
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
            <View style={styles.daysGrid} accessibilityRole="radiogroup">
              {DAY_PILLS.map((d) => {
                const selected = reminderSettings.periodDaysBefore === d;
                return (
                  <Pressable
                    key={d}
                    disabled={!reminderSettings.periodAlertEnabled}
                    accessibilityRole="radio"
                    accessibilityLabel={`${d} days before period`}
                    accessibilityState={{ checked: selected }}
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
                  </Pressable>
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
            <Pressable
              disabled={!reminderSettings.dailyLogEnabled}
              accessibilityRole="button"
              accessibilityLabel={`Change daily reminder time, currently ${formatTime12h(
                reminderSettings.dailyLogHour,
                reminderSettings.dailyLogMinute
              )}`}
              onPress={() => setTimePickerOpen(true)}
              style={styles.timePill}
            >
              <MaterialIcons
                name="schedule"
                size={19}
                color={palette.onSecondaryFixedVariant}
              />
              <Text style={[styles.timeText, { fontFamily: typography.fontFamily.bold }]}>
                {formatTime12h(
                  reminderSettings.dailyLogHour,
                  reminderSettings.dailyLogMinute
                )}
              </Text>
            </Pressable>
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
          <View style={styles.privacyIcon}>
            <MaterialIcons name="eco" size={20} color={palette.tertiary} />
          </View>
          <View style={styles.privacyTextCol}>
            <Text style={[styles.privacyTitle, { fontFamily: typography.fontFamily.bold }]}>
              Encrypted local storage &amp; optional sync
            </Text>
            <Text style={[styles.privacyBody, { fontFamily: typography.fontFamily.regular }]}>
              Your cycle, mood, and symptom logs are encrypted on this device with a key stored in OS Keychain/Keystore (expo-secure-store). If you leave Optional Encrypted Sync off, nothing is uploaded. If you opt into Encrypted Sync, records are end-to-end encrypted before leaving your device; the sync server still sees your email, hashed IP, ciphertext sizes, timestamps, and audit event types.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Manage privacy and consent settings"
              onPress={() => router.push('/privacy')}
              style={styles.privacyLinkBtn}
            >
              <MaterialIcons name="verified-user" size={18} color={palette.primary} />
              <Text style={[styles.privacyLinkText, { fontFamily: typography.fontFamily.bold }]}>
                Privacy &amp; Consent
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Opt-in End-to-End Encrypted Sync Card */}
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.iconTitleRow}>
              <View style={[styles.iconCircle, { backgroundColor: palette.primaryFixed }]}>
                <MaterialIcons name="lock" size={22} color={palette.primary} />
              </View>
              <View style={styles.cardLabelCol}>
                <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}>
                  {syncSummary.title}
                </Text>
                <Text style={[styles.cardSub, { fontFamily: typography.fontFamily.regular }]}>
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open Privacy and Consent to review sync consent"
                onPress={() => router.push('/privacy')}
                style={styles.dataBtnSecondary}
              >
                <MaterialIcons name="verified-user" size={19} color={palette.primary} />
                <Text style={[styles.dataBtnSecondaryText, { fontFamily: typography.fontFamily.bold }]}>
                  Manage sync consent
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.dataButtons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Configure optional encrypted sync"
                onPress={() => setSyncModalOpen(true)}
                style={styles.dataBtnSecondary}
              >
                <MaterialIcons name="sync-lock" size={19} color={palette.primary} />
                <Text style={[styles.dataBtnSecondaryText, { fontFamily: typography.fontFamily.bold }]}>
                  {syncStatus.state === 'disabled'
                    ? 'Set up optional encrypted sync'
                    : 'Manage encrypted sync'}
                </Text>
              </Pressable>
              {syncStatus.encryptionActive && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sync now"
                  onPress={async () => {
                    const res = await syncClient.flushSync();
                    showToast(res.synced ? 'Encrypted sync complete' : 'Queued offline');
                  }}
                  style={styles.dataBtnNeutral}
                >
                  <MaterialIcons name="sync" size={19} color={palette.onSurface} />
                  <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                    Sync now
                  </Text>
                </Pressable>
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
          <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}>
            Your data controls
          </Text>

          <View style={styles.dataButtons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Export cycle data as JSON"
              onPress={handleExportJson}
              style={styles.dataBtnSecondary}
            >
              <MaterialIcons name="download" size={19} color={palette.primary} />
              <Text style={[styles.dataBtnSecondaryText, { fontFamily: typography.fontFamily.bold }]}>
                {exporting ? 'Preparing export...' : 'Export JSON backup'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Update cycle setup"
              onPress={() => router.push('/onboarding')}
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="tune" size={19} color={palette.onSurface} />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Update cycle defaults
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete all cycle data"
              onPress={() => setConfirmDeleteOpen(true)}
              style={styles.dataBtnDanger}
            >
              <MaterialIcons name="delete-outline" size={19} color={palette.error} />
              <Text style={[styles.dataBtnDangerText, { fontFamily: typography.fontFamily.bold }]}>
                Delete all data
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Legal & Medical Documents */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}>
            Legal &amp; Medical Notices
          </Text>
          <View style={styles.dataButtons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Read Privacy Policy"
              onPress={() => router.push('/privacy-policy')}
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="description" size={19} color={palette.primary} />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Privacy Policy
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Read Terms of Service"
              onPress={() => router.push('/terms')}
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="gavel" size={19} color={palette.primary} />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Terms of Service
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Read Medical Disclaimer"
              onPress={() => router.push('/medical-disclaimer')}
              style={styles.dataBtnNeutral}
            >
              <MaterialIcons name="health-and-safety" size={19} color={palette.primary} />
              <Text style={[styles.dataBtnNeutralText, { fontFamily: typography.fontFamily.semiBold }]}>
                Medical Disclaimer
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Subtle Medical Disclaimer Card */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Medical disclaimer summary. Tap to read full details."
          onPress={() => router.push('/medical-disclaimer')}
          style={styles.disclaimerCard}
        >
          <MaterialIcons
            name="info-outline"
            size={19}
            color={palette.onSurfaceVariant}
          />
          <Text style={[styles.disclaimerText, { fontFamily: typography.fontFamily.regular }]}>
            Flowly is designed for personal wellness tracking and cycle awareness. Predictions are statistical estimates only—not for contraception, fertility planning, diagnosis, or medical treatment. Always consult a healthcare provider with any health concerns.
          </Text>
        </Pressable>
      </ScrollView>

      <RoseTimePickerModal
        visible={timePickerOpen}
        hour={reminderSettings.dailyLogHour}
        minute={reminderSettings.dailyLogMinute}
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
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setSyncModalOpen(false)}
        >
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { fontFamily: typography.fontFamily.bold }]}>
              Optional Encrypted Sync
            </Text>
            <Text style={[styles.modalBody, { fontFamily: typography.fontFamily.regular }]}>
              Flowly encrypts every record before leaving your device. The server never sees your decryption key, passphrase, or recovery key—it still sees your email, hashed IP, ciphertext sizes, timestamps, and audit event types. Keep your E2EE passphrase separate from your login password. If you lose both your passphrase and recovery key, we cannot recover your data.
            </Text>

            {recoveryKeyShown ? (
              <View style={styles.recoveryBox}>
                <Text style={[styles.recoveryHeading, { fontFamily: typography.fontFamily.bold }]}>
                  Save this Recovery Key once:
                </Text>
                <Text
                  selectable
                  style={[styles.recoveryValue, { fontFamily: typography.fontFamily.bold }]}
                >
                  {recoveryKeyShown}
                </Text>
              </View>
            ) : (
              <View style={styles.syncInputs}>
                {syncStatus.state === 'disabled' && (
                  <>
                    <TextInput
                      value={syncEmail}
                      onChangeText={setSyncEmail}
                      placeholder="Email"
                      placeholderTextColor={palette.mutedText}
                      selectionColor={palette.rose}
                      cursorColor={palette.primary}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      style={[styles.syncInput, { fontFamily: typography.fontFamily.regular }]}
                    />
                    <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
                      Purpose: Identifies your optional sync account for sign-in, verification, and account deletion.
                    </Text>
                    <TextInput
                      value={syncLoginPw}
                      onChangeText={setSyncLoginPw}
                      placeholder="Login password (12+ chars)"
                      placeholderTextColor={palette.mutedText}
                      selectionColor={palette.rose}
                      cursorColor={palette.primary}
                      secureTextEntry
                      style={[styles.syncInput, { fontFamily: typography.fontFamily.regular }]}
                    />
                    <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
                      Purpose: Authenticates your device session with the sync server. Never used to encrypt health data.
                    </Text>
                  </>
                )}
                <TextInput
                  value={syncPassphrase}
                  onChangeText={setSyncPassphrase}
                  placeholder="Separate E2EE passphrase (12+ chars)"
                  placeholderTextColor={palette.mutedText}
                  selectionColor={palette.rose}
                  cursorColor={palette.primary}
                  secureTextEntry
                  style={[styles.syncInput, { fontFamily: typography.fontFamily.regular }]}
                />
                <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
                  Purpose: Stays on your phone to derive your local encryption key (KEK) so the server only stores ciphertext.
                </Text>
                <View style={styles.modalLegalRow}>
                  <Pressable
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
                  </Pressable>
                  <Pressable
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
                  </Pressable>
                </View>
              </View>
            )}

            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close sync dialog"
                onPress={() => {
                  setRecoveryKeyShown(null);
                  setSyncModalOpen(false);
                }}
                style={styles.modalCancelBtn}
              >
                <Text style={[styles.modalCancelText, { fontFamily: typography.fontFamily.bold }]}>
                  Close
                </Text>
              </Pressable>
              {!recoveryKeyShown && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Connect encrypted sync"
                  onPress={handleEnableSync}
                  style={styles.modalConfirmRoseBtn}
                >
                  <Text style={[styles.modalDeleteText, { fontFamily: typography.fontFamily.bold }]}>
                    {syncBusy ? 'Working...' : 'Connect'}
                  </Text>
                </Pressable>
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={confirmDeleteOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDeleteOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setConfirmDeleteOpen(false)}
        >
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { fontFamily: typography.fontFamily.bold }]}>
              Delete all Flowly data?
            </Text>
            <Text style={[styles.modalBody, { fontFamily: typography.fontFamily.regular }]}>
              This permanently removes your cycle history, daily logs, and reminder preferences from this device. You may want to export a JSON backup first.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel delete"
                onPress={() => setConfirmDeleteOpen(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={[styles.modalCancelText, { fontFamily: typography.fontFamily.bold }]}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Confirm delete all data"
                onPress={handleConfirmDelete}
                style={styles.modalDeleteBtn}
              >
                <Text style={[styles.modalDeleteText, { fontFamily: typography.fontFamily.bold }]}>
                  Delete all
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
    gap: 8,
  },
  dayPill: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPillSelected: {
    backgroundColor: palette.primaryFixed,
    borderWidth: 1,
    borderColor: palette.rose,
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
    backgroundColor: 'rgba(193, 237, 200, 0.42)',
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
  syncInput: {
    minHeight: 48,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outlineVariant,
    paddingHorizontal: 14,
    ...typography.bodyMd,
    color: palette.onSurface,
  },
  recoveryBox: {
    backgroundColor: palette.secondaryFixed,
    borderRadius: radii.default,
    padding: 12,
    gap: 6,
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
