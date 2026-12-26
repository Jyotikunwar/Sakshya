"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  ListChecks,
  Printer,
  Wallet,
} from "lucide-react";

import {
  getDonorReportsData,
  type DonorReportFundingEntry,
  type DonorReportProject,
  type DonorReportsData,
} from "@/app/actions/donor/reports";

import {
  FilterSelect,
  PageHeader,
  ViewOnlyBanner,
} from "@/components/Donor/ui";

import { npr } from "@/lib/format";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";

type ReportKind = "summary" | "funding" | "results";
type Cell = string | number;

type Col = {
  label: string;
  kind?: "money" | "percent" | "date" | "number";
};

type ReportTable = {
  title: string;
  cols: Col[];
  rows: Cell[][];
  note?: string;
};

const pct1 = (amount: number, total: number) =>
  total <= 0 ? 0 : Math.round((amount / total) * 1000) / 10;

const fmtDate = (date: string) => {
  if (!date) return "-";
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
};

const targetPct = (target: { target: number; actual: number }) =>
  target.target > 0
    ? Math.round((target.actual / target.target) * 1000) / 10
    : 0;

const kinds: {
  key: ReportKind;
  title: string;
  text: string;
  icon: React.ReactNode;
}[] = [
  {
    key: "summary",
    title: "Project summary",
    text: "View project details, your contribution, approved spending and progress.",
    icon: <FileSpreadsheet className="h-5 w-5" />,
  },
  {
    key: "funding",
    title: "Your funding statement",
    text: "View your own funding records and confirmation status.",
    icon: <Wallet className="h-5 w-5" />,
  },
  {
    key: "results",
    title: "Results report",
    text: "Compare planned targets with PM-approved actual achievements.",
    icon: <ListChecks className="h-5 w-5" />,
  },
];

function buildReport(
  kind: ReportKind,
  list: DonorReportProject[],
  funding: DonorReportFundingEntry[]
): ReportTable[] {
  const ids = new Set(list.map((p) => p.id));

  const nameOf = (id: string) =>
    list.find((p) => p.id === id)?.name ?? id;

  // PROJECT SUMMARY
  if (kind === "summary") {
    return [
      {
        title: "Project summary",
        cols: [
          { label: "Project" },
          { label: "Sector" },
          { label: "Status" },
          { label: "Project budget (NPR)", kind: "money" },
          { label: "Your confirmed funding (NPR)", kind: "money" },
          { label: "Approved spending (NPR)", kind: "money" },
          { label: "Spent (% of budget)", kind: "percent" },
          { label: "Project progress (%)", kind: "percent" },
          { label: "Cost per result" },
        ],
        rows: list.map((p) => [
          p.name,
          p.sector,
          p.status,
          p.budget,
          p.myConfirmedFunding,
          p.approvedSpending,
          pct1(p.approvedSpending, p.budget),
          p.progress,
          p.cost
            ? `${npr(p.cost.amount)} per ${p.cost.unit}`
            : "Not available yet",
        ]),
        note:
          "Your confirmed funding shows only your own contribution. Approved spending represents the whole project's approved expenses and is not split by funder.",
      },
    ];
  }

  // YOUR FUNDING STATEMENT
  if (kind === "funding") {
    return [
      {
        title: "Your funding entries",
        cols: [
          { label: "Reference" },
          { label: "Project" },
          { label: "Contribution date", kind: "date" },
          { label: "Your contribution (NPR)", kind: "money" },
          { label: "Status" },
        ],
        rows: funding
          .filter((f) => ids.has(f.projectId))
          .map((f) => [
            f.reference,
            nameOf(f.projectId),
            f.date,
            f.amount,
            f.status,
          ]),
        note:
          "This report contains only your own funding records. Confirmed contributions count as confirmed funding. Pending and Disputed entries are shown for your reference.",
      },
    ];
  }

  // RESULTS REPORT
  return [
    {
      title: "Targets and approved results",
      cols: [
        { label: "Project" },
        { label: "Target code" },
        { label: "Target title" },
        { label: "Level" },
        { label: "Planned value", kind: "number" },
        { label: "Verified actual", kind: "number" },
        { label: "Unit" },
        { label: "Achievement (%)", kind: "percent" },
      ],
      rows: list.flatMap((p) =>
        p.targets.map((t) => [
          p.name,
          t.code,
          t.title,
          t.level,
          t.target,
          t.actual,
          t.unit,
          targetPct(t),
        ])
      ),
      note:
        "Only actual results approved by the Project Manager are included. Pending and rejected actual updates are not included in this report.",
    },
  ];
}

