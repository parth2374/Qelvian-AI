// Always two decimals: $78.01, $0.00
export function formatMoney(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

// Whole dollars when exact ($50), otherwise two decimals ($6.33)
export function formatBudget(cents: number) {
  return cents % 100 === 0
    ? `$${cents / 100}`
    : `$${(cents / 100).toFixed(2)}`;
}

export function percentOf(part: number, total: number) {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export function monthName(month: string) {
  return new Date(`${month}-01T00:00:00Z`).toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
}

export function timeAgo(timestamp: number, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));

  if (seconds < 60) return "just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;

  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

// First day of next month, e.g. "Dec 1" for "2026-11".
export function nextMonthStart(month: string) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + 1);

  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// Costs are often fractions of a cent: show "<$0.01" instead of "$0.00".
export function formatCost(cents: number) {
  return cents > 0 && cents < 1 ? "<$0.01" : formatMoney(cents);
}

// 1234 -> "1.2k", 2500000 -> "2.5M"
export function formatTokens(count: number) {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}k`;

  return String(count);
}

// 45000 -> "45s", 125000 -> "2m 5s"
export function formatDuration(ms: number) {
  const seconds = Math.round(ms / 1000);

  if (seconds < 60) return `${seconds}s`;

  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}