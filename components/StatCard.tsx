type Props = {
  label: string;
  value: string;
  note?: string;
};

export default function StatCard({ label, value, note }: Props) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-5">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-3xl font-bold text-gray-900">{value}</span>
      {note && <span className="text-sm text-gray-500">{note}</span>}
    </div>
  );
}