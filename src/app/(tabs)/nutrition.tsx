import React from 'react';
import { PixelRatio, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { FocusablePressable } from '../../components/FocusablePressable';
import {
  BotanicalIllustration,
  IllustrationKind,
} from '../../components/Illustrations';
import { MedicalDisclaimerBanner } from '../../components/MedicalDisclaimerBanner';
import { TopBar } from '../../components/TopBar';
import { useFlowlyStore } from '../../lib/store';
import { usePhase } from '../../lib/usePhase';
import nutritionContent from '../../content/nutrition.json';
import { palette, radii, shadows, spacing, typography } from '../../theme/tokens';

export default function NutritionScreen() {
  const { phase, cycleDay, accent } = usePhase();
  const showFertileWindow = useFlowlyStore((s) => s.showFertileWindow);
  const completedSwaps = useFlowlyStore((s) => s.completedSwaps);
  const toggleCravingSwap = useFlowlyStore((s) => s.toggleCravingSwap);
  const stackColumns = PixelRatio.getFontScale() >= 1.35;

  const phaseData = nutritionContent.phases[phase];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TopBar centered accentColor={accent.accentDeep} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Phase Nutrition Hero Banner */}
        <View style={[styles.heroBanner, { backgroundColor: accent.tint }]}>
          <View
            style={[
              styles.decorCircleTopRight,
              { backgroundColor: accent.accent, opacity: 0.22 },
            ]}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          />
          <View
            style={[
              styles.decorCircleBottomLeft,
              { backgroundColor: palette.primaryFixed, opacity: 0.5 },
            ]}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          />

          <View style={styles.phaseBadge}>
            <MaterialIcons name="eco" size={15} color={accent.accentDeep} importantForAccessibility="no-hide-descendants" />
            <Text
              style={[
                styles.phaseBadgeText,
                { color: accent.accentDeep, fontFamily: typography.fontFamily.semiBold },
              ]}
            >
              Day {cycleDay} •{' '}
              {!showFertileWindow && phase === 'ovulation'
                ? 'Mid-Cycle Phase'
                : accent.label}
            </Text>
          </View>

          <Text
            accessibilityRole="header"
            style={[styles.heroTitle, { fontFamily: typography.fontFamily.bold }]}
          >
            {phaseData.headline}
          </Text>
          <Text
            style={[
              styles.heroBody,
              { color: accent.onTint, fontFamily: typography.fontFamily.regular },
            ]}
          >
            {phaseData.description}
          </Text>
        </View>

        {/* Two-column Guidance Cards */}
        <View style={[styles.twoCol, stackColumns && styles.twoColStacked]}>
          <View style={[styles.guideCard, styles.guideCardSage]}>
            <View
              style={styles.guideIconSage}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
            >
              <MaterialIcons
                name="eco"
                size={20}
                color={palette.onTertiaryFixedVariant}
              />
            </View>
            <Text
              accessibilityRole="header"
              style={[styles.guideHeading, { fontFamily: typography.fontFamily.bold }]}
            >
              Eat more of
            </Text>
            <View style={styles.bulletList}>
              {phaseData.eatMore.map((item, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <View
                    style={[styles.bulletDot, { backgroundColor: palette.tertiary }]}
                    accessible={false}
                    importantForAccessibility="no-hide-descendants"
                  />
                  <Text style={[styles.bulletText, { fontFamily: typography.fontFamily.regular }]}>
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View style={[styles.guideCard, styles.guideCardRose]}>
            <View
              style={styles.guideIconRose}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
            >
              <MaterialIcons name="local-cafe" size={20} color={palette.primary} />
            </View>
            <Text
              accessibilityRole="header"
              style={[styles.guideHeading, { fontFamily: typography.fontFamily.bold }]}
            >
              Go easy on
            </Text>
            <View style={styles.bulletList}>
              {phaseData.goEasyOn.map((item, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <View
                    style={[
                      styles.bulletDot,
                      { backgroundColor: palette.secondaryContainer },
                    ]}
                    accessible={false}
                    importantForAccessibility="no-hide-descendants"
                  />
                  <Text style={[styles.bulletText, { fontFamily: typography.fontFamily.regular }]}>
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Craving Swaps Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <Text
                accessibilityRole="header"
                style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
              >
                Craving Swaps
              </Text>
              <Text style={[styles.cardSub, { fontFamily: typography.fontFamily.regular }]}>
                Gentle comfort-food ideas for {phase} cravings
              </Text>
            </View>
            <View
              style={styles.heartBadge}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
            >
              <MaterialIcons name="favorite" size={20} color={palette.secondary} />
            </View>
          </View>

          <View style={styles.swapsList}>
            {phaseData.cravingSwaps.map((swap) => {
              const checked = completedSwaps.includes(swap.id);
              return (
                <FocusablePressable
                  key={swap.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${swap.craving} ${swap.swap}`}
                  accessibilityState={{ checked }}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    toggleCravingSwap(swap.id);
                  }}
                  style={[styles.swapRow, checked && styles.swapRowChecked]}
                >
                  <View style={styles.swapTextCol}>
                    <Text style={[styles.swapCraving, { fontFamily: typography.fontFamily.semiBold }]}>
                      {swap.craving}
                    </Text>
                    <Text style={[styles.swapIdea, { fontFamily: typography.fontFamily.regular }]}>
                      {swap.swap}
                    </Text>
                  </View>
                  <MaterialIcons
                    name={checked ? 'check-circle' : 'radio-button-unchecked'}
                    size={24}
                    color={checked ? palette.primary : palette.onSurfaceVariant}
                    importantForAccessibility="no-hide-descendants"
                  />
                </FocusablePressable>
              );
            })}
          </View>
        </View>

        {/* Today's Nourishing Meals */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <Text
                accessibilityRole="header"
                style={[styles.cardTitle, { fontFamily: typography.fontFamily.bold }]}
              >
                Today&apos;s Nourishing Meals
              </Text>
              <Text style={[styles.cardSub, { fontFamily: typography.fontFamily.regular }]}>
                Warm, balanced ideas for steady energy
              </Text>
            </View>
            <View style={styles.mealsBadge}>
              <Text style={[styles.mealsBadgeText, { fontFamily: typography.fontFamily.semiBold }]}>
                3 Meals
              </Text>
            </View>
          </View>

          <View style={styles.mealsList}>
            {phaseData.meals.map((meal, idx) => {
              const slotColor =
                idx === 0
                  ? palette.secondary
                  : idx === 1
                    ? palette.tertiary
                    : palette.primary;
              return (
                <View key={meal.id} style={styles.mealRow}>
                  <BotanicalIllustration
                    kind={meal.illustration as IllustrationKind}
                    width={76}
                    height={76}
                  />
                  <View style={styles.mealTextCol}>
                    <Text
                      style={[
                        styles.mealSlot,
                        { color: slotColor, fontFamily: typography.fontFamily.semiBold },
                      ]}
                    >
                      {meal.slot}
                    </Text>
                    <Text style={[styles.mealTitle, { fontFamily: typography.fontFamily.bold }]}>
                      {meal.title}
                    </Text>
                    <Text style={[styles.mealDesc, { fontFamily: typography.fontFamily.regular }]}>
                      {meal.description}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Short non-medical disclaimer */}
        <View style={styles.disclaimerCard}>
          <MaterialIcons name="info-outline" size={18} color={palette.onSurfaceVariant} />
          <Text style={[styles.disclaimerText, { fontFamily: typography.fontFamily.regular }]}>
            {nutritionContent.disclaimer}
          </Text>
        </View>

        <MedicalDisclaimerBanner />
      </ScrollView>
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
  heroBanner: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 10,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.card,
  },
  decorCircleTopRight: {
    position: 'absolute',
    right: -24,
    top: -24,
    width: 112,
    height: 112,
    borderRadius: radii.full,
  },
  decorCircleBottomLeft: {
    position: 'absolute',
    left: -16,
    bottom: -32,
    width: 84,
    height: 84,
    borderRadius: radii.full,
  },
  phaseBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.surfaceContainerLowest,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  phaseBadgeText: {
    ...typography.labelSm,
  },
  heroTitle: {
    ...typography.headlineLg,
    color: palette.onSurface,
  },
  heroBody: {
    ...typography.bodyMd,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 12,
  },
  twoColStacked: {
    flexDirection: 'column',
  },
  guideCard: {
    flex: 1,
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 10,
    borderWidth: 1,
    ...shadows.card,
  },
  guideCardSage: {
    borderColor: palette.tertiaryFixed,
  },
  guideCardRose: {
    borderColor: palette.primaryFixed,
  },
  guideIconSage: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: palette.tertiaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideIconRose: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: palette.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideHeading: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  bulletList: {
    gap: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    width: 7,
    height: 7,
    borderRadius: radii.full,
    marginTop: 6,
  },
  bulletText: {
    flex: 1,
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardHeaderLeft: {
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
  heartBadge: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: palette.secondaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapsList: {
    gap: 10,
  },
  swapRow: {
    minHeight: 56,
    padding: 14,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  swapRowChecked: {
    backgroundColor: palette.secondaryFixed,
  },
  swapTextCol: {
    flex: 1,
    gap: 2,
  },
  swapCraving: {
    ...typography.labelMd,
    color: palette.primary,
  },
  swapIdea: {
    ...typography.bodyMd,
    color: palette.onSurface,
  },
  mealsBadge: {
    backgroundColor: palette.tertiaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  mealsBadgeText: {
    ...typography.labelSm,
    color: palette.onTertiaryFixedVariant,
  },
  mealsList: {
    gap: 12,
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLow,
  },
  mealTextCol: {
    flex: 1,
    gap: 2,
  },
  mealSlot: {
    ...typography.labelSm,
  },
  mealTitle: {
    ...typography.labelLg,
    color: palette.onSurface,
  },
  mealDesc: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  disclaimerCard: {
    backgroundColor: palette.surfaceContainerLow,
    borderRadius: radii.default,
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
});
