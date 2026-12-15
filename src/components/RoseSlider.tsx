import React, { useEffect, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { palette, radii, shadows, typography } from '../theme/tokens';
import { FocusablePressable } from './FocusablePressable';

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

  useEffect(() => {
    lastValueRef.current = value;
  }, [value]);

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
    <View style={styles.wrapper}>
      <View style={styles.sliderRow}>
        <FocusablePressable
          accessibilityRole="button"
          accessibilityLabel="Decrease pain level"
          accessibilityState={{ disabled: value <= min }}
          disabled={value <= min}
          onPress={() => commitValue(Math.max(min, value - 1))}
          style={({ pressed }) => [
            styles.stepBtn,
            value <= min && styles.stepBtnDisabled,
            pressed && styles.stepBtnPressed,
          ]}
        >
          <Text
            style={[styles.stepBtnText, { fontFamily: typography.fontFamily.bold }]}
          >
            −
          </Text>
        </FocusablePressable>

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
                        ? palette.coralRing
                        : palette.goldRing,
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

        <FocusablePressable
          accessibilityRole="button"
          accessibilityLabel="Increase pain level"
          accessibilityState={{ disabled: value >= max }}
          disabled={value >= max}
          onPress={() => commitValue(Math.min(max, value + 1))}
          style={({ pressed }) => [
            styles.stepBtn,
            value >= max && styles.stepBtnDisabled,
            pressed && styles.stepBtnPressed,
          ]}
        >
          <Text
            style={[styles.stepBtnText, { fontFamily: typography.fontFamily.bold }]}
          >
            +
          </Text>
        </FocusablePressable>
      </View>

      <View style={styles.ticksRow}>
        {Array.from({ length: max - min + 1 }, (_, idx) => {
          const stepVal = min + idx;
          const active = stepVal <= value;
          return (
            <FocusablePressable
              key={stepVal}
              hitSlop={{ top: 4, bottom: 4, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={`Set pain level ${stepVal}`}
              accessibilityState={{ selected: stepVal === value }}
              onPress={() => commitValue(stepVal)}
              style={styles.tickBtn}
            >
              <View
                style={[
                  styles.tickDot,
                  active && styles.tickDotActive,
                ]}
              />
            </FocusablePressable>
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
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.45,
  },
  stepBtnPressed: {
    backgroundColor: palette.primaryFixed,
  },
  stepBtnText: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  touchArea: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    height: 10,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: palette.outline,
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
    marginTop: 4,
  },
  tickBtn: {
    minWidth: 28,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickDot: {
    width: 6,
    height: 6,
    borderRadius: radii.full,
    backgroundColor: palette.outline,
  },
  tickDotActive: {
    backgroundColor: palette.roseRing,
  },
});
