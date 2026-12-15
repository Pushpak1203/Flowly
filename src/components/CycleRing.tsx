import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { CyclePhase, palette, phaseAccents, shadows, typography } from '../theme/tokens';

interface CycleRingProps {
  cycleDay: number;
  cycleLength: number;
  periodLength: number;
  ovulationDay: number;
  phase: CyclePhase;
  showFertileWindow?: boolean;
}

/**
 * Multi-phase SVG Cycle Ring matching Stitch Home Dashboard:
 * Menstrual (roseRing), Follicular (sageRing), optional Ovulation (goldRing), Luteal (coralRing)
 * with a live day marker dot positioned around the circumference.
 */
export function CycleRing({
  cycleDay,
  cycleLength,
  periodLength,
  ovulationDay,
  phase,
  showFertileWindow = false,
}: CycleRingProps) {
  const reducedMotion = useReducedMotion();
  void reducedMotion; // CycleRing renders statically without motion; respects OS reduce-motion preference.
  const size = 236;
  const center = size / 2;
  const radius = 98;
  const circumference = 2 * Math.PI * radius;
  const safeLen = Math.max(15, cycleLength);

  // Compute proportional arc lengths with a subtle gap between phase segments
  const gap = 8;
  const menstrualDays = Math.min(periodLength, safeLen - 6);
  const ovulStart = Math.max(menstrualDays + 2, ovulationDay - 1);
  const ovulEnd = Math.min(safeLen - 2, ovulationDay + 1);
  const follicularDays = Math.max(1, ovulStart - menstrualDays - 1);
  const ovulationDays = Math.max(1, ovulEnd - ovulStart + 1);
  const lutealDays = Math.max(1, safeLen - ovulEnd);

  const segments = showFertileWindow
    ? [
        { days: menstrualDays, color: palette.roseRing },
        { days: follicularDays, color: palette.sageRing },
        { days: ovulationDays, color: palette.goldRing },
        { days: lutealDays, color: palette.coralRing },
      ]
    : [
        { days: menstrualDays, color: palette.roseRing },
        { days: follicularDays + ovulationDays, color: palette.sageRing },
        { days: lutealDays, color: palette.coralRing },
      ];

  let offsetAcc = 0;
  const renderedArcs = segments.map((seg, idx) => {
    const rawArc = (seg.days / safeLen) * circumference;
    const arcLen = Math.max(10, rawArc - gap);
    const dashOffset = -offsetAcc;
    offsetAcc += rawArc;
    return (
      <Circle
        key={idx}
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={seg.color}
        strokeWidth={14}
        strokeLinecap="round"
        strokeDasharray={`${arcLen} ${circumference}`}
        strokeDashoffset={dashOffset}
      />
    );
  });

  // Live day dot position (SVG rotated -90deg starts at 12 o'clock)
  const clampedDay = Math.min(safeLen, Math.max(1, cycleDay));
  const angleRad = ((clampedDay - 0.5) / safeLen) * Math.PI * 2;
  const dotX = center + radius * Math.cos(angleRad);
  const dotY = center + radius * Math.sin(angleRad);
  const accent = phaseAccents[phase];
  const displayPhaseLabel =
    phase === 'ovulation'
      ? showFertileWindow
        ? 'Est. Ovulation Window'
        : 'Mid-cycle Phase'
      : accent.label;

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Day ${cycleDay} of ${cycleLength}, ${displayPhaseLabel.toLowerCase()}`}
    >
      <View accessible={false} importantForAccessibility="no-hide-descendants">
        <Svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ transform: [{ rotate: '-90deg' }] }}
        >
          <Circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={palette.surfaceContainer}
            strokeWidth={14}
          />
          {renderedArcs}
          <Circle
            cx={dotX}
            cy={dotY}
            r={9}
            fill={palette.surfaceContainerLowest}
            stroke={accent.accentDeep}
            strokeWidth={4}
          />
        </Svg>
      </View>

      <View
        style={styles.innerCard}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      >
        <View style={[styles.phasePill, { backgroundColor: accent.tint }]}>
          <Text
            style={[
              styles.phaseText,
              { color: accent.onTint, fontFamily: typography.fontFamily.bold },
            ]}
          >
            {displayPhaseLabel}
          </Text>
        </View>
        <Text
          style={[
            styles.dayTitle,
            { fontFamily: typography.fontFamily.extraBold },
          ]}
        >
          Day {cycleDay}
        </Text>
        <Text
          style={[
            styles.cycleSub,
            { fontFamily: typography.fontFamily.regular },
          ]}
        >
          of {cycleLength}-day cycle
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 236,
    height: 236,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  innerCard: {
    position: 'absolute',
    minWidth: 174,
    minHeight: 174,
    maxWidth: 204,
    borderRadius: 9999,
    backgroundColor: palette.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...shadows.card,
  },
  phasePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    marginBottom: 6,
  },
  phaseText: {
    ...typography.labelMd,
    textAlign: 'center',
  },
  dayTitle: {
    ...typography.displayLgMobile,
    color: palette.onSurface,
    textAlign: 'center',
  },
  cycleSub: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    marginTop: 2,
    textAlign: 'center',
  },
});
