import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { CycleRing } from '../../components/CycleRing';
import { FocusablePressable } from '../../components/FocusablePressable';
import { MedicalDisclaimerBanner } from '../../components/MedicalDisclaimerBanner';
import { TopBar } from '../../components/TopBar';
import { DayLogBottomSheet } from '../../features/tracking/DayLogBottomSheet';
import { parseCalendarDate } from '../../lib/prediction';
import { useFlowlyStore } from '../../lib/store';
import { usePhase } from '../../lib/usePhase';
import { palette, radii, shadows, spacing, typography } from '../../theme/tokens';

function formatWindowRange(startStr: string | null, endStr: string | null): string {
  if (!startStr || !endStr) return '';
  const s = parseCalendarDate(startStr);
  const e = parseCalendarDate(endStr);
  if (!s || !e) return '';
  if (format(s, 'MMM') === format(e, 'MMM')) {
    return `${format(s, 'MMM d')}–${format(e, 'd')}`;
  }
  return `${format(s, 'MMM d')}–${format(e, 'MMM d')}`;
}

export default function HomeScreen() {
  const {
    today,
    phase,
    cycleDay,
    cycleLength,
    periodLength,
    ovulationDay,
    accent,
    dailyTip,
    daysUntilNextPeriod,
    isCurrentlyOnPeriod,
    inAppPeriodReminder,
  } = usePhase();

  const prediction = useFlowlyStore((s) => s.prediction);
  const showFertileWindow = useFlowlyStore((s) => s.showFertileWindow);
  const todayLog = useFlowlyStore((s) => s.dailyLogs[today]);
  const logPeriodStarted = useFlowlyStore((s) => s.logPeriodStarted);
  const logPeriodEnded = useFlowlyStore((s) => s.logPeriodEnded);
  const showToast = useFlowlyStore((s) => s.showToast);

  const [sheetOpen, setSheetOpen] = useState(false);
  const flowTriggerRef = useRef<any>(null);

  const todayParsed = parseCalendarDate(today);
  const todayLabel = todayParsed ? format(todayParsed, 'MMM d') : today;
  const windowLabel = formatWindowRange(
    prediction.windowStartDate,
    prediction.windowEndDate
  );

  const progressPct = Math.min(100, Math.max(8, (cycleDay / cycleLength) * 100));

  const confidenceStyle =
    prediction.confidence === 'High'
      ? { bg: palette.tertiaryFixed, text: palette.onTertiaryFixedVariant }
      : prediction.confidence === 'Medium'
        ? { bg: palette.goldFixed, text: palette.goldDeep }
        : { bg: palette.secondaryFixed, text: palette.onSecondaryFixedVariant };

  const renderPredictionHeadline = () => {
    if (daysUntilNextPeriod === null) {
      return 'Log your period to see estimates';
    }
    if (daysUntilNextPeriod > 1) {
      return (
        <>
          Est. next period in {daysUntilNextPeriod} days{' '}
          {windowLabel ? (
            <Text style={{ color: palette.primary }}>({windowLabel})</Text>
          ) : null}
        </>
      );
    }
    if (daysUntilNextPeriod === 1) {
      return (
        <>
          Est. next period in 1 day{' '}
          {windowLabel ? (
            <Text style={{ color: palette.primary }}>({windowLabel})</Text>
          ) : null}
        </>
      );
    }
    if (daysUntilNextPeriod === 0) {
      return (
        <>
          Estimated period window starts today{' '}
          {windowLabel ? (
            <Text style={{ color: palette.primary }}>({windowLabel})</Text>
          ) : null}
        </>
      );
    }
    const overdue = Math.abs(daysUntilNextPeriod);
    return (
      <>
        Estimated window was {overdue} {overdue === 1 ? 'day' : 'days'} ago{' '}
        {windowLabel ? (
          <Text style={{ color: palette.primary }}>({windowLabel})</Text>
        ) : null}
      </>
    );
  };

  const handlePrimaryPeriodAction = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (isCurrentlyOnPeriod) {
      await logPeriodEnded(today);
      showToast(`Period end logged for ${todayLabel}`);
    } else {
      await logPeriodStarted(today);
      showToast(`Period start logged for ${todayLabel}`);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View
        style={{ flex: 1 }}
        importantForAccessibility={sheetOpen ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={sheetOpen}
      >
        <TopBar accentColor={accent.accentDeep} />

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
        {inAppPeriodReminder && (
          <View
            style={styles.inAppBanner}
            accessibilityRole="alert"
          >
            <MaterialIcons name="notifications" size={18} color={palette.primary} />
            <Text style={[styles.inAppBannerText, { fontFamily: typography.fontFamily.semiBold }]}>
              {inAppPeriodReminder}
            </Text>
          </View>
        )}

        {/* Cycle Ring + Prediction Summary */}
        <View style={styles.heroSection}>
          <CycleRing
            cycleDay={cycleDay}
            cycleLength={cycleLength}
            periodLength={periodLength}
            ovulationDay={ovulationDay}
            phase={phase}
            showFertileWindow={showFertileWindow}
          />

          <View style={styles.predictionWrap}>
            <Text
              style={[
                styles.predictionHeadline,
                { fontFamily: typography.fontFamily.semiBold },
              ]}
            >
              {renderPredictionHeadline()}
            </Text>

            <View
              style={styles.progressTrack}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={`Cycle progress, day ${cycleDay} of ${cycleLength}`}
              accessibilityValue={{ min: 1, max: cycleLength, now: cycleDay }}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${progressPct}%`,
                    backgroundColor: accent.ringColor,
                  },
                ]}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
              />
            </View>

            <View
              style={[
                styles.confidencePill,
                { backgroundColor: confidenceStyle.bg },
              ]}
            >
              <MaterialIcons
                name="verified"
                size={15}
                color={confidenceStyle.text}
              />
              <Text
                style={[
                  styles.confidenceText,
                  {
                    color: confidenceStyle.text,
                    fontFamily: typography.fontFamily.semiBold,
                  },
                ]}
              >
                {prediction.confidence} estimate
                {prediction.completedCyclesCount > 0
                  ? ` • ±${prediction.windowHalfWidth}d`
                  : ''}
              </Text>
            </View>
            <Text
              style={[
                styles.basisText,
                { fontFamily: typography.fontFamily.regular },
              ]}
            >
              {prediction.completedCyclesCount > 0
                ? `Estimated range based on your last ${prediction.completedCyclesCount} logged ${
                    prediction.completedCyclesCount === 1 ? 'cycle' : 'cycles'
                  }. Estimate only—not contraception and not for fertility planning.`
                : 'Estimated from your setup default. Log 2+ cycles for a range estimate. Not contraception or fertility planning.'}
            </Text>
          </View>
        </View>

        {prediction.isIrregular && prediction.irregularityReason && (
          <View style={styles.irregularCard}>
            <MaterialIcons name="info-outline" size={20} color={palette.secondary} />
            <Text
              style={[
                styles.irregularText,
                { fontFamily: typography.fontFamily.regular },
              ]}
            >
              {prediction.irregularityReason}
            </Text>
          </View>
        )}

        {/* Today for you card */}
        <View style={styles.tipCard}>
          <View style={styles.tipHeader}>
            <View style={styles.tipLeft}>
              <View style={[styles.tipIconWrap, { backgroundColor: accent.tint }]}>
                <MaterialIcons name="wb-sunny" size={18} color={accent.accentDeep} />
              </View>
              <Text
                accessibilityRole="header"
                style={[
                  styles.tipTitle,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                Today for you
              </Text>
            </View>
            <Text
              style={[
                styles.tipDate,
                { fontFamily: typography.fontFamily.semiBold },
              ]}
            >
              {todayLabel}
            </Text>
          </View>
          <Text
            style={[
              styles.tipBody,
              { fontFamily: typography.fontFamily.regular },
            ]}
          >
            {dailyTip}
          </Text>
        </View>

        {/* Quick log row */}
        <View style={styles.quickLogSection}>
          <Text
            accessibilityRole="header"
            style={[
              styles.quickLogHeading,
              { fontFamily: typography.fontFamily.semiBold },
            ]}
          >
            Quick log
          </Text>
          <View style={styles.quickLogRow}>
            <FocusablePressable
              ref={flowTriggerRef}
              accessibilityRole="button"
              accessibilityLabel={`Quick log flow${todayLog?.flow ? `, currently ${todayLog.flow}` : ''}`}
              onPress={() => setSheetOpen(true)}
              style={[
                styles.quickPill,
                Boolean(todayLog?.flow) && styles.quickPillActive,
              ]}
            >
              <MaterialIcons name="water-drop" size={18} color={palette.primary} importantForAccessibility="no-hide-descendants" />
              <Text
                style={[
                  styles.quickLabel,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                {todayLog?.flow ? todayLog.flow : 'Flow'}
              </Text>
            </FocusablePressable>

            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel={`Quick log pain and open relief toolkit${typeof todayLog?.painLevel === 'number' ? `, current pain ${todayLog.painLevel}` : ''}`}
              onPress={() => router.push('/(tabs)/relief')}
              style={[
                styles.quickPill,
                typeof todayLog?.painLevel === 'number' && styles.quickPillActive,
              ]}
            >
              <MaterialIcons name="healing" size={18} color={palette.secondary} importantForAccessibility="no-hide-descendants" />
              <Text
                style={[
                  styles.quickLabel,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                {typeof todayLog?.painLevel === 'number'
                  ? `Pain ${todayLog.painLevel}`
                  : 'Pain'}
              </Text>
            </FocusablePressable>

            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel={`Quick log mood${todayLog?.mood ? `, currently ${todayLog.mood}` : ''}`}
              onPress={() => router.push('/(tabs)/mood')}
              style={[
                styles.quickPill,
                Boolean(todayLog?.mood) && styles.quickPillActive,
              ]}
            >
              <MaterialIcons name="mood" size={18} color={palette.tertiary} importantForAccessibility="no-hide-descendants" />
              <Text
                style={[
                  styles.quickLabel,
                  { fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                {todayLog?.mood ? todayLog.mood : 'Mood'}
              </Text>
            </FocusablePressable>
          </View>
        </View>

        {/* Primary Period CTA */}
        <FocusablePressable
          accessibilityRole="button"
          accessibilityLabel={
            isCurrentlyOnPeriod ? 'Log period ended' : 'Log period started'
          }
          android_ripple={{ color: palette.primaryContainer }}
          onPress={handlePrimaryPeriodAction}
          style={({ pressed }) => [
            styles.primaryBtn,
            isCurrentlyOnPeriod && styles.primaryBtnSecondary,
            pressed && styles.primaryBtnPressed,
          ]}
        >
          <MaterialIcons
            name={isCurrentlyOnPeriod ? 'check-circle' : 'add-circle'}
            size={20}
            color={
              isCurrentlyOnPeriod
                ? palette.onSecondaryFixedVariant
                : palette.onPrimary
            }
            importantForAccessibility="no-hide-descendants"
          />
          <Text
            style={[
              styles.primaryBtnText,
              {
                fontFamily: typography.fontFamily.bold,
                color: isCurrentlyOnPeriod
                  ? palette.onSecondaryFixedVariant
                  : palette.onPrimary,
              },
            ]}
          >
            {isCurrentlyOnPeriod ? 'Log period ended' : 'Log period started'}
          </Text>
        </FocusablePressable>

        {/* Static When to See a Doctor Red-Flag Guidance */}
        <View style={styles.redFlagCard}>
          <MaterialIcons name="health-and-safety" size={20} color={palette.primary} importantForAccessibility="no-hide-descendants" />
          <View style={styles.redFlagTextCol}>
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
        dateStr={today}
        onClose={() => setSheetOpen(false)}
        returnFocusRef={flowTriggerRef}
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  inAppBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: palette.primaryFixed,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radii.default,
  },
  inAppBannerText: {
    flex: 1,
    ...typography.bodySm,
    color: palette.onPrimaryFixedVariant,
  },
  heroSection: {
    alignItems: 'center',
    gap: spacing.md,
  },
  predictionWrap: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  predictionHeadline: {
    ...typography.headlineSm,
    color: palette.onSurface,
    textAlign: 'center',
  },
  progressTrack: {
    width: '82%',
    maxWidth: 280,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerHigh,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.full,
  },
  confidencePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  confidenceText: {
    ...typography.labelSm,
  },
  irregularCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: palette.secondaryFixed,
    borderRadius: radii.default,
    padding: spacing.md,
  },
  irregularText: {
    flex: 1,
    ...typography.bodySm,
    color: palette.onSecondaryFixedVariant,
  },
  tipCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 10,
    borderWidth: 1,
    borderColor: palette.outlineVariant,
    ...shadows.card,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tipLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tipIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  tipDate: {
    ...typography.labelSm,
    color: palette.onSurfaceVariant,
  },
  tipBody: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
  },
  quickLogSection: {
    gap: 8,
  },
  quickLogHeading: {
    ...typography.labelMd,
    color: palette.onSurfaceVariant,
    paddingHorizontal: 2,
  },
  quickLogRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickPill: {
    flexGrow: 1,
    minWidth: 96,
    minHeight: 48,
    backgroundColor: palette.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: palette.outline,
    borderRadius: radii.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    ...shadows.soft,
  },
  quickPillActive: {
    backgroundColor: palette.secondaryFixed,
    borderColor: palette.secondary,
  },
  quickLabel: {
    ...typography.labelMd,
    color: palette.onSurface,
  },
  primaryBtn: {
    minHeight: 54,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...shadows.cta,
  },
  primaryBtnSecondary: {
    backgroundColor: palette.secondaryFixed,
  },
  primaryBtnPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.92,
  },
  primaryBtnText: {
    ...typography.labelLg,
  },
  basisText: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 2,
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
  redFlagTextCol: {
    flex: 1,
    gap: 2,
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
