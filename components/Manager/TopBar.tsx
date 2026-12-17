import { MobileMenuButton } from "@/components/shared/PortalSidebarContext";

type Props = {
  title: string;
};

export default function TopBar({ title }: Props) {
  return (
    <header className="flex min-h-[72px] items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <MobileMenuButton />
        <h2 className="truncate text-lg font-semibold text-gray-900">{title}</h2>
      </div>
      <span className="shrink-0 text-xs sm:text-sm text-gray-500">Project Manager</span>
    </header>
  );
}