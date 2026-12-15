import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import {
  addDays,
  addMonths,
  format,
  getDay,
  getDaysInMonth,
  startOfMonth,
  subMonths,
} from 'date-fns';
import * as Haptics from 'expo-haptics';
import { FocusablePressable } from '../../components/FocusablePressable';
import { MedicalDisclaimerBanner } from '../../components/MedicalDisclaimerBanner';
import { TopBar } from '../../components/TopBar';
import { DayLogBottomSheet } from '../../features/tracking/DayLogBottomSheet';
import { getPhaseForDate } from '../../lib/phase';
import {
  formatCalendarDate,
  parseCalendarDate,
  todayCalendarDate,
} from '../../lib/prediction';
import { useFlowlyStore } from '../../lib/store';
import { usePhase } from '../../lib/usePhase';
import { palette, radii, shadows, spacing, typography } from '../../theme/tokens';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function CalendarScreen() {
  const { today, accent } = usePhase();
  const periods = useFlowlyStore((s) => s.periods);
  const prediction = useFlowlyStore((s) => s.prediction);
  const showFertileWindow = useFlowlyStore((s) => s.showFertileWindow);
  const dailyLogs = useFlowlyStore((s) => s.dailyLogs);

  const [currentMonth, setCurrentMonth] = useState<Date>(() =>
    startOfMonth(new Date())
  );
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetTriggerRef = useRef<any>(null);
  const previewCardRef = useRef<any>(null);

  const monthDays = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const total = getDaysInMonth(currentMonth);
    const leading = getDay(start);
    return [
      ...Array.from({ length: leading }, () => null),
      ...Array.from({ length: total }, (_, idx) => addDays(start, idx)),
    ];
  }, [currentMonth]);

  // Build lookup sets for actual logged period days & predicted period days
  const { loggedPeriodSet, predictedPeriodSet } = useMemo(() => {
    const logged = new Set<string>();
    for (const p of periods) {
      const s = parseCalendarDate(p.startDate);
      if (!s) continue;
      let span = prediction.averagePeriodLength;
      if (p.endDate) {
        const e = parseCalendarDate(p.endDate);
        if (e) {
          span = Math.max(
            1,
            Math.min(14, Math.round((e.getTime() - s.getTime()) / 86400000) + 1)
          );
        }
      }
      for (let i = 0; i < span; i++) {
        logged.add(formatCalendarDate(addDays(s, i)));
      }
    }

    const predicted = new Set<string>();
    if (prediction.expectedStartDate) {
      const exp = parseCalendarDate(prediction.expectedStartDate);
      if (exp) {
        for (let i = 0; i < prediction.averagePeriodLength; i++) {
          const dStr = formatCalendarDate(addDays(exp, i));
          if (!logged.has(dStr)) {
            predicted.add(dStr);
          }
        }
      }
    }
    return { loggedPeriodSet: logged, predictedPeriodSet: predicted };
  }, [periods, prediction.averagePeriodLength, prediction.expectedStartDate]);

  const selectedParsed = parseCalendarDate(selectedDate);
  const selectedLabel = selectedParsed
    ? format(selectedParsed, 'MMMM d')
    : selectedDate;
  const selectedPhase = getPhaseForDate(
    selectedDate,
    periods,
    prediction.averageCycleLength,
    prediction.averagePeriodLength
  );
  const selectedLog = dailyLogs[selectedDate];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View
        style={{ flex: 1 }}
        importantForAccessibility={sheetOpen ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={sheetOpen}
      >
        <TopBar centered accentColor={accent.accentDeep} />

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
        {/* Monthly Calendar Card */}
        <View style={styles.calendarCard}>
          <View style={styles.monthHeader}>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              onPress={() => setCurrentMonth((m) => subMonths(m, 1))}
              style={styles.monthNavBtn}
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
                { fontFamily: typography.fontFamily.bold },
              ]}
            >
              {format(currentMonth, 'MMMM yyyy')}
            </Text>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              onPress={() => setCurrentMonth((m) => addMonths(m, 1))}
              style={styles.monthNavBtn}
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
            {WEEKDAYS.map((day, idx) => (
              <Text
                key={idx}
                style={[
                  styles.weekdayText,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                {day}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {monthDays.map((dateObj, idx) => {
              if (!dateObj) {
                return <View key={`blank-${idx}`} style={styles.dayCellSlot} />;
              }
              const dateStr = formatCalendarDate(dateObj);
              const isToday = dateStr === todayCalendarDate();
              const isSelected = dateStr === selectedDate;
              const isLoggedPeriod = loggedPeriodSet.has(dateStr);
              const isPredicted = predictedPeriodSet.has(dateStr);
              const dayInfo = getPhaseForDate(
                dateStr,
                periods,
                prediction.averageCycleLength,
                prediction.averagePeriodLength
              );
              const isFertile =
                showFertileWindow &&
                !isLoggedPeriod &&
                !isPredicted &&
                dayInfo.isFertileDay;
              const dayLog = dailyLogs[dateStr];
              const hasNotesOrSymptoms = Boolean(
                dayLog &&
                  (dayLog.symptoms.length > 0 ||
                    dayLog.mood ||
                    dayLog.notes ||
                    dayLog.flow)
              );

              const stateCues: string[] = [];
              if (isToday) stateCues.push('today');
              if (isLoggedPeriod) stateCues.push('period day');
              else if (isPredicted) stateCues.push('predicted period');
              else if (isFertile) stateCues.push('estimated fertile window');
              if (hasNotesOrSymptoms) stateCues.push('has logged entry');

              const symbolCue = isLoggedPeriod
                ? '●'
                : isPredicted
                  ? '◦'
                  : isFertile
                    ? '✦'
                    : hasNotesOrSymptoms
                      ? '•'
                      : '';

              return (
                <View key={dateStr} style={styles.dayCellSlot}>
                  <FocusablePressable
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={`${format(dateObj, 'MMMM d, yyyy')}${
                      stateCues.length > 0 ? `, ${stateCues.join(', ')}` : ''
                    }`}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      sheetTriggerRef.current = previewCardRef.current;
                      setSelectedDate(dateStr);
                      setSheetOpen(true);
                    }}
                    style={[
                      styles.dayCircle,
                      isLoggedPeriod && styles.dayPeriod,
                      isPredicted && styles.dayPredicted,
                      isFertile && styles.dayFertile,
                      isToday && styles.dayTodayRing,
                      isSelected && !isToday && styles.daySelectedRing,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        {
                          fontFamily:
                            isLoggedPeriod || isPredicted || isFertile || isToday
                              ? typography.fontFamily.bold
                              : typography.fontFamily.regular,
                        },
                        isLoggedPeriod && styles.dayNumberPeriod,
                        isPredicted && styles.dayNumberPredicted,
                        isFertile && styles.dayNumberFertile,
                      ]}
                    >
                      {dateObj.getDate()}
                    </Text>
                    {symbolCue ? (
                      <Text
                        accessible={false}
                        importantForAccessibility="no-hide-descendants"
                        style={[
                          styles.dayCueSymbol,
                          isLoggedPeriod && { color: palette.onPrimaryContainer },
                          isPredicted && { color: palette.primary },
                          isFertile && { color: palette.onSecondaryFixedVariant },
                        ]}
                      >
                        {symbolCue}
                      </Text>
                    ) : null}
                  </FocusablePressable>
                </View>
              );
            })}
          </View>

          {/* Warm Legend with shape + symbol cues */}
          <View style={styles.legendRow}>
            <View style={styles.legendItem} accessible accessibilityLabel="Solid circle with dot symbol: Period">
              <View style={[styles.legendDot, { backgroundColor: palette.primaryContainer }]}>
                <Text style={[styles.legendCue, { color: palette.onPrimaryContainer }]} accessible={false}>●</Text>
              </View>
              <Text style={[styles.legendText, { fontFamily: typography.fontFamily.semiBold }]}>
                Period
              </Text>
            </View>
            <View style={styles.legendItem} accessible accessibilityLabel="Dashed ring with hollow dot: Predicted period">
              <View
                style={[
                  styles.legendDot,
                  {
                    borderWidth: 1.5,
                    borderStyle: 'dashed',
                    borderColor: palette.primary,
                  },
                ]}
              >
                <Text style={[styles.legendCue, { color: palette.primary }]} accessible={false}>◦</Text>
              </View>
              <Text style={[styles.legendText, { fontFamily: typography.fontFamily.semiBold }]}>
                Predicted
              </Text>
            </View>
            {showFertileWindow && (
              <View style={styles.legendItem} accessible accessibilityLabel="Peach badge with star symbol: Estimated fertile window">
                <View style={[styles.legendDot, { backgroundColor: palette.secondaryFixed }]}>
                  <Text style={[styles.legendCue, { color: palette.onSecondaryFixedVariant }]} accessible={false}>✦</Text>
                </View>
                <Text style={[styles.legendText, { fontFamily: typography.fontFamily.semiBold }]}>
                  Est. fertile*
                </Text>
              </View>
            )}
            <View style={styles.legendItem} accessible accessibilityLabel="Dark solid outline ring: Today">
              <View
                style={[
                  styles.legendDot,
                  { borderWidth: 2, borderColor: palette.onSurface },
                ]}
              />
              <Text style={[styles.legendText, { fontFamily: typography.fontFamily.semiBold }]}>
                Today
              </Text>
            </View>
          </View>
          {showFertileWindow && (
            <Text style={[styles.fertileNote, { fontFamily: typography.fontFamily.regular }]}>
              *Estimated fertile and ovulation days are mathematical estimates only—not contraception and not for fertility planning.
            </Text>
          )}
        </View>

        {/* Insight Strip Card */}
        <View style={styles.insightCard}>
          <View style={styles.insightTop}>
            <MaterialIcons name="auto-awesome" size={20} color={palette.primary} />
            <View style={styles.insightHeaderCol}>
              <Text style={[styles.insightTitle, { fontFamily: typography.fontFamily.bold }]}>
                Estimated cycle: {prediction.averageCycleLength} days (±
                {prediction.windowHalfWidth})
              </Text>
              <Text style={[styles.insightBasis, { fontFamily: typography.fontFamily.regular }]}>
                {prediction.completedCyclesCount > 0
                  ? `Based on your last ${prediction.completedCyclesCount} logged ${
                      prediction.completedCyclesCount === 1 ? 'cycle' : 'cycles'
                    }`
                  : 'Based on your setup default'}
              </Text>
            </View>
          </View>

          {prediction.isIrregular && prediction.irregularityReason ? (
            <View style={styles.insightBadge}>
              <MaterialIcons name="info-outline" size={16} color={palette.onSecondaryContainer} />
              <Text style={[styles.insightBadgeText, { fontFamily: typography.fontFamily.semiBold }]}>
                {prediction.irregularityReason}
              </Text>
            </View>
          ) : prediction.lastVariationDays !== null ? (
            <View style={styles.insightBadge}>
              <MaterialIcons name="info-outline" size={16} color={palette.onSecondaryContainer} />
              <Text style={[styles.insightBadgeText, { fontFamily: typography.fontFamily.semiBold }]}>
                Cycle varied by {prediction.lastVariationDays}{' '}
                {prediction.lastVariationDays === 1 ? 'day' : 'days'} last month
              </Text>
            </View>
          ) : (
            <View style={[styles.insightBadge, { backgroundColor: palette.tertiaryFixed }]}>
              <MaterialIcons name="spa" size={16} color={palette.onTertiaryFixedVariant} />
              <Text
                style={[
                  styles.insightBadgeText,
                  {
                    fontFamily: typography.fontFamily.semiBold,
                    color: palette.onTertiaryFixedVariant,
                  },
                ]}
              >
                Tap any day above to log flow, symptoms, mood, or notes
              </Text>
            </View>
          )}
        </View>

        {/* Selected Day Preview / Quick Sheet Trigger Card */}
        <FocusablePressable
          ref={previewCardRef}
          accessibilityRole="button"
          accessibilityLabel={`Open log sheet for ${selectedLabel}`}
          onPress={() => {
            sheetTriggerRef.current = previewCardRef.current;
            setSheetOpen(true);
          }}
          style={styles.sheetPreviewCard}
        >
          <View
            style={styles.sheetHandle}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          />
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text
                accessibilityRole="header"
                style={[styles.sheetDate, { fontFamily: typography.fontFamily.bold }]}
              >
                {selectedLabel}
              </Text>
              <Text style={[styles.sheetMeta, { fontFamily: typography.fontFamily.regular }]}>
                Day {selectedPhase.cycleDay} •{' '}
                {selectedPhase.isPeriodDay
                  ? 'Period'
                  : !showFertileWindow && selectedPhase.phase === 'ovulation'
                    ? 'Mid-cycle'
                    : selectedPhase.phase}
              </Text>
            </View>
            <View style={styles.editPill}>
              <MaterialIcons
                name="edit"
                size={15}
                color={palette.onPrimaryFixedVariant}
                importantForAccessibility="no-hide-descendants"
              />
              <Text style={[styles.editPillText, { fontFamily: typography.fontFamily.semiBold }]}>
                Edit log
              </Text>
            </View>
          </View>

          <View style={styles.previewSummary}>
            <Text style={[styles.summaryText, { fontFamily: typography.fontFamily.regular }]}>
              Flow: {selectedLog?.flow ?? 'Not logged'} • Mood:{' '}
              {selectedLog?.mood ?? 'Not logged'}
            </Text>
            {selectedLog?.symptoms && selectedLog.symptoms.length > 0 && (
              <Text style={[styles.summaryText, { fontFamily: typography.fontFamily.regular }]}>
                Symptoms: {selectedLog.symptoms.join(', ')}
              </Text>
            )}
            {selectedLog?.notes ? (
              <Text
                style={[styles.summaryNote, { fontFamily: typography.fontFamily.regular }]}
              >
                “{selectedLog.notes}”
              </Text>
            ) : null}
          </View>
        </FocusablePressable>

        {/* Static When to See a Doctor Red-Flag Guidance */}
        <View style={styles.redFlagCard}>
          <MaterialIcons
            name="health-and-safety"
            size={20}
            color={palette.primary}
            importantForAccessibility="no-hide-descendants"
          />
          <View style={styles.insightHeaderCol}>
            <Text
              accessibilityRole="header"
              style={[styles.redFlagTitle, { fontFamily: typography.fontFamily.bold }]}
            >
              When to see a doctor
            </Text>
            <Text style={[styles.redFlagBody, { fontFamily: typography.fontFamily.regular }]}>
              Consult a healthcare provider for severe pain, very heavy bleeding, missed periods when not expected, or symptoms that disrupt daily life.
            </Text>
          </View>
        </View>

        <MedicalDisclaimerBanner />
        </ScrollView>
      </View>

      <DayLogBottomSheet
        visible={sheetOpen}
        dateStr={selectedDate}
        onClose={() => setSheetOpen(false)}
        returnFocusRef={sheetTriggerRef}
      />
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
  calendarCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.md,
    ...shadows.card,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  monthNavBtn: {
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
    paddingVertical: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellSlot: {
    width: '14.2857%',
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  dayCircle: {
    minWidth: 44,
    minHeight: 48,
    paddingHorizontal: 4,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPeriod: {
    backgroundColor: palette.primaryContainer,
  },
  dayPredicted: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: palette.primary,
  },
  dayFertile: {
    backgroundColor: palette.secondaryFixed,
  },
  dayTodayRing: {
    borderWidth: 2,
    borderColor: palette.onSurface,
  },
  daySelectedRing: {
    borderWidth: 2,
    borderColor: palette.primary,
  },
  dayNumber: {
    ...typography.bodyMd,
    color: palette.onSurface,
  },
  dayNumberPeriod: {
    color: palette.onPrimaryContainer,
  },
  dayNumberPredicted: {
    color: palette.primary,
  },
  dayNumberFertile: {
    color: palette.onSecondaryFixedVariant,
  },
  dayCueSymbol: {
    fontSize: 9,
    lineHeight: 11,
    color: palette.primary,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 14,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: palette.outlineVariant,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 16,
    height: 16,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendCue: {
    fontSize: 9,
    lineHeight: 11,
  },
  legendText: {
    ...typography.labelSm,
    color: palette.onSurfaceVariant,
  },
  insightCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 10,
    ...shadows.card,
  },
  insightTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  insightTitle: {
    flex: 1,
    ...typography.labelLg,
    color: palette.onSurface,
  },
  insightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.secondaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.default,
  },
  insightBadgeText: {
    flex: 1,
    ...typography.labelSm,
    color: palette.onSecondaryContainer,
  },
  sheetPreviewCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 10,
    ...shadows.card,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: palette.outlineVariant,
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetDate: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  sheetMeta: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: palette.primaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  editPillText: {
    ...typography.labelSm,
    color: palette.onPrimaryFixedVariant,
  },
  previewSummary: {
    gap: 4,
  },
  summaryText: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
  },
  summaryNote: {
    ...typography.bodySm,
    color: palette.mutedText,
    fontStyle: 'italic',
  },
  fertileNote: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    marginTop: 8,
    lineHeight: 17,
  },
  insightHeaderCol: {
    flex: 1,
    gap: 2,
  },
  insightBasis: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  redFlagCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderColor: palette.outline,
  },
  redFlagTitle: {
    ...typography.labelLg,
    color: palette.primary,
  },
  redFlagBody: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    lineHeight: 18,
  },
});
