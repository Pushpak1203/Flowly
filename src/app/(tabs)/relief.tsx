import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { FocusablePressable } from '../../components/FocusablePressable';
import { BotanicalIllustration } from '../../components/Illustrations';
import { MedicalDisclaimerBanner } from '../../components/MedicalDisclaimerBanner';
import { RoseSlider } from '../../components/RoseSlider';
import { TopBar } from '../../components/TopBar';
import { BreathingExerciseModal } from '../../features/relief/BreathingExerciseModal';
import { PracticeDetailModal } from '../../features/relief/PracticeDetailModal';
import {
  ReliefPractice,
  getPainStatusLabel,
  getRankedReliefPractices,
  shouldEmphasizeDoctorBanner,
} from '../../features/relief/reliefRanking';
import { useFlowlyStore } from '../../lib/store';
import { useModalFocus } from '../../lib/useModalFocus';
import { usePhase } from '../../lib/usePhase';
import reliefContent from '../../content/relief.json';
import { palette, radii, shadows, spacing, typography } from '../../theme/tokens';

const AUDIO_SOURCE = require('../../../assets/audio/warm-rain-chimes.wav');

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = String(safe % 60).padStart(2, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

export default function ReliefScreen() {
  const { today, phase, cycleDay, accent } = usePhase();
  const periods = useFlowlyStore((s) => s.periods);
  const dailyLogs = useFlowlyStore((s) => s.dailyLogs);
  const setPainLevel = useFlowlyStore((s) => s.setPainLevel);

  const savedPain = dailyLogs[today]?.painLevel;
  const pain = typeof savedPain === 'number' ? savedPain : 4;
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [activePractice, setActivePractice] = useState<ReliefPractice | null>(null);
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const practiceTriggerRef = useRef<any>(null);
  const doctorBannerRef = useRef<any>(null);
  const doctorModalTitleRef = useModalFocus(doctorModalOpen, doctorBannerRef);
  const anyOverlayOpen = breathingOpen || Boolean(activePractice) || doctorModalOpen;

  const player = useAudioPlayer(AUDIO_SOURCE);
  const audioStatus = useAudioPlayerStatus(player);

  useEffect(() => {
    if (audioStatus.didJustFinish) {
      player.seekTo(0);
      player.play();
    }
  }, [audioStatus.didJustFinish, player]);

  const rankedPractices = useMemo(
    () => getRankedReliefPractices(pain, phase),
    [pain, phase]
  );

  const doctorBanner = useMemo(
    () => shouldEmphasizeDoctorBanner(pain, dailyLogs, periods),
    [pain, dailyLogs, periods]
  );

  const handlePainChange = (val: number) => {
    setPainLevel(today, val);
  };

  const toggleAudio = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (audioStatus.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  const durationSec = audioStatus.duration > 0 ? audioStatus.duration : 12;
  const currentSec = audioStatus.currentTime ?? 0;
  const progressPct = Math.min(100, Math.max(0, (currentSec / durationSec) * 100));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View
        style={{ flex: 1 }}
        importantForAccessibility={anyOverlayOpen ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={anyOverlayOpen}
      >
        <TopBar centered accentColor={accent.accentDeep} />

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
        {/* Warm Calming Header */}
        <View style={styles.headerBlock}>
          <View style={[styles.dayBadge, { backgroundColor: accent.tint }]}>
            <Text
              style={[
                styles.dayBadgeText,
                { color: accent.onTint, fontFamily: typography.fontFamily.semiBold },
              ]}
            >
              Cycle Day {cycleDay} • Gentle Care
            </Text>
          </View>
          <Text
            accessibilityRole="header"
            style={[styles.title, { fontFamily: typography.fontFamily.bold }]}
          >
            Pain &amp; Cramp Relief
          </Text>
          <Text style={[styles.subtitle, { fontFamily: typography.fontFamily.regular }]}>
            Take a slow breath. Practices below automatically reorder for your pain level and cycle phase.
          </Text>
        </View>

        {/* Interactive Pain Slider Card */}
        <View style={styles.card}>
          <View style={styles.painTop}>
            <Text
              accessibilityRole="header"
              style={[styles.cardHeading, { fontFamily: typography.fontFamily.semiBold }]}
            >
              How bad is the pain?
            </Text>
            <View style={styles.painBadge}>
              <Text style={[styles.painBadgeVal, { fontFamily: typography.fontFamily.bold }]}>
                {pain}
              </Text>
              <Text style={[styles.painBadgeMax, { fontFamily: typography.fontFamily.regular }]}>
                / 10
              </Text>
            </View>
          </View>

          <RoseSlider value={pain} onChange={handlePainChange} />

          <View style={styles.painLabelsRow}>
            <Text style={[styles.scaleText, { fontFamily: typography.fontFamily.semiBold }]}>
              1 • Mild
            </Text>
            <Text style={[styles.painStatus, { fontFamily: typography.fontFamily.bold }]}>
              {getPainStatusLabel(pain)}
            </Text>
            <Text style={[styles.scaleText, { fontFamily: typography.fontFamily.semiBold }]}>
              10 • Severe
            </Text>
          </View>
          <Text style={[styles.purposeText, { fontFamily: typography.fontFamily.regular }]}>
            Purpose: Stored encrypted on your device to reorder relaxation practices and detect sustained high-pain cycles.
          </Text>
        </View>

        {/* Recommended Relief Cards */}
        <View style={styles.sectionHeader}>
          <Text
            accessibilityRole="header"
            style={[styles.cardHeading, { fontFamily: typography.fontFamily.semiBold }]}
          >
            Recommended for you
          </Text>
          <Text style={[styles.countText, { fontFamily: typography.fontFamily.semiBold }]}>
            {rankedPractices.length} practices
          </Text>
        </View>

        <View style={styles.cardsStack}>
          {rankedPractices.map((item) => (
            <FocusablePressable
              key={item.id}
              ref={(node: any) => {
                if (item.category === 'breathing' && breathingOpen) {
                  practiceTriggerRef.current = node;
                } else if (activePractice?.id === item.id) {
                  practiceTriggerRef.current = node;
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${item.durationLabel}, ${item.tagLabel}`}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                if (item.category === 'breathing') {
                  setBreathingOpen(true);
                } else {
                  setActivePractice(item);
                }
              }}
              style={({ pressed }) => [
                styles.practiceCard,
                pressed && styles.cardPressed,
              ]}
            >
              <BotanicalIllustration kind={item.illustration} width={76} height={76} />
              <View style={styles.practiceBody}>
                <View style={styles.tagsRow}>
                  <View style={styles.tagSage}>
                    <Text style={[styles.tagSageText, { fontFamily: typography.fontFamily.semiBold }]}>
                      {item.durationLabel}
                    </Text>
                  </View>
                  <View style={styles.tagPeach}>
                    <Text style={[styles.tagPeachText, { fontFamily: typography.fontFamily.semiBold }]}>
                      {item.tagLabel}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.practiceTitle, { fontFamily: typography.fontFamily.semiBold }]}>
                  {item.title}
                </Text>
              </View>
              <View
                style={styles.arrowCircle}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
              >
                <MaterialIcons name="arrow-forward" size={20} color={palette.primary} />
              </View>
            </FocusablePressable>
          ))}
        </View>

        {/* Relaxation Audio Player Card */}
        <View style={styles.audioCard}>
          <View style={styles.audioTop}>
            <View style={styles.audioLeft}>
              <BotanicalIllustration kind="soundscape" width={56} height={56} />
              <View style={styles.audioMeta}>
                <Text style={[styles.audioSub, { fontFamily: typography.fontFamily.semiBold }]}>
                  {reliefContent.audioTrack.subtitle}
                </Text>
                <Text
                  accessibilityRole="header"
                  style={[styles.audioTitle, { fontFamily: typography.fontFamily.bold }]}
                >
                  {reliefContent.audioTrack.title}
                </Text>
              </View>
            </View>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel={
                audioStatus.playing
                  ? 'Pause relaxation audio'
                  : 'Play Warm Rain and Soft Chimes relaxation audio'
              }
              onPress={toggleAudio}
              style={({ pressed }) => [
                styles.playBtn,
                pressed && styles.cardPressed,
              ]}
            >
              <MaterialIcons
                name={audioStatus.playing ? 'pause' : 'play-arrow'}
                size={26}
                color={palette.onPrimary}
                importantForAccessibility="no-hide-descendants"
              />
            </FocusablePressable>
          </View>

          <View style={styles.audioProgressWrap}>
            <View
              style={styles.audioTrackBar}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Relaxation audio playback progress"
              accessibilityValue={{
                min: 0,
                max: Math.round(durationSec),
                now: Math.round(currentSec),
              }}
            >
              <View
                style={[styles.audioFill, { width: `${progressPct}%` }]}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
              />
            </View>
            <View style={styles.audioTimesRow}>
              <Text style={[styles.timeText, { fontFamily: typography.fontFamily.semiBold }]}>
                {formatSeconds(currentSec)}
              </Text>
              <Text style={[styles.timeText, { fontFamily: typography.fontFamily.semiBold }]}>
                {formatSeconds(durationSec)} loop
              </Text>
            </View>
            <Text style={[styles.audioDisclaimer, { fontFamily: typography.fontFamily.regular }]}>
              {reliefContent.audioDisclaimer}
            </Text>
          </View>
        </View>

        {/* Caring Medical Banner (Static Red-Flag Guidance) */}
        <FocusablePressable
          ref={doctorBannerRef}
          accessibilityRole="button"
          accessibilityLabel="When to see a doctor for period pain"
          onPress={() => setDoctorModalOpen(true)}
          style={[
            styles.doctorBanner,
            doctorBanner.emphasized && styles.doctorBannerEmphasized,
          ]}
        >
          <View
            style={[
              styles.doctorIconCircle,
              doctorBanner.emphasized && { backgroundColor: palette.primary },
            ]}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            <MaterialIcons
              name="favorite"
              size={22}
              color={doctorBanner.emphasized ? palette.onPrimary : palette.primary}
            />
          </View>
          <View style={styles.doctorTextCol}>
            <Text style={[styles.doctorTitle, { fontFamily: typography.fontFamily.bold }]}>
              {doctorBanner.emphasized
                ? 'Consider seeing a doctor'
                : 'When to see a doctor'}
            </Text>
            <Text style={[styles.doctorLink, { fontFamily: typography.fontFamily.semiBold }]}>
              {doctorBanner.reason ??
                'Consult a doctor for severe pain, very heavy bleeding, unexpected missed periods, or pain disrupting daily life.'}
            </Text>
          </View>
        </FocusablePressable>

        <MedicalDisclaimerBanner />
        </ScrollView>
      </View>

      <BreathingExerciseModal
        visible={breathingOpen}
        onClose={() => setBreathingOpen(false)}
        returnFocusRef={practiceTriggerRef}
      />

      <PracticeDetailModal
        practice={activePractice}
        onClose={() => setActivePractice(null)}
        returnFocusRef={practiceTriggerRef}
      />

      <Modal
        visible={doctorModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDoctorModalOpen(false)}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Close guidance dialog"
            onPress={() => setDoctorModalOpen(false)}
          />
          <View style={styles.modalCard}>
            <Text
              ref={doctorModalTitleRef}
              accessibilityRole="header"
              style={[styles.modalTitle, { fontFamily: typography.fontFamily.bold }]}
            >
              When to check in with a doctor
            </Text>
            <Text style={[styles.modalBody, { fontFamily: typography.fontFamily.regular }]}>
              {reliefContent.medicalNote}
            </Text>
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel="Close guidance"
              onPress={() => setDoctorModalOpen(false)}
              style={styles.modalBtn}
            >
              <Text style={[styles.modalBtnText, { fontFamily: typography.fontFamily.bold }]}>
                Got it
              </Text>
            </FocusablePressable>
          </View>
        </View>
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
    gap: spacing.md,
  },
  headerBlock: {
    gap: 6,
  },
  dayBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  dayBadgeText: {
    ...typography.labelMd,
  },
  title: {
    ...typography.displayLgMobile,
    color: palette.onSurface,
  },
  subtitle: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 12,
    ...shadows.card,
  },
  painTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardHeading: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  painBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    backgroundColor: palette.primaryFixed,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  painBadgeVal: {
    ...typography.labelLg,
    color: palette.onPrimaryFixedVariant,
  },
  painBadgeMax: {
    ...typography.bodySm,
    color: palette.onPrimaryFixedVariant,
  },
  painLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scaleText: {
    ...typography.labelSm,
    color: palette.onSurfaceVariant,
  },
  painStatus: {
    ...typography.labelMd,
    color: palette.primary,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  countText: {
    ...typography.labelSm,
    color: palette.onSurfaceVariant,
  },
  cardsStack: {
    gap: 12,
  },
  practiceCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    ...shadows.card,
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
  },
  practiceBody: {
    flex: 1,
    gap: 6,
  },
  tagsRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  tagSage: {
    backgroundColor: palette.tertiaryFixed,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  tagSageText: {
    ...typography.labelSm,
    color: palette.onTertiaryFixedVariant,
  },
  tagPeach: {
    backgroundColor: palette.secondaryFixed,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  tagPeachText: {
    ...typography.labelSm,
    color: palette.onSecondaryFixedVariant,
  },
  practiceTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  arrowCircle: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 14,
    ...shadows.card,
  },
  audioTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  audioLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  audioMeta: {
    flex: 1,
    gap: 2,
  },
  audioSub: {
    ...typography.labelSm,
    color: palette.primary,
  },
  audioTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  playBtn: {
    width: 50,
    height: 50,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.soft,
  },
  audioProgressWrap: {
    gap: 6,
  },
  audioTrackBar: {
    height: 8,
    borderRadius: radii.full,
    backgroundColor: palette.surfaceContainerHigh,
    overflow: 'hidden',
  },
  audioFill: {
    height: '100%',
    borderRadius: radii.full,
    backgroundColor: palette.primaryContainer,
  },
  audioTimesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    ...typography.labelSm,
    color: palette.onSurfaceVariant,
  },
  audioDisclaimer: {
    ...typography.bodySm,
    color: palette.mutedText,
  },
  doctorBanner: {
    backgroundColor: palette.surfaceContainerLow,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: palette.outline,
  },
  doctorBannerEmphasized: {
    backgroundColor: palette.primaryFixed,
    borderColor: palette.primary,
  },
  doctorIconCircle: {
    width: 48,
    height: 48,
    borderRadius: radii.full,
    backgroundColor: palette.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doctorTextCol: {
    flex: 1,
    gap: 2,
  },
  doctorTitle: {
    ...typography.bodyMd,
    color: palette.onSurface,
  },
  doctorLink: {
    ...typography.labelMd,
    color: palette.primary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: palette.backdrop,
    justifyContent: 'center',
    padding: spacing.margin,
  },
  modalCard: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 14,
    ...shadows.card,
  },
  modalTitle: {
    ...typography.headlineSm,
    color: palette.onSurface,
  },
  modalBody: {
    ...typography.bodyMd,
    color: palette.onSurfaceVariant,
  },
  modalBtn: {
    minHeight: 48,
    borderRadius: radii.full,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: {
    ...typography.labelLg,
    color: palette.onPrimary,
  },
  purposeText: {
    ...typography.bodySm,
    color: palette.onSurfaceVariant,
    lineHeight: 18,
  },
});
