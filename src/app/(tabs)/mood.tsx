import React, { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MedicalDisclaimerBanner } from '../../components/MedicalDisclaimerBanner';
import { TopBar } from '../../components/TopBar';
import { MoodTrendChart } from '../../features/mood/MoodTrendChart';
import { MoodId } from '../../lib/storage';
import { useFlowlyStore } from '../../lib/store';
import { usePhase } from '../../lib/usePhase';
import moodContent from '../../content/mood.json';
import { palette, radii, shadows, spacing, typography } from '../../theme/tokens';

const GROUNDING_DURATION = 120; // 2 minutes

// verified 2026-12-14 against Ministry of Health releases
const INDIA_MENTAL_HEALTH_HELPLINES = [
  {
    label: 'Tele-MANAS (24/7 Toll-Free)',
    numberDisplay: '14416',
    telUri: 'tel:14416',
  },
  {
    label: 'Tele-MANAS Alternate (Toll-Free)',
    numberDisplay: '1-800-891-4416',
    telUri: 'tel:18008914416',
  },
  {
    label: 'Emergency (Immediate Danger)',
    numberDisplay: '112',
    telUri: 'tel:112',
  },
] as const;

export default function MoodScreen() {
  const { today, phase, cycleDay, cycleLength, periodLength, accent } = usePhase();
  const periods = useFlowlyStore((s) => s.periods);
  const showFertileWindow = useFlowlyStore((s) => s.showFertileWindow);
  const dailyLogs = useFlowlyStore((s) => s.dailyLogs);
  const setMood = useFlowlyStore((s) => s.setMood);
  const showToast = useFlowlyStore((s) => s.showToast);

  const selectedMood = dailyLogs[today]?.mood ?? null;
  const [affirmationIdx, setAffirmationIdx] = useState(0);
  const [helplineOpen, setHelplineOpen] = useState(false);

  // 2-minute grounding exercise state
  const [groundingActive, setGroundingActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(GROUNDING_DURATION);
  const [breathText, setBreathText] = useState(
    'Inhale softly for 4 seconds, hold for 2, and exhale slowly for 6 for a calm breathing pause.'
  );

  const reducedMotion = useReducedMotion();
  const breathScale = useSharedValue(1);

  useEffect(() => {
    if (!groundingActive) {
      breathScale.value = withTiming(1, { duration: 300 });
      return;
    }
    if (!reducedMotion) {
      breathScale.value = withRepeat(
        withSequence(
          withTiming(1.24, { duration: 4000 }),
          withTiming(1.24, { duration: 2000 }),
          withTiming(1.0, { duration: 6000 })
        ),
        -1,
        false
      );
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setGroundingActive(false);
          setBreathText(
            'Well done. Take a moment to notice how your body feels right now.'
          );
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          return GROUNDING_DURATION;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [groundingActive, reducedMotion, breathScale]);

  const breathCircleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathScale.value }],
  }));

  const phaseInsights = moodContent.phaseInsights[phase];
  const insight =
    selectedMood && selectedMood in phaseInsights
      ? phaseInsights[selectedMood as keyof typeof phaseInsights]
      : phaseInsights.default;

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TopBar centered accentColor={accent.accentDeep} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Page Greeting */}
        <View style={styles.greeting}>
          <Text style={[styles.eyebrow, { fontFamily: typography.fontFamily.semiBold }]}>
            Day {cycleDay} • {accent.label}
          </Text>
          <Text style={[styles.title, { fontFamily: typography.fontFamily.bold }]}>
            How is your heart today?
          </Text>
        </View>

        {/* 1. Quick Mood Check-In Card */}
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}>
              Quick mood check-in
            </Text>
            <View style={styles.statusPill}>
              <Text style={[styles.statusPillText, { fontFamily: typography.fontFamily.semiBold }]}>
                {selectedMood ? `${selectedMood} selected` : 'Tap to log'}
              </Text>
            </View>
          </View>

          <View style={styles.moodGrid} accessibilityRole="radiogroup">
            {moodContent.moods.map((item) => {
              const isSelected = selectedMood === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityLabel={`Mood ${item.label}`}
                  accessibilityState={{ checked: isSelected }}
                  onPress={async () => {
                    Haptics.selectionAsync().catch(() => {});
                    await setMood(today, item.id as MoodId);
                    showToast(`Mood "${item.label}" saved for today`);
                  }}
                  style={[
                    styles.moodChip,
                    isSelected && styles.moodChipSelected,
                  ]}
                >
                  <Text style={styles.moodEmoji}>{item.emoji}</Text>
                  <Text
                    style={[
                      styles.moodLabel,
                      { fontFamily: typography.fontFamily.semiBold },
                      isSelected && styles.moodLabelSelected,
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
            Purpose: Saved encrypted on your device to power your phase mood insights and mood trend chart.
          </Text>
        </View>

        {/* 2. Phase-Aware Insight Card */}
        <View style={[styles.insightCard, { backgroundColor: accent.tint }]}>
          <View style={styles.insightHeader}>
            <View style={styles.heartCircle}>
              <MaterialIcons name="favorite" size={20} color={palette.primary} />
            </View>
            <View style={styles.insightHeaderText}>
              <Text
                style={[
                  styles.insightEyebrow,
                  { color: accent.onTint, fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                Phase-aware insight
              </Text>
              <Text
                style={[
                  styles.insightHeading,
                  { color: palette.onSurface, fontFamily: typography.fontFamily.bold },
                ]}
              >
                {insight.title}
              </Text>
            </View>
          </View>
          <Text
            style={[
              styles.insightBody,
              { color: accent.onTint, fontFamily: typography.fontFamily.regular },
            ]}
          >
            {insight.body}
          </Text>
        </View>

        {/* 3. Interactive 2-Minute Grounding Card */}
        <View style={styles.card}>
          <View style={styles.groundingHeader}>
            <View style={styles.groundingTextCol}>
              <Text style={[styles.groundingTag, { fontFamily: typography.fontFamily.semiBold }]}>
                2-minute reset
              </Text>
              <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}>
                Gentle grounding breath
              </Text>
            </View>
            <Animated.View style={[styles.breathCircle, breathCircleStyle]}>
              <MaterialIcons name="air" size={22} color={palette.tertiary} />
            </Animated.View>
          </View>

          <Text style={[styles.groundingBody, { fontFamily: typography.fontFamily.regular }]}>
            {breathText}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              groundingActive
                ? 'Pause 2-minute grounding exercise'
                : 'Start 2-minute grounding exercise'
            }
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setGroundingActive((active) => {
                if (!active) {
                  setBreathText(
                    'Breathe in softly for 4s... hold for 2s... let your shoulders drop as you exhale for 6s.'
                  );
                } else {
                  setBreathText(
                    'Inhale softly for 4 seconds, hold for 2, and exhale slowly for 6 to soothe your nervous system.'
                  );
                }
                return !active;
              });
            }}
            style={({ pressed }) => [
              styles.groundingBtn,
              pressed && styles.pressed,
            ]}
          >
            <MaterialIcons
              name="self-improvement"
              size={20}
              color={palette.onTertiaryContainer}
            />
            <Text style={[styles.groundingBtnText, { fontFamily: typography.fontFamily.bold }]}>
              {groundingActive
                ? `Pause (${mins}:${secs})`
                : 'Start 2-min grounding'}
            </Text>
          </Pressable>
        </View>

        {/* 4. Affirmations Carousel Card */}
        <View style={styles.affirmationCard}>
          <View style={styles.affirmationTop}>
            <Text style={[styles.affirmationTag, { fontFamily: typography.fontFamily.semiBold }]}>
              Daily affirmation
            </Text>
            <View style={styles.dotsRow}>
              {moodContent.affirmations.map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.dot,
                    idx === affirmationIdx ? styles.dotActive : styles.dotInactive,
                  ]}
                />
              ))}
            </View>
          </View>

          <Text style={[styles.quote, { fontFamily: typography.fontFamily.semiBold }]}>
            {moodContent.affirmations[affirmationIdx]}
          </Text>

          <View style={styles.affirmationBottom}>
            <Text style={[styles.reminderNote, { fontFamily: typography.fontFamily.regular }]}>
              Tap for a warm reminder
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cheer me up with next affirmation"
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setAffirmationIdx(
                  (i) => (i + 1) % moodContent.affirmations.length
                );
              }}
              style={({ pressed }) => [styles.cheerBtn, pressed && styles.pressed]}
            >
              <MaterialIcons name="auto-awesome" size={18} color={palette.onPrimary} />
              <Text style={[styles.cheerText, { fontFamily: typography.fontFamily.bold }]}>
                Cheer me up
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 5. Mood Trend Across Cycle */}
        <View style={styles.card}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={[styles.cardTitle, { fontFamily: typography.fontFamily.semiBold }]}>
                Mood across your cycle
              </Text>
              <Text style={[styles.chartSub, { fontFamily: typography.fontFamily.regular }]}>
                Last 28 days • Warmth &amp; energy
              </Text>
            </View>
            <View style={[styles.phaseTag, { backgroundColor: accent.tint }]}>
              <Text
                style={[
                  styles.phaseTagText,
                  { color: accent.onTint, fontFamily: typography.fontFamily.semiBold },
                ]}
              >
                {!showFertileWindow && phase === 'ovulation'
                  ? 'Mid-cycle'
                  : accent.shortLabel}
              </Text>
            </View>
          </View>

          <MoodTrendChart
            dailyLogs={dailyLogs}
            periods={periods}
            cycleLength={cycleLength}
            periodLength={periodLength}
            currentPhase={phase}
          />
        </View>

        {/* Static Non-Triggered Mental Health Support Link */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="If you are struggling, view mental health support options"
          onPress={() => setHelplineOpen(true)}
          style={styles.supportCard}
        >
          <MaterialIcons name="support-agent" size={22} color={palette.primary} />
          <View style={styles.supportTextCol}>
            <Text style={[styles.supportTitle, { fontFamily: typography.fontFamily.bold }]}>
              If you&apos;re struggling
            </Text>
            <Text style={[styles.supportBody, { fontFamily: typography.fontFamily.regular }]}>
              Flowly is not therapy or mental-health treatment. Tap to see India national mental-health helpline information.
            </Text>
          </View>
          <MaterialIcons name="chevron-right" size={20} color={palette.primary} />
        </Pressable>

        <MedicalDisclaimerBanner />
      </ScrollView>

      <Modal
        visible={helplineOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHelplineOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setHelplineOpen(false)}
        >
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { fontFamily: typography.fontFamily.bold }]}>
              If you&apos;re struggling
            </Text>
            <Text style={[styles.modalBody, { fontFamily: typography.fontFamily.regular }]}>
              Flowly is a personal reflection tool only and does not provide therapy, counseling, or crisis care.
            </Text>
            <View style={styles.helplineBox}>
              <Text style={[styles.helplineTitle, { fontFamily: typography.fontFamily.bold }]}>
                India National Mental Health Helpline (Tele-MANAS)
              </Text>
              <Text style={[styles.helplineSub, { fontFamily: typography.fontFamily.regular }]}>
                Official Ministry of Health 24/7 toll-free support. Tap any number to call:
              </Text>
              <View style={styles.helplineLinksCol}>
                {INDIA_MENTAL_HEALTH_HELPLINES.map((item) => (
                  <Pressable
                    key={item.telUri}
                    accessibilityRole="button"
                    accessibilityLabel={`Call ${item.label} at ${item.numberDisplay}`}
                    onPress={() => Linking.openURL(item.telUri).catch(() => {})}
                    style={styles.helplineCallBtn}
                  >
                    <MaterialIcons name="call" size={18} color={palette.primary} />
                    <View style={styles.helplineBtnTextCol}>
                      <Text style={[styles.helplineBtnLabel, { fontFamily: typography.fontFamily.semiBold }]}>
                        {item.label}
                      </Text>
                      <Text style={[styles.helplineNumber, { fontFamily: typography.fontFamily.bold }]}>
                        {item.numberDisplay}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close helpline dialog"
              onPress={() => setHelplineOpen(false)}
              style={styles.modalCloseBtn}
            >
              <Text style={[styles.modalCloseText, { fontFamily: typography.fontFamily.bold }]}>
                Close
              </Text>
            </Pressable>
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
    gap: spacing.lg,
  },
  greeting: {
    gap: 4,
  },
  eyebrow: {
    ...typography.labelMd,
    color: palette.primary,
  },
  title: {
    ...typography.displayLgMobile,
    color: palette.onSurface,
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.card,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  statusPill: {
    backgroundColor: palette.primaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  statusPillText: {
    ...typography.labelSm,
    color: palette.onPrimaryFixedVariant,
  },
  moodGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  moodChip: {
    flex: 1,
    minHeight: 68,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 4,
  },
  moodChipSelected: {
    backgroundColor: palette.secondaryFixed,
    borderWidth: 2,
    borderColor: palette.primary,
  },
  moodEmoji: {
    fontSize: 20,
  },
  moodLabel: {
    ...typography.labelSm,
    color: palette.onSurfaceVariant,
  },
  moodLabelSelected: {
    color: palette.onSecondaryFixedVariant,
  },
  insightCard: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 10,
    ...shadows.soft,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heartCircle: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightHeaderText: {
    flex: 1,
    gap: 2,
  },
  insightEyebrow: {
    ...typography.labelSm,
  },
  insightHeading: {
    ...typography.headlineSm,
  },
  insightBody: {
    ...typography.bodyMd,
  },
  groundingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  groundingTextCol: {
    flex: 1,
    gap: 2,
  },
  groundingTag: {
    ...typography.labelSm,
    color: palette.tertiary,
  },
  breathCircle: {
    width: 48,
    height: 48,
    borderRadius: radii.full,
    backgroundColor: palette.tertiaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groundingBody: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
  },
  groundingBtn: {
    minHeight: 50,
    borderRadius: radii.full,
    backgroundColor: palette.tertiaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...shadows.soft,
  },
  groundingBtnText: {
    ...typography.labelLg,
    color: palette.onTertiaryContainer,
  },
  affirmationCard: {
    backgroundColor: palette.surfaceContainerLow,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(222, 191, 194, 0.45)',
    ...shadows.soft,
  },
  affirmationTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  affirmationTag: {
    ...typography.labelSm,
    color: palette.secondary,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
  },
  dotActive: {
    backgroundColor: palette.primary,
  },
  dotInactive: {
    backgroundColor: palette.outlineVariant,
  },
  quote: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  affirmationBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  reminderNote: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  cheerBtn: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...shadows.card,
  },
  cheerText: {
    ...typography.labelLg,
    color: palette.onPrimary,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chartSub: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  phaseTag: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  phaseTagText: {
    ...typography.labelSm,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
  purposeText: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    marginTop: 8,
    lineHeight: 18,
  },
  supportCard: {
    backgroundColor: palette.primaryFixed,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
  },
  supportTextCol: {
    flex: 1,
    gap: 2,
  },
  supportTitle: {
    ...typography.labelLg,
    color: palette.onPrimaryFixedVariant,
  },
  supportBody: {
    ...typography.bodySm,
    color: palette.onPrimaryFixedVariant,
    lineHeight: 18,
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
  helplineBox: {
    backgroundColor: palette.surfaceContainerLow,
    borderRadius: radii.default,
    padding: spacing.md,
    gap: 6,
  },
  helplineTitle: {
    ...typography.labelMd,
    color: palette.primary,
  },
  helplineNumber: {
    ...typography.labelLg,
    color: palette.primary,
  },
  helplineLinksCol: {
    gap: 8,
    marginTop: 4,
  },
  helplineCallBtn: {
    minHeight: 48,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: palette.primaryContainer,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  helplineBtnTextCol: {
    flex: 1,
    gap: 1,
  },
  helplineBtnLabel: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  helplineSub: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    lineHeight: 18,
  },
  modalCloseBtn: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    ...typography.labelLg,
    color: palette.onPrimary,
  },
});
