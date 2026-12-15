import React, { useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { addDays, format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { FocusablePressable } from '../components/FocusablePressable';
import { BotanicalIllustration } from '../components/Illustrations';
import { RoseCalendarPickerModal } from '../components/RoseCalendarPickerModal';
import { RoseSwitch } from '../components/RoseSwitch';
import {
  DEFAULT_CYCLE_LENGTH,
  DEFAULT_PERIOD_LENGTH,
  formatCalendarDate,
  parseCalendarDate,
  todayCalendarDate,
} from '../lib/prediction';
import { useFlowlyStore } from '../lib/store';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

const REMINDER_DAYS: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];

export default function OnboardingScreen() {
  const completeOnboarding = useFlowlyStore((s) => s.completeOnboarding);
  const updateConsent = useFlowlyStore((s) => s.updateConsent);
  const consent = useFlowlyStore((s) => s.consent);
  const showToast = useFlowlyStore((s) => s.showToast);

  const defaultStart = formatCalendarDate(addDays(new Date(), -14));

  const [lastPeriodDate, setLastPeriodDate] = useState<string>(defaultStart);
  const [unsureDate, setUnsureDate] = useState(false);
  const [cycleLength, setCycleLength] = useState(DEFAULT_CYCLE_LENGTH);
  const [unsureCycle, setUnsureCycle] = useState(false);
  const [periodLength, setPeriodLength] = useState(DEFAULT_PERIOD_LENGTH);
  const [unsurePeriod, setUnsurePeriod] = useState(false);
  const [enablePeriodAlert, setEnablePeriodAlert] = useState(false);
  const [reminderDays, setReminderDays] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const calendarTriggerRef = useRef<any>(null);

  const parsedDate = parseCalendarDate(lastPeriodDate);
  const formattedDate = parsedDate ? format(parsedDate, 'MM/dd/yyyy') : lastPeriodDate;

  const adjustCycle = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    if (unsureCycle) setUnsureCycle(false);
    setActiveStep(2);
    setCycleLength((prev) => Math.min(45, Math.max(20, prev + delta)));
  };

  const adjustPeriod = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    if (unsurePeriod) setUnsurePeriod(false);
    setActiveStep(3);
    setPeriodLength((prev) => Math.min(10, Math.max(2, prev + delta)));
  };

  const handleStartTracking = async () => {
    if (submitting) return;
    setSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const chosenStart = unsureDate ? defaultStart : lastPeriodDate;
    const chosenCycle = unsureCycle ? DEFAULT_CYCLE_LENGTH : cycleLength;
    const chosenPeriod = unsurePeriod ? DEFAULT_PERIOD_LENGTH : periodLength;

    if (enablePeriodAlert && !consent?.remindersAccepted) {
      await updateConsent({ remindersAccepted: true });
    }

    await completeOnboarding({
      lastPeriodStart: chosenStart,
      cycleLength: chosenCycle,
      periodLength: chosenPeriod,
      enablePeriodAlert,
      reminderDaysBefore: reminderDays,
    });
    showToast('Welcome to Flowly');
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View
        style={{ flex: 1 }}
        importantForAccessibility={calendarOpen ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={calendarOpen}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
        {/* Top Progress Dots */}
        <View style={styles.progressHeader}>
          <View
            style={styles.dotsRow}
            accessible
            accessibilityLabel={`Step ${activeStep} of 4`}
          >
            {[1, 2, 3, 4].map((step) => (
              <View
                key={step}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
                style={[
                  styles.dot,
                  step === activeStep ? styles.dotActive : styles.dotInactive,
                ]}
              />
            ))}
          </View>
          <Text style={[styles.stepLabel, { fontFamily: typography.fontFamily.semiBold }]}>
            Step {activeStep} of 4
          </Text>
        </View>

        {/* Botanical Welcome Header */}
        <View style={styles.hero}>
          <BotanicalIllustration kind="welcome" width={160} height={128} />
          <Text
            accessibilityRole="header"
            style={[styles.title, { fontFamily: typography.fontFamily.bold }]}
          >
            Welcome to Flowly
          </Text>
          <Text style={[styles.subtitle, { fontFamily: typography.fontFamily.regular }]}>
            Your calm, supportive cycle companion.
          </Text>
        </View>

        {/* Card 1: Last Period Start Date */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text
              accessibilityRole="header"
              style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}
            >
              When did your last period start?
            </Text>
            <MaterialIcons name="calendar-today" size={22} color={palette.primary} importantForAccessibility="no-hide-descendants" />
          </View>
          <View style={styles.dateRow}>
            <FocusablePressable
              ref={calendarTriggerRef}
              accessibilityRole="button"
              accessibilityLabel={`Choose last period start date, currently ${formattedDate}`}
              accessibilityState={{ disabled: unsureDate }}
              disabled={unsureDate}
              onPress={() => {
                setActiveStep(1);
                setCalendarOpen(true);
              }}
              style={[styles.datePill, unsureDate && styles.dimmed]}
            >
              <Text style={[styles.datePillText, { fontFamily: typography.fontFamily.semiBold }]}>
                {unsureDate ? 'Estimated (~14d ago)' : formattedDate}
              </Text>
              <MaterialIcons name="event" size={18} color={palette.onSurfaceVariant} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>

            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="I am not sure about my last period start date"
              accessibilityState={{ selected: unsureDate }}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setActiveStep(1);
                setUnsureDate((u) => !u);
              }}
              style={[styles.unsureBtn, unsureDate && styles.unsureBtnActive]}
            >
              <Text
                style={[
                  styles.unsureText,
                  { fontFamily: typography.fontFamily.semiBold },
                  unsureDate && styles.unsureTextActive,
                ]}
              >
                I&apos;m not sure
              </Text>
            </FocusablePressable>
          </View>
          <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
            Purpose: Stored encrypted on this device to calculate your cycle day, phase, and period window estimate.
          </Text>
        </View>

        {/* Card 2: Average Cycle Length */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text
              accessibilityRole="header"
              style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}
            >
              Average cycle length
            </Text>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Not sure of cycle length, use 28 days"
              accessibilityState={{ selected: unsureCycle }}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setActiveStep(2);
                setUnsureCycle((u) => {
                  if (!u) setCycleLength(DEFAULT_CYCLE_LENGTH);
                  return !u;
                });
              }}
              style={[styles.unsureBtn, unsureCycle && styles.unsureBtnActive]}
            >
              <Text
                style={[
                  styles.unsureText,
                  { fontFamily: typography.fontFamily.semiBold },
                  unsureCycle && styles.unsureTextActive,
                ]}
              >
                I&apos;m not sure
              </Text>
            </FocusablePressable>
          </View>

          <View style={[styles.stepperPill, unsureCycle && styles.dimmed]}>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Decrease cycle length"
              onPress={() => adjustCycle(-1)}
              style={styles.stepperBtn}
            >
              <MaterialIcons name="remove" size={22} color={palette.onSurface} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>
            <View style={styles.valueWrap}>
              <Text style={[styles.valueNum, { fontFamily: typography.fontFamily.bold }]}>
                {cycleLength}
              </Text>
              <Text style={[styles.valueUnit, { fontFamily: typography.fontFamily.regular }]}>
                days
              </Text>
            </View>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Increase cycle length"
              onPress={() => adjustCycle(1)}
              style={styles.stepperBtn}
            >
              <MaterialIcons name="add" size={22} color={palette.onSurface} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>
          </View>
          <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
            Purpose: Used on-device to estimate your next period window and current phase until you log completed cycles.
          </Text>
        </View>

        {/* Card 3: Average Period Length */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text
              accessibilityRole="header"
              style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}
            >
              Average period length
            </Text>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Not sure of period length, use 5 days"
              accessibilityState={{ selected: unsurePeriod }}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setActiveStep(3);
                setUnsurePeriod((u) => {
                  if (!u) setPeriodLength(DEFAULT_PERIOD_LENGTH);
                  return !u;
                });
              }}
              style={[styles.unsureBtn, unsurePeriod && styles.unsureBtnActive]}
            >
              <Text
                style={[
                  styles.unsureText,
                  { fontFamily: typography.fontFamily.semiBold },
                  unsurePeriod && styles.unsureTextActive,
                ]}
              >
                I&apos;m not sure
              </Text>
            </FocusablePressable>
          </View>

          <View style={[styles.stepperPill, unsurePeriod && styles.dimmed]}>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Decrease period length"
              onPress={() => adjustPeriod(-1)}
              style={styles.stepperBtn}
            >
              <MaterialIcons name="remove" size={22} color={palette.onSurface} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>
            <View style={styles.valueWrap}>
              <Text style={[styles.valueNum, { fontFamily: typography.fontFamily.bold }]}>
                {periodLength}
              </Text>
              <Text style={[styles.valueUnit, { fontFamily: typography.fontFamily.regular }]}>
                days
              </Text>
            </View>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Increase period length"
              onPress={() => adjustPeriod(1)}
              style={styles.stepperBtn}
            >
              <MaterialIcons name="add" size={22} color={palette.onSurface} importantForAccessibility="no-hide-descendants" />
            </FocusablePressable>
          </View>
          <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
            Purpose: Used on-device to mark expected menstrual days in your calendar and phase view.
          </Text>
        </View>

        {/* Card 4: Period Reminder Preference */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text
              accessibilityRole="header"
              style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}
            >
              Period reminder (optional)
            </Text>
            <RoseSwitch
              accessibilityLabel="Enable optional local period reminder"
              value={enablePeriodAlert}
              onValueChange={(next) => {
                setActiveStep(4);
                setEnablePeriodAlert(next);
              }}
            />
          </View>
          <Text style={[styles.cardSub, { fontFamily: typography.fontFamily.regular }]}>
            {enablePeriodAlert
              ? 'Local reminder scheduled on this device only. OS permission will be requested now.'
              : 'Optional — skipped by default. Turn on only if you want neutral local check-in alerts.'}
          </Text>
          <View style={styles.skipRow}>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Skip reminders and keep off"
              accessibilityState={{ selected: !enablePeriodAlert }}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setActiveStep(4);
                setEnablePeriodAlert(false);
              }}
              style={[styles.skipBtn, !enablePeriodAlert && styles.skipBtnActive]}
            >
              <Text
                style={[
                  styles.skipBtnText,
                  { fontFamily: typography.fontFamily.semiBold },
                  !enablePeriodAlert && styles.skipBtnTextActive,
                ]}
              >
                Skip (keep off)
              </Text>
            </FocusablePressable>
          </View>
          {enablePeriodAlert ? (
            <View
              style={styles.reminderGrid}
              accessibilityRole="radiogroup"
              accessibilityLabel="Days before predicted period to notify"
            >
              {REMINDER_DAYS.map((day) => {
                const selected = reminderDays === day;
                return (
                  <FocusablePressable
                    key={day}
                    accessibilityRole="radio"
                    accessibilityLabel={`${day} days before period`}
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setActiveStep(4);
                      setReminderDays(day);
                    }}
                    style={[
                      styles.reminderPill,
                      selected && styles.reminderPillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.reminderText,
                        { fontFamily: typography.fontFamily.semiBold },
                        selected && styles.reminderTextSelected,
                      ]}
                    >
                      {day}d
                    </Text>
                  </FocusablePressable>
                );
              })}
            </View>
          ) : null}
          <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
            Purpose: Schedules local on-device notifications only. No remote push tokens or servers are used.
          </Text>
        </View>

        {/* Primary CTA */}
        <FocusablePressable
          accessibilityRole="button"
          accessibilityLabel="Start tracking"
          accessibilityState={{ disabled: submitting }}
          disabled={submitting}
          android_ripple={{ color: palette.primaryContainer }}
          onPress={handleStartTracking}
          style={({ pressed }) => [
            styles.ctaBtn,
            pressed && styles.ctaPressed,
          ]}
        >
          <Text style={[styles.ctaText, { fontFamily: typography.fontFamily.bold }]}>
            Start tracking
          </Text>
          <MaterialIcons name="arrow-forward" size={20} color={palette.onPrimary} importantForAccessibility="no-hide-descendants" />
        </FocusablePressable>
        </ScrollView>
      </View>

      <RoseCalendarPickerModal
        visible={calendarOpen}
        selectedDate={lastPeriodDate}
        maxDate={todayCalendarDate()}
        returnFocusRef={calendarTriggerRef}
        onSelectDate={(d) => {
          setLastPeriodDate(d);
          setUnsureDate(false);
          setActiveStep(1);
        }}
        onClose={() => setCalendarOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
  },
  scroll: {
    paddingHorizontal: spacing.margin,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    height: 10,
    borderRadius: radii.full,
  },
  dotActive: {
    width: 28,
    backgroundColor: palette.primary,
  },
  dotInactive: {
    width: 10,
    backgroundColor: palette.primaryFixed,
  },
  stepLabel: {
    ...typography.labelSm,
    color: palette.onSurfaceVariant,
  },
  hero: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  title: {
    ...typography.displayLgMobile,
    color: palette.onSurface,
    textAlign: 'center',
    marginTop: 8,
  },
  subtitle: {
    ...typography.bodyLg,
    color: palette.onSurfaceVariant,
    textAlign: 'center',
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: palette.outlineVariant,
    ...shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
    flex: 1,
  },
  cardSub: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    marginTop: -8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  datePill: {
    flex: 1,
    minWidth: 165,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  datePillText: {
    ...typography.labelMd,
    color: palette.onSurface,
  },
  unsureBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: palette.outline,
    backgroundColor: palette.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unsureBtnActive: {
    backgroundColor: palette.secondaryFixed,
    borderColor: palette.coralRing,
  },
  unsureText: {
    ...typography.labelMd,
    color: palette.onSurfaceVariant,
  },
  unsureTextActive: {
    color: palette.onSecondaryFixed,
  },
  dimmed: {
    opacity: 0.55,
  },
  stepperPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.surfaceContainerLow,
    borderRadius: radii.full,
    padding: 4,
  },
  stepperBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.soft,
  },
  valueWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  valueNum: {
    ...typography.headlineMd,
    color: palette.primary,
  },
  valueUnit: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
  },
  reminderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reminderPill: {
    flexGrow: 1,
    minWidth: 52,
    minHeight: 48,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: palette.outline,
    backgroundColor: palette.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderPillSelected: {
    backgroundColor: palette.secondaryFixed,
    borderColor: palette.coralRing,
  },
  reminderText: {
    ...typography.labelMd,
    color: palette.onSurfaceVariant,
  },
  reminderTextSelected: {
    color: palette.onSecondaryFixed,
  },
  ctaBtn: {
    minHeight: 54,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: spacing.sm,
    ...shadows.cta,
  },
  ctaPressed: {
    backgroundColor: palette.onPrimaryFixedVariant,
    transform: [{ scale: 0.98 }],
  },
  ctaText: {
    ...typography.labelLg,
    color: palette.onPrimary,
  },
  purposeText: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    marginTop: 4,
    lineHeight: 18,
  },
  skipRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  skipBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: palette.outline,
    backgroundColor: palette.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtnActive: {
    backgroundColor: palette.primaryFixed,
    borderColor: palette.primaryContainer,
  },
  skipBtnText: {
    ...typography.labelMd,
    color: palette.onSurfaceVariant,
  },
  skipBtnTextActive: {
    color: palette.onPrimaryFixedVariant,
  },
});
