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

export function getGreetingByTime(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
