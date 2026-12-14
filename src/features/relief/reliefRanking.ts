import { CyclePhase } from '../../theme/tokens';
import { PeriodRecord, sortPeriodsAscending } from '../../lib/prediction';
import { DailyLog } from '../../lib/storage';
import reliefContent from '../../content/relief.json';

export interface ReliefPractice {
  id: string;
  title: string;
  category: 'yoga' | 'heat' | 'breathing';
  durationLabel: string;
  durationSeconds: number;
  tagLabel: string;
  minPain: number;
  maxPain: number;
  idealPhases: CyclePhase[];
  illustration: 'yoga' | 'heat' | 'breathing' | 'soundscape';
  summary: string;
  steps: string[];
}

export function getRankedReliefPractices(
  painLevel: number,
  phase: CyclePhase
): ReliefPractice[] {
  const practices = reliefContent.practices as ReliefPractice[];
  return [...practices].sort((a, b) => {
    const score = (item: ReliefPractice) => {
      let s = 0;
      if (painLevel >= item.minPain && painLevel <= item.maxPain) s += 4;
      if (item.idealPhases.includes(phase)) s += 2;
      // At higher pain (>= 6), prioritize heat and breathing over active stretching
      if (painLevel >= 6 && (item.category === 'heat' || item.category === 'breathing')) {
        s += 3;
      }
      if (painLevel <= 3 && item.category === 'yoga') {
        s += 2;
      }
      return s;
    };
    return score(b) - score(a);
  });
}

export function getPainStatusLabel(painLevel: number): string {
  if (painLevel <= 3) return 'Mild & manageable';
  if (painLevel <= 6) return 'Moderate discomfort';
  if (painLevel <= 8) return 'Strong cramps — rest up';
  return 'Severe pain — be gentle';
}

/**
 * Flags a doctor-consultation banner when current pain >= 8 OR when high pain (>= 8)
 * has been logged across 3+ consecutive recorded cycles.
 */
export function shouldEmphasizeDoctorBanner(
  currentPain: number,
  dailyLogs: Record<string, DailyLog>,
  periods: PeriodRecord[]
): { emphasized: boolean; reason: string | null } {
  if (currentPain >= 8) {
    return {
      emphasized: true,
      reason:
        'Pain rated 8 or higher can be tough to manage alone. Consider consulting a doctor.',
    };
  }

  const sorted = sortPeriodsAscending(periods);
  if (sorted.length < 3) {
    return { emphasized: false, reason: null };
  }

  // Check if each of the last 3 cycles had at least one log with pain >= 8
  const logEntries = Object.values(dailyLogs);
  let consecutiveHighCycles = 0;

  for (let i = sorted.length - 1; i >= 0; i--) {
    const start = sorted[i].startDate;
    const end = sorted[i + 1]?.startDate ?? '9999-12-31';
    const hasHighPain = logEntries.some(
      (log) =>
        log.date >= start &&
        log.date < end &&
        typeof log.painLevel === 'number' &&
        log.painLevel >= 8
    );
    if (hasHighPain) {
      consecutiveHighCycles += 1;
      if (consecutiveHighCycles >= 3) {
        return {
          emphasized: true,
          reason:
            'High pain has been logged across 3 consecutive cycles. Consider consulting a doctor.',
        };
      }
    } else {
      break;
    }
  }

  return { emphasized: false, reason: null };
}
