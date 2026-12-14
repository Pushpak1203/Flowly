import React, { useRef, useState } from 'react';
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { palette, radii, shadows } from '../theme/tokens';

interface RoseSliderProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (val: number) => void;
  accessibilityLabel?: string;
}

/**
 * Custom rose-themed discrete slider (1-10) with zero system blue/purple defaults
 * and 48dp accessible touch height.
 */
export function RoseSlider({
  value,
  min = 1,
  max = 10,
  onChange,
  accessibilityLabel = 'Pain intensity from 1 to 10',
}: RoseSliderProps) {
  const [trackWidth, setTrackWidth] = useState(260);
  const lastValueRef = useRef(value);

  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));

  const valueFromLocationX = (locationX: number) => {
    if (trackWidth <= 0) return value;
    const clamped = Math.max(0, Math.min(trackWidth, locationX));
    const next = Math.round(min + (clamped / trackWidth) * (max - min));
    return Math.max(min, Math.min(max, next));
  };

  const commitValue = (next: number) => {
    if (next !== lastValueRef.current) {
      lastValueRef.current = next;
      Haptics.selectionAsync().catch(() => {});
      onChange(next);
    }
  };

  const handleTouch = (evt: GestureResponderEvent) => {
    commitValue(valueFromLocationX(evt.nativeEvent.locationX));
  };

  const handleLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') {
          commitValue(Math.min(max, value + 1));
        } else if (event.nativeEvent.actionName === 'decrement') {
          commitValue(Math.max(min, value - 1));
        }
      }}
      style={styles.wrapper}
    >
      <View
        onLayout={handleLayout}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={handleTouch}
        onResponderMove={handleTouch}
        style={styles.touchArea}
      >
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              {
                width: `${ratio * 100}%`,
                backgroundColor:
                  value >= 8
                    ? palette.primary
                    : value >= 4
                      ? palette.coral
                      : palette.peach,
              },
            ]}
          />
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: Math.max(0, Math.min(trackWidth - 28, ratio * trackWidth - 14)),
            },
          ]}
        />
      </View>

      <View style={styles.ticksRow}>
        {Array.from({ length: max - min + 1 }, (_, idx) => {
          const stepVal = min + idx;
          const active = stepVal <= value;
          return (
            <Pressable
              key={stepVal}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Set pain level ${stepVal}`}
              onPress={() => commitValue(stepVal)}
              style={styles.tickBtn}
            >
              <View
                style={[
                  styles.tickDot,
                  active && styles.tickDotActive,
                ]}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  touchArea: {
    height: 48,
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    height: 10,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerHigh,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.full,
  },
  thumb: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    borderWidth: 4,
    borderColor: palette.surfaceContainerLowest,
    ...shadows.card,
  },
  ticksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  tickBtn: {
    minWidth: 24,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickDot: {
    width: 5,
    height: 5,
    borderRadius: radii.full,
    backgroundColor: palette.outlineVariant,
  },
  tickDotActive: {
    backgroundColor: palette.rose,
  },
});
