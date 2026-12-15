import React, { useRef, useState } from 'react';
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
import { FocusablePressable } from '../components/FocusablePressable';
import { useFlowlyStore } from '../lib/store';
import { useModalFocus } from '../lib/useModalFocus';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

export default function RecoveryScreen() {
  const recoveryError = useFlowlyStore((s) => s.recoveryError);
  const hydrate = useFlowlyStore((s) => s.hydrate);
  const eraseCorruptLocalDataAndReset = useFlowlyStore(
    (s) => s.eraseCorruptLocalDataAndReset
  );
  const showToast = useFlowlyStore((s) => s.showToast);

  const [retrying, setRetrying] = useState(false);
  const [confirmEraseOpen, setConfirmEraseOpen] = useState(false);
  const [erasing, setErasing] = useState(false);
  const eraseTriggerRef = useRef<any>(null);
  const modalTitleRef = useModalFocus(confirmEraseOpen, eraseTriggerRef);

  const handleTryAgain = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await hydrate();
      const nextRecovery = useFlowlyStore.getState().recoveryError;
      if (!nextRecovery) {
        showToast('Local data unlocked');
        router.replace('/');
      } else {
        showToast('Still unable to read local encrypted data');
      }
    } finally {
      setRetrying(false);
    }
  };

  const handleConfirmErase = async () => {
    if (erasing) return;
    setErasing(true);
    try {
      await eraseCorruptLocalDataAndReset();
      setConfirmEraseOpen(false);
      showToast('Unreadable local vault erased');
      router.replace('/consent');
    } finally {
      setErasing(false);
    }
  };

  const reasonDetail =
    recoveryError?.reason === 'missing_key'
      ? 'The local decryption key is missing from your device Keychain / Keystore, so Flowly cannot unlock your saved cycle data.'
      : 'Your encrypted local data could not be verified or decrypted. Flowly has left the stored file untouched so nothing is overwritten.';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View
        style={{ flex: 1 }}
        importantForAccessibility={confirmEraseOpen ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={confirmEraseOpen}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.card}>
          <View
            style={styles.iconCircle}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            <MaterialIcons name="lock-outline" size={28} color={palette.primary} />
          </View>
          <Text
            accessibilityRole="header"
            style={[styles.title, { fontFamily: typography.fontFamily.bold }]}
          >
            Unable to read your local data
          </Text>
          <Text style={[styles.body, { fontFamily: typography.fontFamily.regular }]}>
            {reasonDetail}
          </Text>
          <Text style={[styles.body, { fontFamily: typography.fontFamily.regular }]}>
            If this happened right after restoring your phone or changing device lock settings, try unlocking again. We did not erase or overwrite your stored file.
          </Text>

          <View style={styles.actions}>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Try again to decrypt local data"
              accessibilityState={{ disabled: retrying }}
              onPress={handleTryAgain}
              disabled={retrying}
              style={styles.primaryBtn}
            >
              <MaterialIcons name="refresh" size={20} color={palette.onPrimary} importantForAccessibility="no-hide-descendants" />
              <Text
                style={[styles.primaryText, { fontFamily: typography.fontFamily.bold }]}
              >
                {retrying ? 'Checking...' : 'Try again'}
              </Text>
            </FocusablePressable>

            <FocusablePressable
              ref={eraseTriggerRef}
              accessibilityRole="button"
              accessibilityLabel="Erase unreadable data and start fresh"
              onPress={() => setConfirmEraseOpen(true)}
              style={styles.dangerBtn}
            >
              <MaterialIcons name="delete-forever" size={20} color={palette.error} importantForAccessibility="no-hide-descendants" />
              <Text
                style={[styles.dangerText, { fontFamily: typography.fontFamily.bold }]}
              >
                Erase and start fresh
              </Text>
            </FocusablePressable>
          </View>
        </View>
        </ScrollView>
      </View>

      <Modal
        visible={confirmEraseOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmEraseOpen(false)}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Cancel erase dialog"
            onPress={() => setConfirmEraseOpen(false)}
          />
          <ScrollView contentContainerStyle={styles.modalScrollWrap} showsVerticalScrollIndicator={false}>
            <View style={styles.modalCard}>
              <Text
                ref={modalTitleRef}
                accessibilityRole="header"
                style={[styles.modalTitle, { fontFamily: typography.fontFamily.bold }]}
              >
                Erase unreadable local data?
              </Text>
              <Text
                style={[styles.modalBody, { fontFamily: typography.fontFamily.regular }]}
              >
                This permanently deletes the unreadable local data and local encryption key on this device so you can start fresh. Unless you previously backed up an export or synced account, local entries cannot be recovered.
              </Text>
              <View style={styles.modalActions}>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel erase"
                  onPress={() => setConfirmEraseOpen(false)}
                  style={styles.cancelBtn}
                >
                  <Text
                    style={[styles.cancelText, { fontFamily: typography.fontFamily.bold }]}
                  >
                    Cancel
                  </Text>
                </FocusablePressable>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Confirm erase and start fresh"
                  accessibilityState={{ disabled: erasing }}
                  onPress={handleConfirmErase}
                  disabled={erasing}
                  style={styles.confirmEraseBtn}
                >
                  <Text
                    style={[
                      styles.confirmEraseText,
                      { fontFamily: typography.fontFamily.bold },
                    ]}
                  >
                    {erasing ? 'Erasing...' : 'Erase everything'}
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
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.margin,
    paddingVertical: spacing.xl,
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.card,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: radii.full,
    backgroundColor: palette.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  body: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
    lineHeight: 22,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: {
    ...typography.labelLg,
    color: palette.onPrimary,
  },
  dangerBtn: {
    minHeight: 50,
    borderRadius: radii.full,
    backgroundColor: palette.errorContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dangerText: {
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
    gap: spacing.md,
    ...shadows.card,
  },
  modalTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  modalBody: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
    lineHeight: 21,
  },
  modalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    ...typography.labelLg,
    color: palette.onSurface,
  },
  confirmEraseBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmEraseText: {
    ...typography.labelLg,
    color: palette.onError,
  },
});
