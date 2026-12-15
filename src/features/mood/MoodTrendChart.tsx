import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { addDays } from 'date-fns';
import { getPhaseForDate } from '../../lib/phase';
import {
  formatCalendarDate,
  parseCalendarDate,
  PeriodRecord,
  todayCalendarDate,
} from '../../lib/prediction';
import { DailyLog, MoodId } from '../../lib/storage';
import { useFlowlyStore } from '../../lib/store';
import { CyclePhase, palette, phaseAccents, typography } from '../../theme/tokens';

interface MoodTrendChartProps {
  dailyLogs: Record<string, DailyLog>;
  periods: PeriodRecord[];
  cycleLength: number;
  periodLength: number;
  currentPhase: CyclePhase;
}

const MOOD_SCORES: Record<MoodId, number> = {
  Happy: 5,
  Calm: 4,
  Tired: 3,
  Sensitive: 2,
  Low: 1,
};

const DEFAULT_Y_BY_PHASE: Record<CyclePhase, number> = {
  menstrual: 78,
  follicular: 36,
  ovulation: 28,
  luteal: 72,
};

function scoreToY(score: number): number {
  // score 1 -> y=92, score 5 -> y=22
  return 92 - ((score - 1) / 4) * 70;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) / 2;
    d += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
  }
  return d;
}

export function MoodTrendChart({
  dailyLogs,
  periods,
  cycleLength,
  periodLength,
  currentPhase,
}: MoodTrendChartProps) {
  const today = todayCalendarDate();
  const todayDate = parseCalendarDate(today) ?? new Date();
  const width = 300;

  // Sample 4 phase buckets over the last 28 days (or user's actual mood logs when present)
  const bucketSize = 7;
  const milestonePoints: { x: number; y: number; phase: CyclePhase; hasUserLog: boolean }[] = [];

  for (let bucket = 0; bucket < 4; bucket++) {
    const startOffset = -(3 - bucket) * bucketSize - (bucketSize - 1);
    const scores: number[] = [];
    let bucketPhase: CyclePhase = 'luteal';

    for (let d = 0; d < bucketSize; d++) {
      const dateStr = formatCalendarDate(addDays(todayDate, startOffset + d));
      if (d === Math.floor(bucketSize / 2)) {
        bucketPhase = getPhaseForDate(
          dateStr,
          periods,
          cycleLength,
          periodLength
        ).phase;
      }
      const loggedMood = dailyLogs[dateStr]?.mood;
      if (loggedMood) {
        scores.push(MOOD_SCORES[loggedMood]);
      }
    }

    const x = 22 + bucket * 86;
    const hasUserLog = scores.length > 0;
    const avgScore = hasUserLog
      ? scores.reduce((a, b) => a + b, 0) / scores.length
      : null;
    const y = avgScore !== null ? scoreToY(avgScore) : DEFAULT_Y_BY_PHASE[bucketPhase];

    milestonePoints.push({
      x,
      y,
      phase: bucketPhase,
      hasUserLog,
    });
  }

  const curvePoints = [
    { x: 6, y: milestonePoints[0].y + 2 },
    ...milestonePoints.map((p) => ({ x: p.x, y: p.y })),
    { x: width - 6, y: milestonePoints[3].y - 2 },
  ];
  const pathData = buildSmoothPath(curvePoints);

  const showFertileWindow = useFlowlyStore((s) => s.showFertileWindow);
  const legendPhases: { label: string; color: string; phase: CyclePhase }[] = [
    { label: 'Period', color: palette.roseRing, phase: 'menstrual' },
    { label: 'Follicular', color: palette.sageRing, phase: 'follicular' },
    {
      label: showFertileWindow ? 'Ovulation' : 'Mid-cycle',
      color: palette.goldRing,
      phase: 'ovulation',
    },
    { label: 'Luteal', color: palette.coralRing, phase: 'luteal' },
  ];

  const hasAnyMoodLog = Object.values(dailyLogs).some((l) => Boolean(l.mood));
  const chartSummary = hasAnyMoodLog
    ? `Mood trend across your last 28 days of cycle phases. Current phase: ${phaseAccents[currentPhase].shortLabel}.`
    : `Mood trend showing typical cycle rhythm. Current phase: ${phaseAccents[currentPhase].shortLabel}.`;

  return (
    <View style={styles.container}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={chartSummary}
      >
        <Svg
          width="100%"
          height={118}
          viewBox={`0 0 ${width} 118`}
          importantForAccessibility="no-hide-descendants"
        >
        <Line
          x1="0"
          x2={width}
          y1="24"
          y2="24"
          stroke={palette.surfaceContainerHigh}
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <Line
          x1="0"
          x2={width}
          y1="58"
          y2="58"
          stroke={palette.surfaceContainerHigh}
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <Line
          x1="0"
          x2={width}
          y1="92"
          y2="92"
          stroke={palette.surfaceContainerHigh}
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <Path
          d={pathData}
          fill="none"
          stroke={palette.primary}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {milestonePoints.map((pt, idx) => {
          const isLatest = idx === milestonePoints.length - 1;
          const color = phaseAccents[pt.phase].ringColor;
          return (
            <Circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={isLatest ? 6.5 : 5.5}
              fill={color}
              stroke={palette.surfaceContainerLowest}
              strokeWidth={isLatest ? 2.5 : 1.5}
            />
          );
        })}
      </Svg>
      </View>

      {!hasAnyMoodLog && (
        <Text style={[styles.hint, { fontFamily: typography.fontFamily.regular }]}>
          Showing typical cycle rhythm — check in above to plot your own mood curve.
        </Text>
      )}

      <View style={styles.legendRow}>
        {legendPhases.map((item) => {
          const active = item.phase === currentPhase;
          return (
            <View
              key={item.label}
              accessible
              accessibilityLabel={`${item.label}${active ? ', current phase' : ''}`}
              style={styles.legendItem}
            >
              <View
                style={[styles.dot, { backgroundColor: item.color }]}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
              />
              <Text
                style={[
                  styles.legendText,
                  {
                    fontFamily: active
                      ? typography.fontFamily.bold
                      : typography.fontFamily.semiBold,
                    color: active ? palette.primary : palette.onSurfaceVariant,
                  },
                ]}
              >
                {item.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 8,
  },
  hint: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    textAlign: 'center',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 9999,
  },
  legendText: {
    ...typography.labelSm,
  },
});
