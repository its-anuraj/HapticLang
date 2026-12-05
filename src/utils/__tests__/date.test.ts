import { getGreetingByTime, getMsUntilNextGreetingBoundary } from '@/utils/date';

function localTime(year: number, monthIndex: number, day: number, hour: number, minute: number, second = 0): Date {
  return new Date(year, monthIndex, day, hour, minute, second, 0);
}

describe('getGreetingByTime (Local Device Time)', () => {
  it('returns the exact required greetings across all day/night boundary timestamps', () => {
    // 12:00 AM - 4:59 AM -> Welcome back
    expect(getGreetingByTime(localTime(2026, 11, 5, 0, 0, 0))).toBe('Welcome back');
    expect(getGreetingByTime(localTime(2026, 11, 5, 2, 0, 0))).toBe('Welcome back');
    expect(getGreetingByTime(localTime(2026, 11, 5, 4, 59, 59))).toBe('Welcome back');

    // 5:00 AM - 11:59 AM -> Good morning
    expect(getGreetingByTime(localTime(2026, 11, 5, 5, 0, 0))).toBe('Good morning');
    expect(getGreetingByTime(localTime(2026, 11, 5, 9, 0, 0))).toBe('Good morning');
    expect(getGreetingByTime(localTime(2026, 11, 5, 11, 59, 59))).toBe('Good morning');

    // 12:00 PM - 4:59 PM -> Good afternoon
    expect(getGreetingByTime(localTime(2026, 11, 5, 12, 0, 0))).toBe('Good afternoon');
    expect(getGreetingByTime(localTime(2026, 11, 5, 13, 0, 0))).toBe('Good afternoon');
    expect(getGreetingByTime(localTime(2026, 11, 5, 16, 59, 59))).toBe('Good afternoon');

    // 5:00 PM - 11:59 PM -> Good evening
    expect(getGreetingByTime(localTime(2026, 11, 5, 17, 0, 0))).toBe('Good evening');
    expect(getGreetingByTime(localTime(2026, 11, 5, 18, 0, 0))).toBe('Good evening');
    expect(getGreetingByTime(localTime(2026, 11, 5, 22, 0, 0))).toBe('Good evening');
    expect(getGreetingByTime(localTime(2026, 11, 5, 23, 59, 59))).toBe('Good evening');

    // Next calendar day transition
    expect(getGreetingByTime(localTime(2026, 11, 6, 7, 0, 0))).toBe('Good morning');
  });

  it('never returns "Good night" for any local hour of the day', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const greeting = getGreetingByTime(localTime(2026, 11, 5, hour, 30));
      expect(greeting).not.toBe('Good night');
      expect(['Good morning', 'Good afternoon', 'Good evening', 'Welcome back']).toContain(greeting);
    }
  });

  it('computes accurate millisecond offsets to next local greeting boundary including midnight rollover', () => {
    const before5Am = localTime(2026, 11, 5, 4, 59, 30);
    expect(getMsUntilNextGreetingBoundary(before5Am)).toBe(30_050);

    const beforeNoon = localTime(2026, 11, 5, 11, 59, 0);
    expect(getMsUntilNextGreetingBoundary(beforeNoon)).toBe(60_050);

    const before5Pm = localTime(2026, 11, 5, 16, 59, 0);
    expect(getMsUntilNextGreetingBoundary(before5Pm)).toBe(60_050);

    const beforeMidnight = localTime(2026, 11, 5, 23, 59, 0);
    expect(getMsUntilNextGreetingBoundary(beforeMidnight)).toBe(60_050);
  });
});
