type Props = {
  title: string;
};

export default function TopBar({ title }: Props) {
  return (
    <header className="flex h-[72px] items-center justify-between border-b border-gray-200 bg-white px-6">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      <span className="text-sm text-gray-500">Project Manager</span>
    </header>
  );
}