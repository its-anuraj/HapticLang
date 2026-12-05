export function formatRelativeTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (targetDay === startOfToday) return `Today, ${timeStr}`;
  if (targetDay === startOfYesterday) return `Yesterday, ${timeStr}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
}

export function getDateGroupLabel(iso: string): 'Today' | 'Yesterday' | 'Earlier' {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Earlier';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  if (targetDay === startOfToday) return 'Today';
  if (targetDay === startOfYesterday) return 'Yesterday';
  return 'Earlier';
}

export type GreetingText = 'Good morning' | 'Good afternoon' | 'Good evening' | 'Welcome back';

/**
 * Returns a local-device-time greeting matching HapticLang time bands:
 * - 05:00 – 11:59 -> Good morning
 * - 12:00 – 16:59 -> Good afternoon
 * - 17:00 – 23:59 -> Good evening
 * - 00:00 – 04:59 -> Welcome back (never "Good night")
 */
export function getGreetingByTime(now: Date = new Date()): GreetingText {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17) return 'Good evening';
  return 'Welcome back';
}

/**
 * Returns milliseconds remaining until the next local-time greeting boundary
 * (00:00, 05:00, 12:00, or 17:00) so the UI refreshes cleanly across boundaries and dates.
 */
export function getMsUntilNextGreetingBoundary(now: Date = new Date()): number {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const hour = now.getHours();

  let nextBoundary: Date;
  if (hour < 5) {
    nextBoundary = new Date(year, month, day, 5, 0, 0, 50);
  } else if (hour < 12) {
    nextBoundary = new Date(year, month, day, 12, 0, 0, 50);
  } else if (hour < 17) {
    nextBoundary = new Date(year, month, day, 17, 0, 0, 50);
  } else {
    nextBoundary = new Date(year, month, day + 1, 0, 0, 0, 50);
  }

  return Math.max(500, nextBoundary.getTime() - now.getTime());
}
