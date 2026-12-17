"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileCheck2,
  FolderKanban,
  Landmark,
  Layers,
  Receipt,
  RotateCcw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";
import StatCard from "@/components/StatCard";
import { InlineTableSkeleton, PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import BudgetsTab from "@/components/Manager/Expenses/BudgetsTab";
import {
  ActivityBudgetModal,
  CorrectionModal,
  fmtDate,
  ProjectPlannedBudgetModal,
  RecordDetailModal,
  ReviewRecordModal,
} from "@/components/Manager/Expenses/ExpenseModals";
import {
  getExpensePageData,
  type ActivityBudgetInfo,
  type ExpensePageData,
  type ExpenseRecordsFilter,
  type ExpenseStatus,
  type ProjectInfo,
  type UnifiedExpenseRecord,
} from "@/app/actions/manager/expenses";
import { npr } from "@/lib/format";

type TabId = "expense-records" | "budgets";

const statusStyle: Record<ExpenseStatus, string> = {
  Pending: "border-amber-200 bg-amber-50 text-amber-800",
  Approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Rejected: "border-rose-200 bg-rose-50 text-rose-800",
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-600",
};

function ManagerExpensesContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawTab = searchParams.get("tab");
  const activeTab: TabId =
    rawTab === "budgets" ? "budgets" : "expense-records";

  const [data, setData] = useState<ExpensePageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );

  // Server-filtered Expense Records controls
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | ExpenseStatus>("All");
  const [kindFilter, setKindFilter] = useState<"ALL" | "DIRECT" | "SHARED">("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  // Active modals
  const [reviewRecord, setReviewRecord] = useState<UnifiedExpenseRecord | null>(null);
  const [detailRecord, setDetailRecord] = useState<UnifiedExpenseRecord | null>(null);
  const [correctionRecord, setCorrectionRecord] = useState<UnifiedExpenseRecord | null>(
    null
  );
  const [editProject, setEditProject] = useState<ProjectInfo | null>(null);
  const [editActivity, setEditActivity] = useState<{
    activity: ActivityBudgetInfo;
    project: ProjectInfo;
  } | null>(null);

  const loadData = useCallback(
    async (filterOverride?: Partial<ExpenseRecordsFilter>, initial = false) => {
      if (!initial) setRefreshing(true);
      try {
        const res = await getExpensePageData({
          search: filterOverride?.search ?? search,
          status: filterOverride?.status ?? statusFilter,
          kind: filterOverride?.kind ?? kindFilter,
          projectId: filterOverride?.projectId ?? projectFilter,
          page: filterOverride?.page ?? page,
          pageSize: 15,
        });
        if (!res.ok) {
          setLoadError(res.error);
          return;
        }
        setData(res.data);
        setLoadError("");
      } catch {
        setLoadError("Could not load this page. Please refresh.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, statusFilter, kindFilter, projectFilter, page]
  );

  useEffect(() => {
    let active = true;
    getExpensePageData({
      search,
      status: statusFilter,
      kind: kindFilter,
      projectId: projectFilter,
      page,
      pageSize: 15,
    })
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          setLoadError(res.error);
          setLoading(false);
          return;
        }
        setData(res.data);
        setLoadError("");
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load this page. Please refresh.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, statusFilter, kindFilter, projectFilter, page]);

  function switchTab(nextTab: TabId) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", nextTab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function handleActionSuccess(message: string) {
    setReviewRecord(null);
    setCorrectionRecord(null);
    setEditProject(null);
    setEditActivity(null);
    setToast({ type: "success", message });
    void loadData();
  }

  const summary = data?.summary ?? {
    totalPlannedBudget: 0,
    totalConfirmedFunding: 0,
    totalApprovedSpending: 0,
    totalApprovedDirect: 0,
    totalApprovedShared: 0,
    totalPendingSpending: 0,
    remainingConfirmedFunding: 0,
    pendingCount: 0,
  };
  const projects = data?.projects ?? [];
  const activities = data?.activities ?? [];
  const budgetHistory = data?.budgetHistory ?? [];
  const recordsPage = data?.recordsPage ?? {
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 15,
    totalPages: 1,
  };

  return (
    <>
      <ManagerTopBar
        title="Expenses & Budget Management"
        subtitle="Review direct & shared expenses, and manage project planned budgets and activity caps."
        searchPlaceholder="Search expense code, title, payee, or project..."
        onSearch={(q) => {
          setSearch(q);
          setPage(1);
        }}
        managerName={data?.currentUser.name}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8">
        {toast && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="cursor-pointer rounded-lg p-1 hover:bg-black/5"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {loading ? (
          <InlineTableSkeleton lines={5} />
        ) : loadError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-xs text-rose-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadData(undefined, true);
              }}
              className="cursor-pointer rounded-xl bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Option C 3-Number Summary + Remaining Confirmed Funding */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total Planned Budget"
                value={npr(summary.totalPlannedBudget)}
                note={`${projects.length} active projects`}
                icon={<Layers className="h-5 w-5" />}
                tone="blue"
              />
              <StatCard
                label="Confirmed Funding"
                value={npr(summary.totalConfirmedFunding)}
                note="Per-project donor-confirmed total"
                icon={<Landmark className="h-5 w-5" />}
                tone="emerald"
              />
              <StatCard
                label="Approved Spending"
                value={npr(summary.totalApprovedSpending)}
                note={`${summary.pendingCount} pending review (${npr(summary.totalPendingSpending)})`}
                icon={<Receipt className="h-5 w-5" />}
                tone="purple"
              />
              <StatCard
                label="Remaining Confirmed"
                value={npr(summary.remainingConfirmedFunding)}
                note="Confirmed funding minus approved spend"
                icon={<Wallet className="h-5 w-5" />}
                tone={summary.remainingConfirmedFunding < 0 ? "rose" : "amber"}
                danger={summary.remainingConfirmedFunding < 0}
              />
            </div>

            {/* Clean 2-Tab Navigation + Related Portal Shortcuts */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => switchTab("expense-records")}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    activeTab === "expense-records"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <FileCheck2 className="h-4 w-4" />
                  Expense Records
                  {summary.pendingCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        activeTab === "expense-records"
                          ? "bg-amber-400 text-slate-950"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {summary.pendingCount} pending
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => switchTab("budgets")}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    activeTab === "budgets"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Layers className="h-4 w-4" />
                  Budgets
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Link
                  href="/manager/reports"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <BarChart3 className="h-3.5 w-3.5 text-slate-500" />
                  Financial Reports
                  <ArrowRight className="h-3 w-3" />
                </Link>
                <Link
                  href="/manager/projects"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FolderKanban className="h-3.5 w-3.5 text-slate-500" />
                  Project Closure
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>

            {activeTab === "expense-records" ? (
              <div className="space-y-4">
                {summary.pendingCount > 0 && statusFilter !== "Pending" && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-950">
                    <div className="flex items-center gap-2 font-medium">
                      <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        <strong>{summary.pendingCount}</strong> expense / shared cost submission(s) from Finance Officer are waiting for your review at the top of this list.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter("Pending");
                        setPage(1);
                      }}
                      className="cursor-pointer rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-700"
                    >
                      Show Pending Only
                    </button>
                  </div>
                )}

                <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
                {/* Filter Bar */}
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 sm:px-6">
                  <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[200px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Filter by code, title, vendor, invoice, or project..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value as "All" | ExpenseStatus);
                      setPage(1);
                    }}
                    aria-label="Filter by status"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Withdrawn">Withdrawn</option>
                  </select>

                  <select
                    value={kindFilter}
                    onChange={(e) => {
                      setKindFilter(e.target.value as "ALL" | "DIRECT" | "SHARED");
                      setPage(1);
                    }}
                    aria-label="Filter by type"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
                  >
                    <option value="ALL">Direct & Shared</option>
                    <option value="DIRECT">Direct Only</option>
                    <option value="SHARED">Shared Only</option>
                  </select>

                  <select
                    value={projectFilter}
                    onChange={(e) => {
                      setProjectFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by project"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
                  >
                    <option value="ALL">All Projects</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Unified Direct + Shared Expense Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Entry</th>
                        <th className="px-4 py-3">Project / Activity</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recordsPage.items.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                            No expense records match the active filters.
                          </td>
                        </tr>
                      ) : (
                        recordsPage.items.map((r) => {
                          const isOwn = r.recordedById === data?.currentUser.id;
                          return (
                            <tr key={`${r.recordKind}-${r.id}`} className="hover:bg-slate-50/70">
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-blue-600">
                                    {r.code}
                                  </span>
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                      r.recordKind === "shared"
                                        ? "bg-indigo-50 text-indigo-700 border border-indigo-200/70"
                                        : "bg-slate-100 text-slate-700"
                                    }`}
                                  >
                                    {r.recordKind === "shared" ? "Shared" : "Direct"}
                                  </span>
                                </div>
                                <p className="mt-0.5 font-semibold text-slate-900">{r.title}</p>
                                <p className="text-[11px] text-slate-500">
                                  {r.recordedBy} · {r.payee}
                                </p>
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="font-semibold text-slate-800">
                                  {r.projectCode} · {r.projectName}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {r.link.kind === "activity"
                                    ? `${r.link.code} · ${r.link.name}`
                                    : `${r.allocationMethod ?? "Manual"} split`}
                                </p>
                              </td>
                              <td className="px-4 py-3.5 text-slate-700">{r.category}</td>
                              <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                                {fmtDate(r.date)}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900">
                                {npr(r.amount)}
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusStyle[r.status]}`}
                                >
                                  {r.status === "Pending" && <Clock className="h-3 w-3" />}
                                  {r.status}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setDetailRecord(r)}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    View
                                  </button>

                                  {r.status === "Pending" && (
                                    <button
                                      type="button"
                                      disabled={isOwn}
                                      title={
                                        isOwn
                                          ? "You recorded this entry yourself"
                                          : "Review & Approve/Reject"
                                      }
                                      onClick={() => setReviewRecord(r)}
                                      className="cursor-pointer rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      Review
                                    </button>
                                  )}

                                  {r.status === "Approved" &&
                                    r.recordKind === "direct" &&
                                    !r.reversalOfCode && (
                                      <button
                                        type="button"
                                        onClick={() => setCorrectionRecord(r)}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                      >
                                        <RotateCcw className="h-3 w-3" />
                                        Correction
                                      </button>
                                    )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
                  <span>
                    Showing {recordsPage.items.length} of {recordsPage.totalCount} record(s)
                    {refreshing ? " · Updating..." : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={recordsPage.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <span className="font-semibold text-slate-800">
                      Page {recordsPage.page} of {recordsPage.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={recordsPage.page >= recordsPage.totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(recordsPage.totalPages, p + 1))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </section>
              </div>
            ) : (
              <BudgetsTab
                projects={projects}
                activities={activities}
                budgetHistory={budgetHistory}
                onEditProjectBudget={(p) => setEditProject(p)}
                onEditActivityBudget={(activity, project) =>
                  setEditActivity({ activity, project })
                }
              />
            )}
          </>
        )}
      </main>

      {/* Modals */}
      {reviewRecord && data && (
        <ReviewRecordModal
          record={reviewRecord}
          projects={projects}
          activities={activities}
          allRecords={recordsPage.items}
          currentUserId={data.currentUser.id}
          onClose={() => setReviewRecord(null)}
          onSuccess={handleActionSuccess}
        />
      )}

      {detailRecord && (
        <RecordDetailModal
          record={detailRecord}
          onClose={() => setDetailRecord(null)}
        />
      )}

      {correctionRecord && (
        <CorrectionModal
          record={correctionRecord}
          onClose={() => setCorrectionRecord(null)}
          onSuccess={handleActionSuccess}
        />
      )}

      {editProject && (
        <ProjectPlannedBudgetModal
          project={editProject}
          onClose={() => setEditProject(null)}
          onSuccess={handleActionSuccess}
        />
      )}

      {editActivity && (
        <ActivityBudgetModal
          activity={editActivity.activity}
          project={editActivity.project}
          onClose={() => setEditActivity(null)}
          onSuccess={handleActionSuccess}
        />
      )}
    </>
  );
}

export default function ManagerExpensesPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <ManagerExpensesContent />
    </Suspense>
  );
}
