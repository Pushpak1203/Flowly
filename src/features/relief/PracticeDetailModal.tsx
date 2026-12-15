import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useReducedMotion } from 'react-native-reanimated';
import { BotanicalIllustration } from '../../components/Illustrations';
import { FocusablePressable } from '../../components/FocusablePressable';
import { useModalFocus } from '../../lib/useModalFocus';
import { ReliefPractice } from './reliefRanking';
import { palette, radii, shadows, spacing, typography } from '../../theme/tokens';

interface PracticeDetailModalProps {
  practice: ReliefPractice | null;
  onClose: () => void;
  returnFocusRef?: React.RefObject<any>;
}

function PracticeDetailContent({
  practice,
  onClose,
  focusTitleRef,
}: {
  practice: ReliefPractice;
  onClose: () => void;
  focusTitleRef: React.RefObject<any>;
}) {
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(practice.durationSeconds);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <View style={styles.sheet}>
      <View
        style={styles.handle}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      />
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <BotanicalIllustration kind={practice.illustration} width={56} height={56} />
          <View style={styles.titleCol}>
            <Text style={[styles.tag, { fontFamily: typography.fontFamily.semiBold }]}>
              {practice.durationLabel} • {practice.tagLabel}
            </Text>
            <Text
              ref={focusTitleRef}
              accessibilityRole="header"
              style={[styles.title, { fontFamily: typography.fontFamily.bold }]}
            >
              {practice.title}
            </Text>
          </View>
        </View>
        <FocusablePressable
          accessibilityRole="button"
          accessibilityLabel="Close practice details"
          onPress={onClose}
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

      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
        <Text style={[styles.summary, { fontFamily: typography.fontFamily.regular }]}>
          {practice.summary}
        </Text>
        <View style={styles.stepsList}>
          {practice.steps.map((stepText, idx) => (
            <View key={idx} style={styles.stepRow}>
              <View style={styles.stepBadge} accessible={false} importantForAccessibility="no-hide-descendants">
                <Text style={[styles.stepNum, { fontFamily: typography.fontFamily.bold }]}>
                  {idx + 1}
                </Text>
              </View>
              <Text style={[styles.stepCopy, { fontFamily: typography.fontFamily.regular }]}>
                {`Step ${idx + 1}: ${stepText}`}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <FocusablePressable
        accessibilityRole="button"
        accessibilityLabel={running ? 'Pause timer' : 'Start practice timer'}
        onPress={() => setRunning((r) => !r)}
        style={styles.timerBtn}
      >
        <MaterialIcons
          name={running ? 'pause' : 'timer'}
          size={20}
          color={palette.onPrimary}
          importantForAccessibility="no-hide-descendants"
        />
        <Text style={[styles.timerBtnText, { fontFamily: typography.fontFamily.bold }]}>
          {running ? `Pause (${mins}:${secs})` : `Start ${practice.durationLabel} timer (${mins}:${secs})`}
        </Text>
      </FocusablePressable>
    </View>
  );
}

export function PracticeDetailModal({
  practice,
  onClose,
  returnFocusRef,
}: PracticeDetailModalProps) {
  const reducedMotion = useReducedMotion();
  const focusTitleRef = useModalFocus(Boolean(practice), returnFocusRef);

  return (
    <Modal
      visible={Boolean(practice)}
      transparent
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      {practice ? (
        <View style={styles.backdrop} accessibilityViewIsModal>
          <PracticeDetailContent
            key={practice.id}
            practice={practice}
            onClose={onClose}
            focusTitleRef={focusTitleRef}
          />
        </View>
      ) : null}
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
    maxHeight: '85%',
    gap: spacing.md,
    ...shadows.sheet,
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  titleCol: {
    flex: 1,
  },
  tag: {
    ...typography.labelSm,
    color: palette.primary,
  },
  title: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  closeBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexShrink: 1,
  },
  summary: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
    marginBottom: spacing.md,
  },
  stepsList: {
    gap: 12,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: palette.surfaceContainerLow,
    padding: 12,
    borderRadius: radii.default,
  },
  stepBadge: {
    minWidth: 28,
    minHeight: 28,
    paddingHorizontal: 6,
    borderRadius: radii.full,
    backgroundColor: palette.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    ...typography.labelMd,
    color: palette.onPrimaryFixedVariant,
  },
  stepCopy: {
    flex: 1,
    ...typography.bodyMd,
    color: palette.onSurface,
  },
  timerBtn: {
    minHeight: 52,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...shadows.cta,
  },
  timerBtnText: {
    ...typography.labelLg,
    color: palette.onPrimary,
  },
});
