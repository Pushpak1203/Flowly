import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { FocusablePressable } from './FocusablePressable';
import { useModalFocus } from '../lib/useModalFocus';
import {
  addDays,
  addMonths,
  format,
  getDay,
  getDaysInMonth,
  startOfMonth,
  subMonths,
} from 'date-fns';
import {
  formatCalendarDate,
  parseCalendarDate,
  todayCalendarDate,
} from '../lib/prediction';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

interface RoseCalendarPickerModalProps {
  visible: boolean;
  selectedDate: string; // YYYY-MM-DD
  maxDate?: string; // YYYY-MM-DD
  onSelectDate: (dateStr: string) => void;
  onClose: () => void;
  title?: string;
  returnFocusRef?: React.RefObject<any>;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function RoseCalendarPickerModal({
  visible,
  selectedDate,
  maxDate = todayCalendarDate(),
  onSelectDate,
  onClose,
  title = 'Select last period start',
  returnFocusRef,
}: RoseCalendarPickerModalProps) {
  const initialDate = parseCalendarDate(selectedDate) ?? new Date();
  const [viewMonth, setViewMonth] = useState<Date>(startOfMonth(initialDate));

  const daysInMonth = getDaysInMonth(viewMonth);
  const leadingEmpty = getDay(startOfMonth(viewMonth));
  const cells: (Date | null)[] = [
    ...Array.from({ length: leadingEmpty }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(startOfMonth(viewMonth), i)),
  ];

  const today = todayCalendarDate();
  const focusTitleRef = useModalFocus(visible, returnFocusRef);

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
          accessibilityLabel="Close calendar picker"
        />
        <ScrollView
          contentContainerStyle={styles.scrollWrap}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <View style={styles.headerRow}>
              <Text
                ref={focusTitleRef}
                accessibilityRole="header"
                style={[
                  styles.title,
                  { fontFamily: typography.fontFamily.bold },
                ]}
              >
                {title}
              </Text>
              <FocusablePressable
                accessibilityRole="button"
                accessibilityLabel="Close"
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

            <View style={styles.monthHeader}>
              <FocusablePressable
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                onPress={() => setViewMonth((m) => subMonths(m, 1))}
                style={styles.navBtn}
              >
                <MaterialIcons
                  name="chevron-left"
                  size={24}
                  color={palette.onSurfaceVariant}
                  importantForAccessibility="no-hide-descendants"
                />
              </FocusablePressable>
              <Text
                accessibilityRole="header"
                style={[
                  styles.monthTitle,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                {format(viewMonth, 'MMMM yyyy')}
              </Text>
              <FocusablePressable
                accessibilityRole="button"
                accessibilityLabel="Next month"
                onPress={() => setViewMonth((m) => addMonths(m, 1))}
                style={styles.navBtn}
              >
                <MaterialIcons
                  name="chevron-right"
                  size={24}
                  color={palette.onSurfaceVariant}
                  importantForAccessibility="no-hide-descendants"
                />
              </FocusablePressable>
            </View>

            <View style={styles.weekdayRow} accessible={false} importantForAccessibility="no-hide-descendants">
              {WEEKDAYS.map((d, idx) => (
                <Text
                  key={idx}
                  style={[
                    styles.weekdayText,
                    { fontFamily: typography.fontFamily.semiBold },
                  ]}
                >
                  {d}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {cells.map((dateObj, idx) => {
                if (!dateObj) {
                  return <View key={`empty-${idx}`} style={styles.dayCell} />;
                }
                const str = formatCalendarDate(dateObj);
                const isSelected = str === selectedDate;
                const isToday = str === today;
                const isDisabled = maxDate ? str > maxDate : false;

                return (
                  <FocusablePressable
                    key={str}
                    disabled={isDisabled}
                    accessibilityRole="button"
                    accessibilityLabel={`${format(dateObj, 'MMMM d, yyyy')}${isToday ? ', Today' : ''}`}
                    accessibilityState={{ selected: isSelected, disabled: isDisabled }}
                    onPress={() => {
                      onSelectDate(str);
                      onClose();
                    }}
                    style={[
                      styles.dayCell,
                      isSelected && styles.daySelected,
                      !isSelected && isToday && styles.dayToday,
                      isDisabled && styles.dayDisabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        {
                          fontFamily: isSelected
                            ? typography.fontFamily.bold
                            : typography.fontFamily.regular,
                        },
                        isSelected && styles.dayTextSelected,
                        isDisabled && styles.dayTextDisabled,
                      ]}
                    >
                      {dateObj.getDate()}
                    </Text>
                  </FocusablePressable>
                );
              })}
            </View>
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
    ...shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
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
    borderRadius: radii.full,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  navBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    ...typography.labelSm,
    color: palette.onSurfaceVariant,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  daySelected: {
    backgroundColor: palette.primaryContainer,
  },
  dayToday: {
    borderWidth: 2,
    borderColor: palette.primary,
  },
  dayDisabled: {
    opacity: 0.35,
  },
  dayText: {
    ...typography.bodyMd,
    color: palette.onSurface,
  },
  dayTextSelected: {
    color: palette.onPrimary,
  },
  dayTextDisabled: {
    color: palette.outline,
  },
});
