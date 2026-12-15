import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { useReducedMotion } from 'react-native-reanimated';
import { FocusablePressable } from '../../components/FocusablePressable';
import { getPhaseForDate } from '../../lib/phase';
import { parseCalendarDate, todayCalendarDate } from '../../lib/prediction';
import { FlowLevel, MoodId } from '../../lib/storage';
import { useFlowlyStore } from '../../lib/store';
import { useModalFocus } from '../../lib/useModalFocus';
import {
  palette,
  phaseAccents,
  radii,
  shadows,
  spacing,
  typography,
} from '../../theme/tokens';

interface DayLogBottomSheetProps {
  visible: boolean;
  dateStr: string;
  onClose: () => void;
  returnFocusRef?: React.RefObject<any>;
}

const FLOW_OPTIONS: FlowLevel[] = ['Light', 'Medium', 'Heavy'];
const SYMPTOM_OPTIONS = ['Cramps', 'Headache', 'Bloating', 'Fatigue', 'Cravings'];
const MOOD_OPTIONS: { id: MoodId; emoji: string; label: string }[] = [
  { id: 'Calm', emoji: '🌿', label: 'Calm' },
  { id: 'Happy', emoji: '☀️', label: 'Happy' },
  { id: 'Sensitive', emoji: '🌸', label: 'Sensitive' },
  { id: 'Tired', emoji: '🌙', label: 'Tired' },
  { id: 'Low', emoji: '🌧️', label: 'Low' },
];

