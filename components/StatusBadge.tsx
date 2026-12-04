type Status = "on-track" | "at-risk" | "delayed";

const config: Record<Status, { label: string; style: string }> = {
  "on-track": { label: "On Track", style: "bg-green-100 text-green-700" },
  "at-risk": { label: "At Risk", style: "bg-amber-100 text-amber-700" },
  delayed: { label: "Delayed", style: "bg-red-100 text-red-700" },
};

export default function StatusBadge({ status }: { status: Status }) {
  const { label, style } = config[status];
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${style}`}>
      {label}
    </span>
  );
}