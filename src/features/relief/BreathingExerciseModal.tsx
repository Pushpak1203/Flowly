import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { FocusablePressable } from '../../components/FocusablePressable';
import { useModalFocus } from '../../lib/useModalFocus';
import { palette, radii, shadows, spacing, typography } from '../../theme/tokens';

interface BreathingExerciseModalProps {
  visible: boolean;
  onClose: () => void;
  returnFocusRef?: React.RefObject<any>;
}

type BreathStep = 'Inhale' | 'Hold' | 'Exhale';

const PHASE_DURATIONS: Record<BreathStep, number> = {
  Inhale: 4,
  Hold: 7,
  Exhale: 8,
};

const TOTAL_DURATION_SECONDS = 300; // 5 min guided session

export function BreathingExerciseModal({
  visible,
  onClose,
  returnFocusRef,
}: BreathingExerciseModalProps) {
  const reducedMotion = useReducedMotion();
  const focusTitleRef = useModalFocus(visible, returnFocusRef);
  const [running, setRunning] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(TOTAL_DURATION_SECONDS);
  const [step, setStep] = useState<BreathStep>('Inhale');
  const [stepSecondsLeft, setStepSecondsLeft] = useState(PHASE_DURATIONS.Inhale);
  const [completedCycles, setCompletedCycles] = useState(0);

  const scale = useSharedValue(1);

  const handleClose = () => {
    setRunning(false);
    setSecondsRemaining(TOTAL_DURATION_SECONDS);
    setStep('Inhale');
    setStepSecondsLeft(PHASE_DURATIONS.Inhale);
    setCompletedCycles(0);
    onClose();
  };

  useEffect(() => {
    if (!running) {
      scale.value = withTiming(1, { duration: 300 });
      return;
    }
    if (reducedMotion) return;

    if (step === 'Inhale') {
      scale.value = withTiming(1.32, { duration: PHASE_DURATIONS.Inhale * 1000 });
    } else if (step === 'Hold') {
      scale.value = withTiming(1.32, { duration: 200 });
    } else {
      scale.value = withTiming(0.95, { duration: PHASE_DURATIONS.Exhale * 1000 });
    }
  }, [running, step, reducedMotion, scale]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          return 0;
        }
        return prev - 1;
      });

      setStepSecondsLeft((prevStep) => {
        if (prevStep > 1) return prevStep - 1;
        setStep((curr) => {
          if (curr === 'Inhale') {
            setStepSecondsLeft(PHASE_DURATIONS.Hold);
            return 'Hold';
          }
          if (curr === 'Hold') {
            setStepSecondsLeft(PHASE_DURATIONS.Exhale);
            return 'Exhale';
          }
          setCompletedCycles((c) => c + 1);
          setStepSecondsLeft(PHASE_DURATIONS.Inhale);
          return 'Inhale';
        });
        return prevStep;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const circleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const mins = Math.floor(secondsRemaining / 60);
  const secs = String(secondsRemaining % 60).padStart(2, '0');

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop} accessibilityViewIsModal>
        <View style={styles.sheet}>
          <View
            style={styles.handle}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { fontFamily: typography.fontFamily.semiBold }]}>
                4-7-8 Guided Breath
              </Text>
              <Text
                ref={focusTitleRef}
                accessibilityRole="header"
                style={[styles.title, { fontFamily: typography.fontFamily.bold }]}
              >
                Slow Nervous System Reset
              </Text>
            </View>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Close breathing exercise"
              onPress={handleClose}
              style={styles.closeBtn}
            >
              <MaterialIcons
                name="close"
                size={24}
                color={palette.onSurfaceVariant}
                importantForAccessibility="no-hide-descendants"
              />
            </FocusablePressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            <View style={styles.orbitContainer}>
              <Animated.View
                style={[styles.outerHalo, circleStyle]}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
              />
              <View
                style={styles.innerOrb}
                accessible
                accessibilityLabel={
                  running
                    ? `${step}, ${stepSecondsLeft} seconds`
                    : 'Ready, 4 7 8 breathing pattern'
                }
              >
                <Text style={[styles.phaseWord, { fontFamily: typography.fontFamily.bold }]}>
                  {running ? step : 'Ready'}
                </Text>
                <Text style={[styles.countText, { fontFamily: typography.fontFamily.extraBold }]}>
                  {running ? `${stepSecondsLeft}s` : '4 • 7 • 8'}
                </Text>
              </View>
            </View>

            <Text
              accessibilityLiveRegion={running ? 'polite' : 'none'}
              style={[styles.guideCopy, { fontFamily: typography.fontFamily.regular }]}
            >
              {step === 'Inhale'
                ? 'Breathe in softly through your nose for 4 seconds.'
                : step === 'Hold'
                  ? 'Hold gently without tensing your shoulders for 7 seconds.'
                  : 'Exhale slowly through softly parted lips for 8 seconds.'}
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.metaPill}>
                <Text style={[styles.metaText, { fontFamily: typography.fontFamily.semiBold }]}>
                  Time left: {mins}:{secs}
                </Text>
              </View>
              <View style={styles.metaPill}>
                <Text style={[styles.metaText, { fontFamily: typography.fontFamily.semiBold }]}>
                  Cycles: {completedCycles}
                </Text>
              </View>
            </View>
          </ScrollView>

          <FocusablePressable
            accessibilityRole="button"
            accessibilityLabel={running ? 'Pause breathing exercise' : 'Start breathing exercise'}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setRunning((r) => !r);
            }}
            style={styles.ctaBtn}
          >
            <MaterialIcons
              name={running ? 'pause' : 'play-arrow'}
              size={22}
              color={palette.onTertiaryContainer}
              importantForAccessibility="no-hide-descendants"
            />
            <Text style={[styles.ctaText, { fontFamily: typography.fontFamily.bold }]}>
              {running ? 'Pause breathing' : 'Begin guided breathing'}
            </Text>
          </FocusablePressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: palette.backdrop,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: palette.surfaceContainerLowest,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: '90%',
    gap: spacing.md,
    ...shadows.sheet,
  },
  scrollBody: {
    gap: spacing.md,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: palette.outlineVariant,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: {
    ...typography.labelSm,
    color: palette.tertiary,
  },
  title: {
    ...typography.headlineMd,
    color: palette.onSurface,
  },
  closeBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitContainer: {
    height: 196,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerHalo: {
    position: 'absolute',
    width: 138,
    height: 138,
    borderRadius: radii.full,
    backgroundColor: palette.tertiaryFixed,
    opacity: 0.75,
  },
  innerOrb: {
    minWidth: 112,
    minHeight: 112,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLowest,
    borderWidth: 3,
    borderColor: palette.sageRing,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  phaseWord: {
    ...typography.labelLg,
    color: palette.tertiary,
  },
  countText: {
    ...typography.headlineMd,
    color: palette.onSurface,
    marginTop: 2,
  },
  guideCopy: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
    textAlign: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  metaPill: {
    backgroundColor: palette.surfaceContainerLow,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
  },
  metaText: {
    ...typography.labelMd,
    color: palette.onSurfaceVariant,
  },
  ctaBtn: {
    minHeight: 52,
    borderRadius: radii.full,
    backgroundColor: palette.tertiaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...shadows.soft,
  },
  ctaText: {
    ...typography.labelLg,
    color: palette.onTertiaryContainer,
  },
});
