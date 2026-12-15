export function npr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.001;
  return `${sign}NPR ${abs.toLocaleString("en-IN", {
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })}`;
}

export const formatNPR = npr;

export function nprCompact(amount: number): string {
  const abs = Math.abs(amount);
  const formatUnit = (value: number, suffix: string) => {
    const rounded = value >= 10 ? Math.round(value) : Number(value.toFixed(1));
    return `NPR ${rounded}${suffix}`;
  };

  if (abs >= 10_000_000) {
    return formatUnit(amount / 10_000_000, "Cr");
  }
  if (abs >= 100_000) {
    return formatUnit(amount / 100_000, "L");
  }
  return npr(amount);
}

export function pct(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export function timeAgo(date: Date, now: Date = new Date()): string {
  const diffSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
  if (diffSeconds < 60) return "just now";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} min ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths} ${diffMonths === 1 ? "month" : "months"} ago`;

  const diffYears = Math.floor(diffMonths / 12);
  return `${diffYears} ${diffYears === 1 ? "year" : "years"} ago`;
}
