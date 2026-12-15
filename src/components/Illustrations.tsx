import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { palette } from '../theme/tokens';

export type IllustrationKind =
  | 'welcome'
  | 'yoga'
  | 'heat'
  | 'breathing'
  | 'soundscape'
  | 'porridge'
  | 'bowl'
  | 'dinner';

interface BotanicalIllustrationProps {
  kind: IllustrationKind;
  width?: number;
  height?: number;
}

export function BotanicalIllustration({
  kind,
  width = 80,
  height = 80,
}: BotanicalIllustrationProps) {
  switch (kind) {
    case 'welcome':
      return (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.frame, { width, height, backgroundColor: palette.surfaceContainerLow }]}
        >
          <Svg width={width} height={height} viewBox="0 0 160 128">
            <Rect width="160" height="128" rx="28" fill={palette.surfaceContainerLow} />
            <Circle cx="38" cy="36" r="28" fill={palette.peach} opacity={0.65} />
            <Circle cx="122" cy="92" r="32" fill={palette.primaryFixed} opacity={0.7} />
            <Circle cx="124" cy="28" r="18" fill={palette.goldFixed} opacity={0.85} />
            <Path
              d="M28 110 C42 74, 58 54, 72 34"
              stroke={palette.sage}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
            <Ellipse
              cx="52"
              cy="64"
              rx="14"
              ry="7"
              transform="rotate(-35 52 64)"
              fill={palette.sage}
              opacity={0.75}
            />
            <Ellipse
              cx="66"
              cy="82"
              rx="13"
              ry="6.5"
              transform="rotate(28 66 82)"
              fill={palette.tertiaryContainer}
              opacity={0.65}
            />
            <Path
              d="M80 96 C62 84, 58 54, 80 34 C102 54, 98 84, 80 96 Z"
              fill={palette.rose}
              opacity={0.9}
            />
            <Path
              d="M80 96 C60 88, 46 66, 56 46 C72 52, 80 72, 80 96 Z"
              fill={palette.coral}
              opacity={0.8}
            />
            <Path
              d="M80 96 C100 88, 114 66, 104 46 C88 52, 80 72, 80 96 Z"
              fill={palette.deepRose}
              opacity={0.85}
            />
            <Circle cx="80" cy="70" r="6" fill={palette.gold} />
          </Svg>
        </View>
      );

    case 'yoga':
      return (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.frame, { width, height, backgroundColor: palette.surfaceContainerLow }]}
        >
          <Svg width={width} height={height} viewBox="0 0 80 80">
            <Rect width="80" height="80" rx="16" fill={palette.surfaceContainerLow} />
            <Circle cx="40" cy="40" r="28" fill={palette.peach} opacity={0.55} />
            <Path
              d="M16 58 Q40 50 64 58"
              stroke={palette.sage}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
            <Circle cx="24" cy="46" r="6" fill={palette.coral} />
            <Path
              d="M28 48 Q42 36 56 48 Q58 54 50 55 L28 55 Z"
              fill={palette.rose}
            />
            <Ellipse cx="58" cy="24" rx="7" ry="3.5" transform="rotate(-30 58 24)" fill={palette.sage} />
            <Ellipse cx="20" cy="22" rx="6" ry="3" transform="rotate(25 20 22)" fill={palette.gold} />
          </Svg>
        </View>
      );

    case 'heat':
      return (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.frame, { width, height, backgroundColor: palette.secondaryFixed }]}
        >
          <Svg width={width} height={height} viewBox="0 0 80 80">
            <Rect width="80" height="80" rx="16" fill={palette.secondaryFixed} />
            <Circle cx="40" cy="42" r="26" fill={palette.peach} opacity={0.85} />
            <Rect x="25" y="28" width="30" height="36" rx="12" fill={palette.coral} />
            <Rect x="34" y="18" width="12" height="10" rx="3" fill={palette.deepRose} />
            <Circle cx="40" cy="46" r="7" fill={palette.gold} opacity={0.8} />
            <Path
              d="M20 26 C18 18 24 14 26 20 M60 26 C62 18 56 14 54 20"
              stroke={palette.rose}
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        </View>
      );

    case 'breathing':
      return (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.frame, { width, height, backgroundColor: palette.tertiaryFixed }]}
        >
          <Svg width={width} height={height} viewBox="0 0 80 80">
            <Rect width="80" height="80" rx="16" fill={palette.tertiaryFixed} opacity={0.55} />
            <Circle cx="40" cy="40" r="26" fill={palette.sage} opacity={0.35} />
            <Circle cx="40" cy="40" r="18" fill={palette.sage} opacity={0.55} />
            <Circle cx="40" cy="40" r="10" fill={palette.tertiary} opacity={0.85} />
            <Path
              d="M14 54 Q40 42 66 54"
              stroke={palette.gold}
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        </View>
      );

    case 'soundscape':
      return (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.frame, { width, height, backgroundColor: palette.primaryFixed }]}
        >
          <Svg width={width} height={height} viewBox="0 0 80 80">
            <Rect width="80" height="80" rx="16" fill={palette.primaryFixed} />
            <Circle cx="40" cy="36" r="22" fill={palette.peach} opacity={0.8} />
            <Path
              d="M28 24 L28 46 M40 18 L40 50 M52 24 L52 46"
              stroke={palette.gold}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <Circle cx="28" cy="48" r="4" fill={palette.rose} />
            <Circle cx="40" cy="52" r="5" fill={palette.deepRose} />
            <Circle cx="52" cy="48" r="4" fill={palette.coral} />
          </Svg>
        </View>
      );

    case 'porridge':
      return (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.frame, { width, height, backgroundColor: palette.peach }]}
        >
          <Svg width={width} height={height} viewBox="0 0 80 80">
            <Rect width="80" height="80" rx="16" fill={palette.peach} opacity={0.65} />
            <Circle cx="40" cy="42" r="26" fill={palette.surfaceContainerLowest} />
            <Circle cx="40" cy="42" r="20" fill={palette.goldFixed} />
            <Circle cx="34" cy="38" r="4.5" fill={palette.deepRose} />
            <Circle cx="46" cy="40" r="4" fill={palette.rose} />
            <Circle cx="40" cy="48" r="3.5" fill={palette.coral} />
            <Ellipse cx="48" cy="30" rx="5" ry="2.5" transform="rotate(-25 48 30)" fill={palette.sage} />
          </Svg>
        </View>
      );

    case 'bowl':
      return (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.frame, { width, height, backgroundColor: palette.tertiaryFixed }]}
        >
          <Svg width={width} height={height} viewBox="0 0 80 80">
            <Rect width="80" height="80" rx="16" fill={palette.tertiaryFixed} opacity={0.55} />
            <Circle cx="40" cy="42" r="26" fill={palette.surfaceContainerLowest} />
            <Circle cx="32" cy="38" r="9" fill={palette.sage} />
            <Circle cx="48" cy="38" r="8" fill={palette.coral} />
            <Circle cx="40" cy="50" r="8" fill={palette.gold} />
            <Circle cx="39" cy="41" r="4" fill={palette.deepRose} />
          </Svg>
        </View>
      );

    case 'dinner':
      return (
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.frame, { width, height, backgroundColor: palette.primaryFixed }]}
        >
          <Svg width={width} height={height} viewBox="0 0 80 80">
            <Rect width="80" height="80" rx="16" fill={palette.primaryFixed} opacity={0.75} />
            <Circle cx="40" cy="42" r="26" fill={palette.surfaceContainerLowest} />
            <Ellipse cx="36" cy="40" rx="13" ry="8" transform="rotate(-18 36 40)" fill={palette.coral} />
            <Circle cx="48" cy="49" r="8" fill={palette.gold} />
            <Ellipse cx="49" cy="32" rx="7" ry="4" transform="rotate(20 49 32)" fill={palette.sage} />
          </Svg>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
