import { getPhaseForDate } from '../phase';
import { PeriodRecord } from '../prediction';

describe('getPhaseForDate', () => {
  const periods: PeriodRecord[] = [
    { id: '1', startDate: '2026-03-01', endDate: '2026-03-05' },
  ];

  it('identifies menstrual phase during logged period days', () => {
    const day1 = getPhaseForDate('2026-03-01', periods, 28, 5);
    expect(day1.phase).toBe('menstrual');
    expect(day1.cycleDay).toBe(1);
    expect(day1.isPeriodDay).toBe(true);

    const day5 = getPhaseForDate('2026-03-05', periods, 28, 5);
    expect(day5.phase).toBe('menstrual');
    expect(day5.cycleDay).toBe(5);
    expect(day5.isPeriodDay).toBe(true);
  });

  it('identifies follicular, ovulation, and luteal phases across a 28-day cycle', () => {
    const day8 = getPhaseForDate('2026-03-08', periods, 28, 5);
    expect(day8.phase).toBe('follicular');
    expect(day8.cycleDay).toBe(8);

    // For 28-day cycle, ovulationDay = 14 -> window 13..15
    const day14 = getPhaseForDate('2026-03-14', periods, 28, 5);
    expect(day14.phase).toBe('ovulation');
    expect(day14.isOvulationDay).toBe(true);
    expect(day14.isFertileDay).toBe(true);

    const day24 = getPhaseForDate('2026-03-24', periods, 28, 5);
    expect(day24.phase).toBe('luteal');
    expect(day24.cycleDay).toBe(24);
  });

  it('handles future dates gracefully by wrapping across projected cycles', () => {
    // 28 days after 2026-03-01 is 2026-03-29 (projected day 1 of next cycle)
    const futureDay1 = getPhaseForDate('2026-03-29', periods, 28, 5);
    expect(futureDay1.cycleDay).toBe(1);
    expect(futureDay1.phase).toBe('menstrual');
  });

  it('handles missing period data safely', () => {
    const emptyRes = getPhaseForDate('2026-03-14', [], 28, 5);
    expect(emptyRes.cycleDay).toBe(1);
    expect(emptyRes.phase).toBe('follicular');
    expect(emptyRes.isPeriodDay).toBe(false);
  });
});
