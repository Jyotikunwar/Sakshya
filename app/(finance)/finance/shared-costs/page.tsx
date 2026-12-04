
"use client";

import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Wallet,
  CheckCircle2,
  Clock,
  CircleDollarSign,
  X,
  Receipt,
  Building2,
  CalendarDays,
  ArrowUpRight,
} from "lucide-react";

type Allocation = {
  activityId: string;
  activityName: string;
  amount: number;
};

type SharedCost = {
  id: string;
  title: string;
  project: string;
  category: string;
  amount: number;
  date: string;
  status: "Allocated" | "Pending Approval" | "Approved";
  allocations: Allocation[];
};

const projects = [
  "Rural Student Digital Literacy",
  "Community Health & Nutrition Camp",
  "Community Climate Resilient Farming",
  "Karnali Safe Drinking Water Initiative",
];

const activities: Record<
  string,
  { id: string; name: string }[]
> = {
  "Rural Student Digital Literacy": [
    { id: "ACT-01", name: "School Lab Computer Hardware Setup" },
    { id: "ACT-02", name: "Trainer Training for Rural School Teachers" },
    { id: "ACT-07", name: "Youth Digital Freelancing Skill Bootcamp" },
  ],
  "Community Health & Nutrition Camp": [
    { id: "ACT-03", name: "Maternal Health Screening Camp" },
    { id: "ACT-04", name: "Medical Supplies Distribution" },
  ],
  "Community Climate Resilient Farming": [
    { id: "ACT-05", name: "Agro-forestry Seedling Distribution" },
    { id: "ACT-08", name: "Farmer Climate-Smart Practices Training" },
  ],
  "Karnali Safe Drinking Water Initiative": [
    { id: "ACT-06", name: "Water Quality Testing & Community Handover" },
  ],
};

const initialCosts: SharedCost[] = [
  {
    id: "SHC-001",
    title: "Office Internet",
    project: "Community Climate Resilient Farming",
    category: "Utilities",
    amount: 15000,
    date: "2026-12-02",
    status: "Allocated",
    allocations: [
      {
        activityId: "ACT-05",
        activityName: "Agro-forestry Seedling Distribution",
        amount: 9000,
      },
      {
        activityId: "ACT-08",
        activityName: "Farmer Climate-Smart Practices Training",
        amount: 6000,
      },
    ],
  },
  {
    id: "SHC-002",
    title: "Shared Field Transportation",
    project: "Rural Student Digital Literacy",
    category: "Transportation",
    amount: 45000,
    date: "2026-11-28",
    status: "Pending Approval",
    allocations: [
      {
        activityId: "ACT-01",
        activityName: "School Lab Computer Hardware Setup",
        amount: 25000,
      },
      {
        activityId: "ACT-02",
        activityName: "Trainer Training for Rural School Teachers",
        amount: 20000,
      },
    ],
  },
  {
    id: "SHC-003",
    title: "Project Office Electricity",
    project: "Community Health & Nutrition Camp",
    category: "Utilities",
    amount: 12000,
    date: "2026-11-20",
    status: "Approved",
    allocations: [
      {
        activityId: "ACT-03",
        activityName: "Maternal Health Screening Camp",
        amount: 7000,
      },
      {
        activityId: "ACT-04",
        activityName: "Medical Supplies Distribution",
        amount: 5000,
      },
    ],
  },
];

const formatNPR = (amount: number) =>
  `NPR ${amount.toLocaleString("en-IN")}`;