function show(cell: Cell, kind?: Col["kind"]) {
  if (typeof cell === "number") {
    if (kind === "money") return npr(cell);
    if (kind === "percent") return `${cell}%`;

    return cell.toLocaleString("en-IN");
  }

  if (kind === "date") return fmtDate(cell);

  return cell;
}

function csvCell(value: Cell) {
  let s = String(value);

  // Prevent spreadsheet formulas from running.
  if (/^[=+\-@]/.test(s)) {
    s = `'${s}`;
  }

  return /[",\n]/.test(s)
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

export default function DonorReportsPage() {
  const [data, setData] = useState<DonorReportsData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [kind, setKind] = useState<ReportKind>("summary");
  const [projectFilter, setProjectFilter] = useState("All");

  useEffect(() => {
    let active = true;
    getDonorReportsData()
      .then((res) => {
        if (!active) return;
        setData(res);
        setLoadError(null);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load project reports. Please try again.");
      });
    return () => {
      active = false;
    };
  }, []);

  const projects = useMemo(() => data?.projects ?? [], [data]);
  const funding = useMemo(() => data?.funding ?? [], [data]);

  if (loadError) {
    return (
      <>
        <PageHeader
          title="Project Reports"
          subtitle="View, download or print reports about the projects you support."
        />
        <main className="p-6 sm:p-8">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs font-semibold text-rose-700">
            {loadError}
          </div>
        </main>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <PageHeader
          title="Project Reports"
          subtitle="View, download or print reports about the projects you support."
        />
        <main className="p-6 sm:p-8 text-sm text-slate-500">
          <PortalPageSkeleton />
        </main>
      </>
    );
  }

  const donorOrganization = data.donor.organizationName;
  const today = data.today;

  const scope =
    projectFilter === "All"
      ? projects
      : projects.filter((p) => p.id === projectFilter);

  const tables = buildReport(kind, scope, funding);

  const active = kinds.find((k) => k.key === kind)!;

  const scopeLabel =
    projectFilter === "All"
      ? "All my projects"
      : scope[0]?.name ?? "";

  // Prepare chart data from the selected projects.
  const resultChartData = scope.flatMap((project) =>
    project.targets.map((target) => ({
      project: project.name,
      title: target.title,
      unit: target.unit,
      planned: Math.max(0, Number(target.target) || 0),
      actual: Math.max(0, Number(target.actual) || 0),
      achievement: targetPct(target),
    }))
  );

  function downloadCsv() {
    const lines: string[] = [];

    lines.push(csvCell(`${active.title} - ${scopeLabel}`));
    lines.push(
      csvCell(`Prepared for ${donorOrganization} on ${today}`)
    );

    tables.forEach((table) => {
      lines.push("");
      lines.push(csvCell(table.title));

      lines.push(
        table.cols.map((col) => csvCell(col.label)).join(",")
      );

      table.rows.forEach((row) => {
        lines.push(row.map(csvCell).join(","));
      });

      if (table.note) {
        lines.push(csvCell(`Note: ${table.note}`));
      }
    });

    const csv = "\uFEFF" + lines.join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = `sakshya-${kind}-report.csv`;

    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader
        title="Project Reports"
        subtitle="View, download or print reports about the projects you support."
        userName={data.donor.name}
        organizationName={donorOrganization || undefined}
      />

      <main className="flex w-full min-w-0 flex-col gap-6 overflow-x-hidden p-6 sm:p-8 print:p-0">
        <ViewOnlyBanner>
          Reports include only your own funding records, approved
          expenses and PM-verified results. Other donors&apos; individual
          contributions and beneficiary personal information are not
          displayed.
        </ViewOnlyBanner>

        {/* Choose report */}
        <section className="print:hidden">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            1. Choose a report
          </h3>

          <div
            className="grid grid-cols-1 gap-4 md:grid-cols-3"
            role="group"
            aria-label="Report type"
          >
            {kinds.map((k) => (
              <button
                key={k.key}
                type="button"
                onClick={() => setKind(k.key)}
                aria-pressed={kind === k.key}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-4 text-left shadow-xs transition hover:shadow-md ${
                  kind === k.key
                    ? "border-blue-400 ring-2 ring-blue-100"
                    : "border-slate-200/80"
                }`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    kind === k.key
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {k.icon}
                </span>

                <span>
                  <span className="block text-sm font-bold text-slate-900">
                    {k.title}
                  </span>

                  <span className="mt-0.5 block text-xs text-slate-500">
                    {k.text}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Project filter and actions */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs print:hidden">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-bold text-slate-900">
              2. Choose projects
            </h3>

            <FilterSelect
              label="Project"
              value={projectFilter}
              onChange={setProjectFilter}
              options={[
                { value: "All", label: "All my projects" },
                ...projects.map((p) => ({
                  value: p.id,
                  label: p.name,
                })),
              ]}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>

            <button
              type="button"
              onClick={downloadCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" />
              Download CSV
            </button>
          </div>
        </section>

        {/* Report preview */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs print:border-0 print:shadow-none">
          <div className="mb-5 border-b border-slate-100 pb-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              SAKSHYA REPORT
            </p>

            <h3 className="text-lg font-bold text-slate-900">
              {active.title}
            </h3>

            <p className="text-xs text-slate-500">
              {scopeLabel} · Prepared for {donorOrganization} on{" "}
              {fmtDate(today)}
            </p>
          </div>

          {scope.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              There are no projects to report on.
            </p>
          ) : (
            <div className="flex flex-col gap-8">

              {/* TARGET VS ACTUAL GRAPH */}
              {kind === "results" && (
                <div className="rounded-2xl border border-slate-200 p-5">
                  <div className="mb-5">
                    <h4 className="text-sm font-bold text-slate-900">
                      Target vs Actual Overview
                    </h4>

                    <p className="mt-1 text-xs text-slate-500">
                      Comparison of planned targets and PM-approved actual achievements.
                    </p>
                  </div>

                  {/* Graph legend */}
                  <div className="mb-5 flex flex-wrap gap-5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-sm bg-blue-500" />
                      Planned Target
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-sm bg-emerald-500" />
                      Verified Actual
                    </div>
                  </div>

                  {resultChartData.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">
                      No target results available for this project.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-6">
                      {resultChartData.map((item, index) => {
                        const max = Math.max(
                          item.planned,
                          item.actual,
                          1
                        );

                        const plannedWidth =
                          (item.planned / max) * 100;

                        const actualWidth =
                          (item.actual / max) * 100;

                        return (
                          <div
                            key={`${item.project}-${item.title}-${index}`}
                            className="min-w-0"
                          >
                            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-semibold text-slate-800">
                                  {item.title}
                                </p>

                                <p className="mt-0.5 text-[11px] text-slate-400">
                                  {item.project}
                                </p>
                              </div>

                              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                                {item.achievement}% achieved
                              </span>
                            </div>

                            {/* Planned bar */}
                            <div className="mb-2">
                              <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                                <span>Planned</span>
                                <span>
                                  {item.planned.toLocaleString("en-IN")}{" "}
                                  {item.unit}
                                </span>
                              </div>

                              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-blue-500 transition-all"
                                  style={{
                                    width: `${plannedWidth}%`,
                                  }}
                                />
                              </div>
                            </div>

                            {/* Actual bar */}
                            <div>
                              <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                                <span>Verified actual</span>
                                <span>
                                  {item.actual.toLocaleString("en-IN")}{" "}
                                  {item.unit}
                                </span>
                              </div>

                              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-emerald-500 transition-all"
                                  style={{
                                    width: `${actualWidth}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <p className="mt-5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                    Only PM-approved actual results are included in this graph.
                  </p>
                </div>
              )}

              {/* REPORT TABLES */}
              {tables.map((table) => (
                <div key={table.title}>
                  <h4 className="mb-2 text-sm font-bold text-slate-900">
                    {table.title}
                  </h4>

                  {table.rows.length === 0 ? (
                    <p className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-500">
                      Nothing to show for the chosen projects.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200/80 print:overflow-visible">
                      <table className="w-full min-w-[720px] text-left text-xs print:min-w-0">
                        <thead>
                          <tr className="border-b border-slate-200/80 bg-slate-50/70 font-semibold uppercase tracking-wider text-slate-500">
                            {table.cols.map((col) => (
                              <th
                                key={col.label}
                                className="px-3 py-2.5"
                              >
                                {col.label}
                              </th>
                            ))}
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                          {table.rows.map((row, i) => (
                            <tr key={i} className="align-top">
                              {row.map((cell, j) => (
                                <td
                                  key={j}
                                  className={`px-3 py-2.5 text-slate-800 ${
                                    typeof cell === "number"
                                      ? "whitespace-nowrap font-semibold"
                                      : ""
                                  }`}
                                >
                                  {show(cell, table.cols[j].kind)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {table.note && (
                    <p className="mt-2 text-[11px] text-slate-500">
                      {table.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="text-xs text-slate-400 print:hidden">
          Dates are shown in AD. Reports use your live funding records,
          approved expenses and PM-verified results.
        </p>
      </main>
    </>
  );
}
