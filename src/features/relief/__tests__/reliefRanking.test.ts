import {
  getRankedReliefPractices,
  shouldEmphasizeDoctorBanner,
} from '../reliefRanking';
import { PeriodRecord } from '../../../lib/prediction';
import { DailyLog } from '../../../lib/storage';

describe('reliefRanking', () => {
  it('prioritizes heat and breathing when pain is high', () => {
    const ranked = getRankedReliefPractices(8, 'menstrual');
    expect(ranked[0].category === 'heat' || ranked[0].category === 'breathing').toBe(
      true
    );
  });

  it('emphasizes doctor banner when current pain >= 8', () => {
    const res = shouldEmphasizeDoctorBanner(8, {}, []);
    expect(res.emphasized).toBe(true);
    expect(res.reason).toContain('doctor');
  });

  it('emphasizes doctor banner when high pain is logged across 3 consecutive cycles', () => {
    const periods: PeriodRecord[] = [
      { id: '1', startDate: '2026-01-01' },
      { id: '2', startDate: '2026-01-29' },
      { id: '3', startDate: '2026-02-26' },
    ];
    const logs: Record<string, DailyLog> = {
      '2026-01-02': { date: '2026-01-02', symptoms: [], painLevel: 8 },
      '2026-01-30': { date: '2026-01-30', symptoms: [], painLevel: 9 },
      '2026-02-27': { date: '2026-02-27', symptoms: [], painLevel: 8 },
    };
    const res = shouldEmphasizeDoctorBanner(3, logs, periods);
    expect(res.emphasized).toBe(true);
    expect(res.reason).toContain('3 consecutive cycles');
  });

  it('does not emphasize doctor banner for mild pain without consecutive high cycles', () => {
    const res = shouldEmphasizeDoctorBanner(4, {}, []);
    expect(res.emphasized).toBe(false);
  });
});