export default function SharedCostsPage() {
  const [costs, setCosts] = useState<SharedCost[]>(initialCosts);
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("All Projects");
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [project, setProject] = useState("");
  const [category, setCategory] = useState("Utilities");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [allocations, setAllocations] = useState<
    Record<string, string>
  >({});

  const totalAmount = costs.reduce(
    (sum, cost) => sum + cost.amount,
    0
  );

  const allocatedAmount = costs.reduce(
    (sum, cost) =>
      sum +
      cost.allocations.reduce(
        (allocationSum, allocation) =>
          allocationSum + allocation.amount,
        0
      ),
    0
  );

  const unallocatedAmount = totalAmount - allocatedAmount;

  const pendingCosts = costs.filter(
    (cost) => cost.status === "Pending Approval"
  );

  const pendingAmount = pendingCosts.reduce(
    (sum, cost) => sum + cost.amount,
    0
  );

  const filteredCosts = useMemo(() => {
    return costs.filter((cost) => {
      const matchesProject =
        projectFilter === "All Projects" ||
        cost.project === projectFilter;

      const matchesSearch =
        cost.title.toLowerCase().includes(search.toLowerCase()) ||
        cost.id.toLowerCase().includes(search.toLowerCase()) ||
        cost.category.toLowerCase().includes(search.toLowerCase());

      return matchesProject && matchesSearch;
    });
  }, [costs, projectFilter, search]);

  const selectedActivities = project
    ? activities[project] || []
    : [];

  const allocationTotal = Object.values(allocations).reduce(
    (sum, value) => sum + Number(value || 0),
    0
  );

  const enteredAmount = Number(amount || 0);

  const resetForm = () => {
    setTitle("");
    setProject("");
    setCategory("Utilities");
    setAmount("");
    setDate("");
    setNotes("");
    setAllocations({});
    setShowForm(false);
  };

  const handleProjectChange = (value: string) => {
    setProject(value);
    setAllocations({});
  };

  const handleAddCost = () => {
    if (
      !title.trim() ||
      !project ||
      !amount ||
      !date ||
      enteredAmount <= 0
    ) {
      alert("Please fill in all required fields.");
      return;
    }

    if (allocationTotal !== enteredAmount) {
      alert(
        "Activity allocation total must equal the shared cost amount."
      );
      return;
    }

    const selectedAllocations: Allocation[] =
      selectedActivities
        .filter((activity) => Number(allocations[activity.id]) > 0)
        .map((activity) => ({
          activityId: activity.id,
          activityName: activity.name,
          amount: Number(allocations[activity.id]),
        }));

    if (selectedAllocations.length === 0) {
      alert("Please allocate the cost to at least one activity.");
      return;
    }

    const newCost: SharedCost = {
      id: `SHC-${String(costs.length + 1).padStart(3, "0")}`,
      title: title.trim(),
      project,
      category,
      amount: enteredAmount,
      date,
      status: "Pending Approval",
      allocations: selectedAllocations,
    };

    setCosts((previous) => [newCost, ...previous]);
    resetForm();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Shared Costs
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage common project expenses and allocate costs
              across activities.
            </p>
          </div>

          <button
            onClick={() => setShowForm(true)}
            className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
          >
            <Plus size={18} />
            Add Shared Cost
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Shared Costs"
            amount={formatNPR(totalAmount)}
            description={`${costs.length} shared cost records`}
            icon={<Wallet size={20} />}
            iconClass="bg-indigo-50 text-indigo-600"
          />

          <SummaryCard
            title="Allocated"
            amount={formatNPR(allocatedAmount)}
            description="Allocated to activities"
            icon={<CheckCircle2 size={20} />}
            iconClass="bg-emerald-50 text-emerald-600"
          />

          <SummaryCard
            title="Unallocated"
            amount={formatNPR(unallocatedAmount)}
            description="Not allocated yet"
            icon={<CircleDollarSign size={20} />}
            iconClass="bg-amber-50 text-amber-600"
          />

          <SummaryCard
            title="Pending Approval"
            amount={formatNPR(pendingAmount)}
            description={`${pendingCosts.length} records waiting for PM`}
            icon={<Clock size={20} />}
            iconClass="bg-orange-50 text-orange-600"
          />
        </div>

        {/* Information */}
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <div className="flex gap-3">
            <Receipt className="mt-0.5 shrink-0 text-blue-600" size={20} />
            <div>
              <p className="text-sm font-semibold text-blue-900">
                Shared cost allocation
              </p>
              <p className="mt-1 text-sm text-blue-800">
                Allocate each shared expense to related activities.
                The total allocation must match the original expense
                amount. Only PM-approved expenses count as spending.
              </p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search cost title, ID, category..."
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <select
              value={projectFilter}
              onChange={(event) =>
                setProjectFilter(event.target.value)
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
            >
              <option>All Projects</option>
              {projects.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Shared Cost Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h2 className="font-semibold text-slate-900">
              Shared Cost Records
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              View and track common project expenses.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Cost Details</th>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Allocation</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredCosts.map((cost) => {
                  const allocated = cost.allocations.reduce(
                    (sum, item) => sum + item.amount,
                    0
                  );

                  return (
                    <tr
                      key={cost.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {cost.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {cost.id}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="max-w-[220px] text-sm text-slate-700">
                          {cost.project}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                          {cost.category}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm font-semibold text-slate-900">
                        {formatNPR(cost.amount)}
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-slate-700">
                          {formatNPR(allocated)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {cost.allocations.length} activities
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={cost.status} />
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-500">
                        {cost.date}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredCosts.length === 0 && (
              <div className="p-12 text-center">
                <Building2
                  className="mx-auto mb-3 text-slate-300"
                  size={32}
                />
                <p className="font-medium text-slate-700">
                  No shared costs found
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Try another search or add a shared cost.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Shared Cost Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Add Shared Cost
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Record and allocate a common project expense.
                </p>
              </div>

              <button
                onClick={resetForm}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Cost Title *
                </label>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Office Internet"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Project *
                  </label>
                  <select
                    value={project}
                    onChange={(event) =>
                      handleProjectChange(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="">Select project</option>
                    {projects.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(event) =>
                      setCategory(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  >
                    <option>Utilities</option>
                    <option>Office Supplies</option>
                    <option>Administration</option>
                    <option>Transportation</option>
                    <option>Communication</option>
                    <option>Equipment</option>
                    <option>Other</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Total Amount (NPR) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="Enter amount"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Expense Date *
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Activity Allocation */}
              <div className="rounded-lg border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-900">
                      Activity Allocation
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Enter how much each activity should receive.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {selectedActivities.length} activities
                  </span>
                </div>

                {!project && (
                  <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                    Select a project to view its activities.
                  </p>
                )}

                {project && selectedActivities.length === 0 && (
                  <p className="text-sm text-slate-500">
                    No activities available for this project.
                  </p>
                )}

                <div className="space-y-3">
                  {selectedActivities.map((activity) => (
                    <div
                      key={activity.id}
                      className="grid gap-2 sm:grid-cols-[1fr_160px] sm:items-center"
                    >
                      <div>
                        <p className="text-xs font-medium text-indigo-600">
                          {activity.id}
                        </p>
                        <p className="text-sm text-slate-700">
                          {activity.name}
                        </p>
                      </div>

                      <input
                        type="number"
                        min="0"
                        value={allocations[activity.id] || ""}
                        onChange={(event) =>
                          setAllocations((previous) => ({
                            ...previous,
                            [activity.id]: event.target.value,
                          }))
                        }
                        placeholder="Amount (NPR)"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-lg bg-slate-50 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">
                      Total allocated
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatNPR(allocationTotal)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-slate-600">
                      Shared cost amount
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatNPR(enteredAmount)}
                    </span>
                  </div>

                  <div className="mt-3 border-t border-slate-200 pt-3">
                    {allocationTotal === enteredAmount &&
                    enteredAmount > 0 ? (
                      <p className="flex items-center gap-2 text-xs font-medium text-emerald-600">
                        <CheckCircle2 size={15} />
                        Allocation total matches.
                      </p>
                    ) : (
                      <p className="text-xs font-medium text-amber-600">
                        Remaining to allocate:{" "}
                        {formatNPR(enteredAmount - allocationTotal)}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Add expense details..."
                  rows={3}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                This record will be submitted for Project Manager
                approval. It will not count as approved spending
                until approved.
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 p-5">
              <button
                onClick={resetForm}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                onClick={handleAddCost}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Submit for Approval
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  amount,
  description,
  icon,
  iconClass,
}: {
  title: string;
  amount: string;
  description: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <h3 className="mt-2 text-xl font-bold text-slate-900">
            {amount}
          </h3>
        </div>
        <div className={`rounded-lg p-2.5 ${iconClass}`}>
          {icon}
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: SharedCost["status"];
}) {
  const styles = {
    Allocated: "bg-emerald-50 text-emerald-700",
    "Pending Approval": "bg-amber-50 text-amber-700",
    Approved: "bg-blue-50 text-blue-700",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {status}
    </span>
  );
}