function DayLogSheetBody({
  dateStr,
  onClose,
  focusTitleRef,
}: {
  dateStr: string;
  onClose: () => void;
  focusTitleRef: React.RefObject<any>;
}) {
  const periods = useFlowlyStore((s) => s.periods);
  const prediction = useFlowlyStore((s) => s.prediction);
  const log = useFlowlyStore((s) => s.dailyLogs[dateStr]);
  const setFlowLevel = useFlowlyStore((s) => s.setFlowLevel);
  const toggleSymptom = useFlowlyStore((s) => s.toggleSymptom);
  const setMood = useFlowlyStore((s) => s.setMood);
  const upsertDailyLog = useFlowlyStore((s) => s.upsertDailyLog);
  const logPeriodStarted = useFlowlyStore((s) => s.logPeriodStarted);
  const logPeriodEnded = useFlowlyStore((s) => s.logPeriodEnded);
  const showToast = useFlowlyStore((s) => s.showToast);

  const [notesDraft, setNotesDraft] = useState(log?.notes ?? '');
  const [notesFocused, setNotesFocused] = useState(false);

  const parsed = parseCalendarDate(dateStr);
  const formattedDate = parsed ? format(parsed, 'MMMM d') : dateStr;
  const isToday = dateStr === todayCalendarDate();
  const phaseInfo = getPhaseForDate(
    dateStr,
    periods,
    prediction.averageCycleLength,
    prediction.averagePeriodLength
  );
  const accent = phaseAccents[phaseInfo.phase];

  const handleSaveNotes = () => {
    upsertDailyLog(dateStr, { notes: notesDraft.trim() });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.backdrop}
      accessibilityViewIsModal
    >
      <Pressable
        style={styles.dismissArea}
        accessibilityRole="button"
        accessibilityLabel="Close day log sheet"
        onPress={() => {
          handleSaveNotes();
          onClose();
        }}
      />
      <View style={styles.sheet}>
        <View
          style={styles.handle}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        />

        <View style={styles.sheetHeader}>
          <View style={{ flex: 1 }}>
            <Text
              ref={focusTitleRef}
              accessibilityRole="header"
              style={[styles.dateTitle, { fontFamily: typography.fontFamily.bold }]}
            >
              {formattedDate}
            </Text>
            <Text style={[styles.phaseSub, { fontFamily: typography.fontFamily.regular }]}>
              Day {phaseInfo.cycleDay} • {accent.shortLabel}
            </Text>
          </View>

          <View style={styles.headerRight}>
            {isToday && (
              <View style={styles.todayBadge}>
                <Text style={[styles.todayText, { fontFamily: typography.fontFamily.semiBold }]}>
                  Today
                </Text>
              </View>
            )}
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Done editing day log"
              onPress={() => {
                handleSaveNotes();
                onClose();
              }}
              style={styles.closeBtn}
            >
              <MaterialIcons
                name="close"
                size={22}
                color={palette.onSurfaceVariant}
                importantForAccessibility="no-hide-descendants"
              />
            </FocusablePressable>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Period start / end quick actions */}
          <View style={styles.periodActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Log period started on ${formattedDate}`}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                await logPeriodStarted(dateStr);
                showToast(`Period start logged for ${formattedDate}`);
              }}
              style={styles.periodActionBtn}
            >
              <MaterialIcons name="water-drop" size={18} color={palette.primary} />
              <Text style={[styles.periodActionText, { fontFamily: typography.fontFamily.semiBold }]}>
                Period started
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Log period ended on ${formattedDate}`}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                await logPeriodEnded(dateStr);
                showToast(`Period end logged for ${formattedDate}`);
              }}
              style={styles.periodActionBtn}
            >
              <MaterialIcons name="check-circle-outline" size={18} color={palette.tertiary} />
              <Text style={[styles.periodActionText, { fontFamily: typography.fontFamily.semiBold }]}>
                Period ended
              </Text>
            </Pressable>
          </View>

          {/* Flow level */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { fontFamily: typography.fontFamily.semiBold }]}>
              Flow level
            </Text>
            <View style={styles.flowRow}>
              {FLOW_OPTIONS.map((level) => {
                const selected = log?.flow === level;
                return (
                  <Pressable
                    key={level}
                    accessibilityRole="button"
                    accessibilityLabel={`Flow level ${level}`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setFlowLevel(dateStr, selected ? null : level);
                    }}
                    style={[
                      styles.flowPill,
                      selected && styles.flowPillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.flowText,
                        { fontFamily: typography.fontFamily.semiBold },
                        selected && styles.flowTextSelected,
                      ]}
                    >
                      {level}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
              Purpose: Tracks flow intensity locally to display period history and support your cycle overview.
            </Text>
          </View>

          {/* Symptoms */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { fontFamily: typography.fontFamily.semiBold }]}>
              Symptoms
            </Text>
            <View style={styles.chipsWrap}>
              {SYMPTOM_OPTIONS.map((symptom) => {
                const selected = log?.symptoms?.includes(symptom) ?? false;
                return (
                  <Pressable
                    key={symptom}
                    accessibilityRole="checkbox"
                    accessibilityLabel={symptom}
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      toggleSymptom(dateStr, symptom);
                    }}
                    style={[
                      styles.symptomChip,
                      selected && styles.symptomChipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.symptomText,
                        { fontFamily: typography.fontFamily.semiBold },
                        selected && styles.symptomTextSelected,
                      ]}
                    >
                      {symptom}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
              Purpose: Helps spot recurring cycle patterns across phases; encrypted on this device.
            </Text>
          </View>

          {/* Mood */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { fontFamily: typography.fontFamily.semiBold }]}>
              Mood
            </Text>
            <View style={styles.moodRow} accessibilityRole="radiogroup" accessibilityLabel="Mood">
              {MOOD_OPTIONS.map((item) => {
                const selected = log?.mood === item.id;
                return (
                  <FocusablePressable
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityLabel={`Mood ${item.label}`}
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setMood(dateStr, item.id);
                    }}
                    style={[
                      styles.moodBtn,
                      selected && styles.moodBtnSelected,
                    ]}
                  >
                    <Text
                      style={styles.moodEmoji}
                      accessible={false}
                      importantForAccessibility="no-hide-descendants"
                    >
                      {item.emoji}
                    </Text>
                    <Text
                      style={[
                        styles.moodLabel,
                        { fontFamily: typography.fontFamily.semiBold },
                        selected && styles.moodLabelSelected,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </FocusablePressable>
                );
              })}
            </View>
            <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
              Purpose: Updates your Mood trend chart and phase-aware insights on this device.
            </Text>
          </View>

          {/* Notes */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { fontFamily: typography.fontFamily.semiBold }]}>
              Notes (optional)
            </Text>
            <TextInput
              value={notesDraft}
              onChangeText={setNotesDraft}
              onFocus={() => setNotesFocused(true)}
              onBlur={() => {
                setNotesFocused(false);
                handleSaveNotes();
              }}
              placeholder="Add a gentle note about today..."
              placeholderTextColor={palette.mutedText}
              selectionColor={palette.rose}
              cursorColor={palette.primary}
              multiline
              style={[
                styles.notesInput,
                notesFocused && styles.notesInputFocused,
                { fontFamily: typography.fontFamily.regular },
              ]}
              accessibilityLabel="Daily notes, optional"
            />
            <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
              Purpose: Optional personal reflection stored encrypted with your day log; avoid sharing info you do not wish to keep.
            </Text>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

export function DayLogBottomSheet({
  visible,
  dateStr,
  onClose,
  returnFocusRef,
}: DayLogBottomSheetProps) {
  const reducedMotion = useReducedMotion();
  const focusTitleRef = useModalFocus(visible, returnFocusRef);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      {visible ? (
        <DayLogSheetBody
          key={dateStr}
          dateStr={dateStr}
          onClose={onClose}
          focusTitleRef={focusTitleRef}
        />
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
  dismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: palette.surfaceContainerLowest,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.margin,
    paddingTop: 12,
    paddingBottom: spacing.xl,
    maxHeight: '86%',
    ...shadows.sheet,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: palette.outlineVariant,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  dateTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  phaseSub: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  todayBadge: {
    backgroundColor: palette.primaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  todayText: {
    ...typography.labelSm,
    color: palette.onPrimaryFixedVariant,
  },
  closeBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: spacing.md,
    paddingBottom: 16,
  },
  periodActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  periodActionBtn: {
    flex: 1,
    minWidth: 140,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  periodActionText: {
    ...typography.labelMd,
    color: palette.onSurface,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    ...typography.labelMd,
    color: palette.onSurfaceVariant,
  },
  flowRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  flowPill: {
    flex: 1,
    minWidth: 88,
    minHeight: 48,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: palette.outline,
    backgroundColor: palette.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  flowPillSelected: {
    backgroundColor: palette.primaryContainer,
    borderColor: palette.primaryContainer,
  },
  flowText: {
    ...typography.labelMd,
    color: palette.onSurface,
  },
  flowTextSelected: {
    color: palette.onPrimaryContainer,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  symptomChip: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: palette.outline,
    backgroundColor: palette.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symptomChipSelected: {
    backgroundColor: palette.secondaryFixed,
    borderColor: palette.coralRing,
  },
  symptomText: {
    ...typography.labelMd,
    color: palette.onSurface,
  },
  symptomTextSelected: {
    color: palette.onSecondaryFixedVariant,
  },
  moodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  moodBtn: {
    flexGrow: 1,
    minWidth: '18%',
    minHeight: 62,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1,
    borderColor: palette.outline,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 4,
  },
  moodBtnSelected: {
    backgroundColor: palette.primaryFixed,
    borderWidth: 1.5,
    borderColor: palette.primary,
  },
  moodEmoji: {
    fontSize: 20,
  },
  moodLabel: {
    ...typography.labelSm,
    color: palette.onSurfaceVariant,
    textAlign: 'center',
  },
  moodLabelSelected: {
    color: palette.onPrimaryFixedVariant,
  },
  notesInput: {
    minHeight: 56,
    borderRadius: radii.default,
    backgroundColor: palette.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: palette.outline,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...typography.bodyMd,
    color: palette.onSurface,
  },
  notesInputFocused: {
    borderWidth: 2,
    borderColor: palette.focusRing,
  },
  purposeText: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    lineHeight: 18,
  },
});
