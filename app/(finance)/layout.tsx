import FinanceSidebar from "@/components/Finance/Financesidebar";

export default function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <FinanceSidebar />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}