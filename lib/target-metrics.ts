export type TargetDynamicStatus =
  | "Not Started"
  | "In Progress"
  | "Achieved"
  | "Delayed";

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function startOfUtcDay(d: Date = new Date()): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function computeTargetMetrics(params: {
  targetValue: number;
  verifiedActual: number;
  pendingActual?: number;
  deadline?: Date | null;
  dbStatus?: string;
  now?: Date;
}): {
  target: number;
  actual: number;
  remaining: number;
  pendingValue: number;
  achievementPct: number;
  cappedPct: number;
  isOverdue: boolean;
  status: TargetDynamicStatus;
} {
  const target = Math.max(0, Number(params.targetValue) || 0);
  const actual = Math.max(0, Number(params.verifiedActual) || 0);
  const pendingValue = Math.max(0, Number(params.pendingActual) || 0);
  const remaining = Math.max(target - actual, 0);
  const achievementPct = target > 0 ? round1((actual / target) * 100) : 0;
  const cappedPct = target > 0 ? Math.min(100, achievementPct) : 0;

  const todayStart = startOfUtcDay(params.now ?? new Date());
  const deadlineDay = params.deadline ? startOfUtcDay(params.deadline) : null;
  const isAchieved =
    params.dbStatus === "ACHIEVED" || (target > 0 && actual >= target);
  const isOverdue = !isAchieved && deadlineDay !== null && deadlineDay < todayStart;

  let status: TargetDynamicStatus;
  if (isAchieved) {
    status = "Achieved";
  } else if (isOverdue) {
    status = "Delayed";
  } else if (actual <= 0) {
    status = "Not Started";
  } else {
    status = "In Progress";
  }

  return {
    target,
    actual,
    remaining,
    pendingValue,
    achievementPct,
    cappedPct,
    isOverdue,
    status,
  };
}

export function computeProjectProgress(
  targets: ReadonlyArray<{
    weight: number;
    targetValue: number;
    verifiedActual: number;
  }>
): number {
  if (targets.length === 0) return 0;

  const ratios = targets.map((t) => {
    const target = Number(t.targetValue) || 0;
    const actual = Math.max(0, Number(t.verifiedActual) || 0);
    return target > 0 ? Math.min(actual / target, 1) : 0;
  });

  const totalWeight = targets.reduce((s, t) => s + (t.weight || 0), 0);
  if (totalWeight > 0) {
    const weighted = targets.reduce(
      (s, t, i) => s + (t.weight || 0) * ratios[i],
      0
    );
    return round1((weighted / totalWeight) * 100);
  }

  const avg = ratios.reduce((s, r) => s + r, 0) / ratios.length;
  return round1(avg * 100);
}
