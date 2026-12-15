import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { FocusablePressable } from './FocusablePressable';
import { useModalFocus } from '../lib/useModalFocus';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

interface RoseTimePickerModalProps {
  visible: boolean;
  hour: number; // 0-23
  minute: number; // 0-59
  onConfirm: (hour: number, minute: number) => void;
  onClose: () => void;
  returnFocusRef?: React.RefObject<any>;
}

const PRESET_TIMES: { label: string; hour: number; minute: number }[] = [
  { label: '8:00 AM', hour: 8, minute: 0 },
  { label: '9:00 AM', hour: 9, minute: 0 },
  { label: '12:00 PM', hour: 12, minute: 0 },
  { label: '6:00 PM', hour: 18, minute: 0 },
  { label: '8:00 PM', hour: 20, minute: 0 },
  { label: '9:00 PM', hour: 21, minute: 0 },
];

export function formatTime12h(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const minStr = String(minute).padStart(2, '0');
  return `${h12}:${minStr} ${period}`;
}

export function RoseTimePickerModal({
  visible,
  hour,
  minute,
  onConfirm,
  onClose,
  returnFocusRef,
}: RoseTimePickerModalProps) {
  const [draftHour, setDraftHour] = useState(hour);
  const [draftMinute, setDraftMinute] = useState(minute);
  const focusTitleRef = useModalFocus(visible, returnFocusRef);

  const adjustHour = (delta: number) => {
    setDraftHour((h) => (h + delta + 24) % 24);
  };

  const adjustMinute = (delta: number) => {
    setDraftMinute((m) => (m + delta + 60) % 60);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop} accessibilityViewIsModal>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close time picker"
        />
        <ScrollView
          contentContainerStyle={styles.scrollWrap}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <View style={styles.header}>
              <Text
                ref={focusTitleRef}
                accessibilityRole="header"
                style={[styles.title, { fontFamily: typography.fontFamily.bold }]}
              >
                Daily reminder time
              </Text>
              <FocusablePressable
                accessibilityRole="button"
                accessibilityLabel="Close time picker"
                onPress={onClose}
                style={styles.closeBtn}
              >
                <MaterialIcons
                  name="close"
                  size={22}
                  color={palette.onSurfaceVariant}
                  importantForAccessibility="no-hide-descendants"
                />
              </FocusablePressable>
            </View>

            <View style={styles.stepperRow}>
              <View style={styles.stepperCol}>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Increase hour"
                  onPress={() => adjustHour(1)}
                  style={styles.stepBtn}
                >
                  <MaterialIcons name="keyboard-arrow-up" size={26} color={palette.primary} importantForAccessibility="no-hide-descendants" />
                </FocusablePressable>
                <Text
                  accessibilityLabel={`Hour ${String(draftHour % 12 === 0 ? 12 : draftHour % 12)}`}
                  style={[styles.bigDigit, { fontFamily: typography.fontFamily.bold }]}
                >
                  {String(draftHour % 12 === 0 ? 12 : draftHour % 12).padStart(2, '0')}
                </Text>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Decrease hour"
                  onPress={() => adjustHour(-1)}
                  style={styles.stepBtn}
                >
                  <MaterialIcons name="keyboard-arrow-down" size={26} color={palette.primary} importantForAccessibility="no-hide-descendants" />
                </FocusablePressable>
              </View>

              <Text style={[styles.colon, { fontFamily: typography.fontFamily.bold }]} accessible={false}>:</Text>

              <View style={styles.stepperCol}>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Increase minutes by 15"
                  onPress={() => adjustMinute(15)}
                  style={styles.stepBtn}
                >
                  <MaterialIcons name="keyboard-arrow-up" size={26} color={palette.primary} importantForAccessibility="no-hide-descendants" />
                </FocusablePressable>
                <Text
                  accessibilityLabel={`Minutes ${String(draftMinute).padStart(2, '0')}`}
                  style={[styles.bigDigit, { fontFamily: typography.fontFamily.bold }]}
                >
                  {String(draftMinute).padStart(2, '0')}
                </Text>
                <FocusablePressable
                  accessibilityRole="button"
                  accessibilityLabel="Decrease minutes by 15"
                  onPress={() => adjustMinute(-15)}
                  style={styles.stepBtn}
                >
                  <MaterialIcons name="keyboard-arrow-down" size={26} color={palette.primary} importantForAccessibility="no-hide-descendants" />
                </FocusablePressable>
              </View>

              <FocusablePressable
                accessibilityRole="button"
                accessibilityLabel={`Toggle AM or PM, currently ${draftHour >= 12 ? 'PM' : 'AM'}`}
                onPress={() => adjustHour(12)}
                style={styles.ampmBtn}
              >
                <Text style={[styles.ampmText, { fontFamily: typography.fontFamily.bold }]}>
                  {draftHour >= 12 ? 'PM' : 'AM'}
                </Text>
              </FocusablePressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.presets}
            >
              {PRESET_TIMES.map((preset) => {
                const active =
                  preset.hour === draftHour && preset.minute === draftMinute;
                return (
                  <FocusablePressable
                    key={preset.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${preset.label}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setDraftHour(preset.hour);
                      setDraftMinute(preset.minute);
                    }}
                    style={[styles.presetPill, active && styles.presetPillActive]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        { fontFamily: typography.fontFamily.semiBold },
                        active && styles.presetTextActive,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </FocusablePressable>
                );
              })}
            </ScrollView>

            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel={`Save reminder time ${formatTime12h(draftHour, draftMinute)}`}
              onPress={() => {
                onConfirm(draftHour, draftMinute);
                onClose();
              }}
              style={styles.saveBtn}
            >
              <Text style={[styles.saveText, { fontFamily: typography.fontFamily.bold }]}>
                Set {formatTime12h(draftHour, draftMinute)}
              </Text>
            </FocusablePressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: palette.backdrop,
    justifyContent: 'center',
    padding: spacing.margin,
  },
  scrollWrap: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  closeBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: palette.surfaceContainerLow,
    borderRadius: radii.md,
    paddingVertical: 12,
  },
  stepperCol: {
    alignItems: 'center',
  },
  stepBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  bigDigit: {
    fontSize: 28,
    lineHeight: 34,
    color: palette.onSurface,
  },
  colon: {
    fontSize: 26,
    color: palette.onSurfaceVariant,
  },
  ampmBtn: {
    minWidth: 56,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.secondaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  ampmText: {
    ...typography.labelLg,
    color: palette.onSecondaryFixedVariant,
  },
  presets: {
    gap: 8,
    paddingVertical: 4,
  },
  presetPill: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outline,
    justifyContent: 'center',
    alignItems: 'center',
  },
  presetPillActive: {
    backgroundColor: palette.primaryFixed,
    borderColor: palette.primary,
  },
  presetText: {
    ...typography.labelMd,
    color: palette.onSurfaceVariant,
  },
  presetTextActive: {
    color: palette.onPrimaryFixedVariant,
  },
  saveBtn: {
    minHeight: 50,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.cta,
  },
  saveText: {
    ...typography.labelLg,
    color: palette.onPrimary,
  },
});
