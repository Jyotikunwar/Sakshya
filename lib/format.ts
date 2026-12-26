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

const HIDDEN_AUDIT_KEYS = new Set([
  "projectId",
  "activityId",
  "targetId",
  "donorId",
  "userId",
  "organizationId",
  "recordId",
]);

const AUDIT_KEY_LABELS: Record<string, string> = {
  code: "Code",
  groupCode: "Code",
  projectCode: "Project",
  projectName: "Project",
  activityCode: "Activity",
  activityTitle: "Activity",
  title: "Title",
  name: "Name",
  fullName: "Name",
  description: "Details",
  reason: "Reason",
  note: "Note",
  decisionNotes: "Decision",
  amount: "Amount",
  previousBudget: "Previous Budget",
  newBudget: "New Budget",
  category: "Category",
  method: "Method",
  role: "Role",
  status: "Status",
  phone: "Phone",
  department: "Department",
  resubmittedFromCode: "Resubmitted From",
  overspendAcknowledged: "Overrun Acknowledged",
};

function formatAuditValue(key: string, val: unknown): string {
  if (val === null || val === undefined || val === "") return "";
  if (typeof val === "number") {
    if (
      key.toLowerCase().includes("amount") ||
      key.toLowerCase().includes("budget")
    ) {
      return npr(val);
    }
    return val.toLocaleString("en-IN");
  }
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (Array.isArray(val)) return `${val.length} item(s)`;
  if (typeof val === "object") return "Updated details";
  return String(val);
}

export function parseAuditEntries(
  details: string | null | undefined
): { label: string; value: string }[] {
  const raw = String(details ?? "").trim();
  if (!raw) return [];
  if (!raw.startsWith("{") && !raw.startsWith("[")) {
    return [{ label: "Summary", value: raw }];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return [{ label: "Summary", value: raw }];
    }
    const entries: { label: string; value: string }[] = [];
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (HIDDEN_AUDIT_KEYS.has(k)) continue;
      const formatted = formatAuditValue(k, v);
      if (!formatted) continue;
      const label =
        AUDIT_KEY_LABELS[k] ??
        k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
      entries.push({ label, value: formatted });
    }
    return entries;
  } catch {
    return [{ label: "Summary", value: raw }];
  }
}

export function formatAuditDetails(
  action: string,
  details: string | null | undefined
): string {
  const entries = parseAuditEntries(details);
  if (entries.length === 0) return action.replaceAll("_", " ");
  if (entries.length === 1 && entries[0].label === "Summary") {
    return entries[0].value;
  }
  const byLabel = new Map(entries.map((e) => [e.label, e.value]));
  const title = byLabel.get("Title") || byLabel.get("Name") || byLabel.get("Code");
  const desc =
    byLabel.get("Details") ||
    byLabel.get("Reason") ||
    byLabel.get("Note") ||
    byLabel.get("Amount");
  if (title && desc && title !== desc) return `${title} — ${desc}`;
  return entries
    .slice(0, 3)
    .map((e) => `${e.label}: ${e.value}`)
    .join(" · ");
}
