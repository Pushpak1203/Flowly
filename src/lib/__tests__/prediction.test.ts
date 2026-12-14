import {
  DEFAULT_CYCLE_LENGTH,
  DEFAULT_PERIOD_LENGTH,
  PeriodRecord,
  predictNextCycle,
} from '../prediction';

describe('predictNextCycle', () => {
  it('handles missing data (no periods logged)', () => {
    const res = predictNextCycle([]);
    expect(res.averageCycleLength).toBe(DEFAULT_CYCLE_LENGTH);
    expect(res.averagePeriodLength).toBe(DEFAULT_PERIOD_LENGTH);
    expect(res.expectedStartDate).toBeNull();
    expect(res.windowStartDate).toBeNull();
    expect(res.windowEndDate).toBeNull();
    expect(res.confidence).toBe('Low');
    expect(res.completedCyclesCount).toBe(0);
    expect(res.isIrregular).toBe(false);
  });

  it('handles a single period record (zero completed cycles)', () => {
    const periods: PeriodRecord[] = [{ id: '1', startDate: '2026-03-01' }];
    const res = predictNextCycle(periods, 29, 5);
    expect(res.averageCycleLength).toBe(29);
    expect(res.expectedStartDate).toBe('2026-03-30');
    expect(res.windowStartDate).toBe('2026-03-27');
    expect(res.windowEndDate).toBe('2026-04-02');
    expect(res.confidence).toBe('Low');
    expect(res.completedCyclesCount).toBe(0);
  });

  it('predicts regular cycles with high confidence and recency weighting', () => {
    // Completed cycle lengths: 28, 29, 28, 28
    const periods: PeriodRecord[] = [
      { id: '1', startDate: '2026-01-01', endDate: '2026-01-05' },
      { id: '2', startDate: '2026-01-29', endDate: '2026-02-02' }, // 28
      { id: '3', startDate: '2026-02-27', endDate: '2026-03-03' }, // 29
      { id: '4', startDate: '2026-03-27', endDate: '2026-03-31' }, // 28
      { id: '5', startDate: '2026-04-24', endDate: '2026-04-28' }, // 28
    ];
    const res = predictNextCycle(periods);
    expect(res.completedCyclesCount).toBe(4);
    expect(res.averageCycleLength).toBe(28);
    expect(res.averagePeriodLength).toBe(5);
    expect(res.confidence).toBe('High');
    expect(res.isIrregular).toBe(false);
    expect(res.expectedStartDate).toBe('2026-05-22');
    expect(res.windowHalfWidth).toBe(1);
    expect(res.windowStartDate).toBe('2026-05-21');
    expect(res.windowEndDate).toBe('2026-05-23');
  });

  it('weights recent cycles more heavily than older cycles', () => {
    // Cycle lengths: 26, 26, 32, 32 -> unweighted=29, weighted=(26*1+26*2+32*3+32*4)/10=30.2 -> 30
    const periods: PeriodRecord[] = [
      { id: '1', startDate: '2026-01-01' },
      { id: '2', startDate: '2026-01-27' }, // 26
      { id: '3', startDate: '2026-02-22' }, // 26
      { id: '4', startDate: '2026-03-26' }, // 32
      { id: '5', startDate: '2026-04-27' }, // 32
    ];
    const res = predictNextCycle(periods);
    expect(res.averageCycleLength).toBe(30);
    expect(res.confidence).toBe('Medium');
  });

  it('detects irregular cycles when SD > 4 or outside 21-35 days', () => {
    // Cycle lengths: 19 (<21), 38 (>35), 25 -> highly irregular
    const periods: PeriodRecord[] = [
      { id: '1', startDate: '2026-01-01' },
      { id: '2', startDate: '2026-01-20' }, // 19
      { id: '3', startDate: '2026-02-27' }, // 38
      { id: '4', startDate: '2026-03-24' }, // 25
    ];
    const res = predictNextCycle(periods);
    expect(res.isIrregular).toBe(true);
    expect(res.confidence).toBe('Low');
    expect(res.irregularityReason).toContain('consider consulting a doctor');
    expect(res.standardDeviation).toBeGreaterThan(4);
  });

  it('flags skipped period gaps (> 90 days) without corrupting average', () => {
    const periods: PeriodRecord[] = [
      { id: '1', startDate: '2026-01-01' },
      { id: '2', startDate: '2026-01-29' }, // 28
      { id: '3', startDate: '2026-06-15' }, // 137 days gap (skipped)
    ];
    const res = predictNextCycle(periods);
    expect(res.hasSkippedPeriodGap).toBe(true);
    expect(res.isIrregular).toBe(true);
    expect(res.averageCycleLength).toBe(28);
  });
});
