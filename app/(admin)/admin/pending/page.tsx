"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Filter,
  Globe,
  LayoutGrid,
  List as ListIcon,
  Mail,
  MapPin,
  Phone,
  Search,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import AdminTopBar from "@/components/Admin/AdminTopBar";
import { PortalPageSkeleton } from "@/components/shared/PageSkeleton";
import {
  decidePendingOrganization,
  getAdminPendingData,
  type AdminOrgDecisionRecord,
  type AdminPendingOrg,
} from "@/app/actions/admin/platform";

const ORG_TYPE_COLORS: Record<AdminPendingOrg["type"], string> = {
  NGO: "bg-blue-50 text-blue-700 border-blue-200/80",
  INGO: "bg-violet-50 text-violet-700 border-violet-200/80",
  Foundation: "bg-amber-50 text-amber-800 border-amber-200/80",
  Government: "bg-slate-100 text-slate-700 border-slate-300/80",
  Other: "bg-slate-100 text-slate-700 border-slate-200/80",
};

export default function PendingPage() {
  const [requests, setRequests] = useState<AdminPendingOrg[]>([]);
  const [decisions, setDecisions] = useState<AdminOrgDecisionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProvince, setSelectedProvince] = useState("All");
  const [selectedType, setSelectedType] = useState<"All" | AdminPendingOrg["type"]>("All");
  const [sortBy, setSortBy] = useState<"newest" | "oldest">("newest");

  const [detailModalOrg, setDetailModalOrg] = useState<AdminPendingOrg | null>(null);
  const [approveModalOrg, setApproveModalOrg] = useState<AdminPendingOrg | null>(null);
  const [rejectModalOrg, setRejectModalOrg] = useState<AdminPendingOrg | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [feedbackToast, setFeedbackToast] = useState<{
    type: "success" | "reject";
    title: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    getAdminPendingData()
      .then((data) => {
        if (!active) return;
        setRequests(data.requests);
        setDecisions(data.decisions);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load pending verifications.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const provinces = useMemo(() => {
    const set = new Set<string>(requests.map((r) => r.province).filter((p) => p && p !== "—"));
    return ["All", ...Array.from(set).sort()];
  }, [requests]);

  const q = searchQuery.trim().toLowerCase();
  const filteredRequests = requests
    .filter((r) => {
      const matchesSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.reg.toLowerCase().includes(q) ||
        r.province.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q) ||
        r.contactPerson.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q);
      const matchesProvince = selectedProvince === "All" || r.province === selectedProvince;
      const matchesType = selectedType === "All" || r.type === selectedType;
      return matchesSearch && matchesProvince && matchesType;
    })
    .sort((a, b) => (sortBy === "newest" ? b.timestamp - a.timestamp : a.timestamp - b.timestamp));

  const hasActiveFilters =
    searchQuery.trim() !== "" || selectedProvince !== "All" || selectedType !== "All" || sortBy !== "newest";

  function clearFilters() {
    setSearchQuery("");
    setSelectedProvince("All");
    setSelectedType("All");
    setSortBy("newest");
  }

  async function handleConfirmApprove() {
    if (!approveModalOrg) return;
    setSubmitting(true);
    setModalError(null);
    const res = await decidePendingOrganization({
      organizationId: approveModalOrg.id,
      decision: "approve",
    });
    setSubmitting(false);
    if (!res.ok) {
      setModalError(res.error);
      return;
    }
    setRequests(res.data.requests);
    setDecisions(res.data.decisions);
    setFeedbackToast({
      type: "success",
      title: `${approveModalOrg.name} approved`,
      message: "Organization KYC verified and workspace accounts activated.",
    });
    setApproveModalOrg(null);
  }

  async function handleConfirmReject() {
    if (!rejectModalOrg) return;
    if (rejectionReason.trim().length < 3) {
      setModalError("Please provide a rejection reason (minimum 3 characters).");
      return;
    }
    setSubmitting(true);
    setModalError(null);
    const res = await decidePendingOrganization({
      organizationId: rejectModalOrg.id,
      decision: "reject",
      reason: rejectionReason,
    });
    setSubmitting(false);
    if (!res.ok) {
      setModalError(res.error);
      return;
    }
    setRequests(res.data.requests);
    setDecisions(res.data.decisions);
    setFeedbackToast({
      type: "reject",
      title: `${rejectModalOrg.name} rejected`,
      message: rejectionReason.trim(),
    });
    setRejectModalOrg(null);
    setRejectionReason("");
  }

  return (
    <>
      <AdminTopBar
        title="Pending Verifications"
        subtitle={loading ? "Loading queue..." : `${requests.length} organization(s) awaiting KYC approval`}
        showSearch
        searchPlaceholder="Search pending organization, reg. no., or contact..."
        onSearch={setSearchQuery}
      />

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        {feedbackToast && (
          <div
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-xs ${
              feedbackToast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <div className="flex items-start gap-3">
              {feedbackToast.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              )}
              <div>
                <p className="text-sm font-bold">{feedbackToast.title}</p>
                <p className="text-xs opacity-90">{feedbackToast.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackToast(null)}
              className="rounded-lg p-1 hover:bg-black/5 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {loadError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {loadError}
          </div>
        )}

        {/* Filters bar */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter pending requests..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Filter className="h-3.5 w-3.5" />
                <select
                  value={selectedProvince}
                  onChange={(e) => setSelectedProvince(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
                >
                  {provinces.map((p) => (
                    <option key={p} value={p}>
                      {p === "All" ? "All Provinces" : p}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as "All" | AdminPendingOrg["type"])}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
              >
                <option value="All">All Types</option>
                <option value="NGO">NGO</option>
                <option value="INGO">INGO</option>
                <option value="Foundation">Foundation</option>
                <option value="Government">Government</option>
                <option value="Other">Other</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "newest" | "oldest")}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100/80 p-1">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  viewMode === "grid" ? "bg-white text-slate-900 shadow-xs font-semibold" : "text-slate-600"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  viewMode === "list" ? "bg-white text-slate-900 shadow-xs font-semibold" : "text-slate-600"
                }`}
              >
                <ListIcon className="h-3.5 w-3.5" />
                Table
              </button>
            </div>
          </div>
        </section>

        {loading ? (
          <PortalPageSkeleton />
        ) : filteredRequests.length === 0 ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-xs">
            <Building2 className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <h2 className="text-base font-bold text-slate-900">
              {requests.length === 0 ? "No pending organization requests" : "No matching pending organizations"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {requests.length === 0
                ? "All submitted NGO registrations have been reviewed."
                : "Try clearing or changing your search filters."}
            </p>
          </section>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredRequests.map((org) => (
              <article
                key={org.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-sm font-bold text-amber-800 border border-amber-200/70">
                        {org.name.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-slate-900">{org.name}</h2>
                        <p className="text-xs font-medium text-slate-500">Reg: {org.reg}</p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        ORG_TYPE_COLORS[org.type]
                      }`}
                    >
                      {org.type}
                    </span>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">{org.description}</p>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50/80 p-3 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">
                        {org.district !== "—" ? `${org.district}, ${org.province}` : org.province}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{org.contactPerson}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{org.email}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>Applied {org.date}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setDetailModalOrg(org)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    KYC & Docs ({org.documents.length})
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRejectModalOrg(org);
                        setRejectionReason("");
                        setModalError(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setApproveModalOrg(org);
                        setModalError(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-4">Organization</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Location</th>
                    <th className="py-2.5 pr-4">Contact</th>
                    <th className="py-2.5 pr-4">Applied</th>
                    <th className="py-2.5 pr-4">Docs</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.map((org) => (
                    <tr key={org.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-slate-900">{org.name}</div>
                        <div className="text-xs text-slate-500">{org.reg}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${ORG_TYPE_COLORS[org.type]}`}>
                          {org.type}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-700">
                        {org.district !== "—" ? `${org.district}, ${org.province}` : org.province}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <div className="font-medium text-slate-800">{org.contactPerson}</div>
                        <div className="text-slate-500">{org.email}</div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600">{org.date}</td>
                      <td className="py-3 pr-4 text-xs font-medium text-slate-700">{org.documents.length}</td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailModalOrg(org)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setApproveModalOrg(org);
                              setModalError(null);
                            }}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectModalOrg(org);
                              setRejectionReason("");
                              setModalError(null);
                            }}
                            className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Recent decision log */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Verification Decisions</h2>
              <p className="text-xs text-slate-500">Latest organization approval and rejection records</p>
            </div>
          </div>

          {decisions.length === 0 ? (
            <p className="text-sm text-slate-500">No verification decisions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2 pr-4">Organization</th>
                    <th className="py-2 pr-4">Reg. No.</th>
                    <th className="py-2 pr-4">Decision</th>
                    <th className="py-2 pr-4">Reviewed By</th>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {decisions.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{d.name}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">{d.reg}</td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            d.decision === "Approved"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {d.decision}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-700">{d.decidedBy}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-500">{d.decidedAt}</td>
                      <td className="py-2.5 text-xs text-slate-600">{d.reason || "Verified"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* KYC & Document inspection modal */}
      {detailModalOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{detailModalOrg.name}</h2>
                <p className="text-xs text-slate-500">
                  {detailModalOrg.type} · Reg. {detailModalOrg.reg}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalOrg(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-slate-400">Primary Contact</span>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {detailModalOrg.contactPerson} ({detailModalOrg.contactRole})
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-slate-400">Location</span>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {detailModalOrg.address}, {detailModalOrg.district}, {detailModalOrg.province}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-400" />
                <span className="font-medium text-slate-800">{detailModalOrg.email}</span>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 flex items-center gap-2">
                <Phone className="h-4 w-4 text-slate-400" />
                <span className="font-medium text-slate-800">{detailModalOrg.phone}</span>
              </div>
              {detailModalOrg.website && (
                <div className="rounded-xl bg-slate-50 p-3 flex items-center gap-2 sm:col-span-2">
                  <Globe className="h-4 w-4 text-slate-400" />
                  <span className="font-medium text-slate-800">{detailModalOrg.website}</span>
                </div>
              )}
            </div>

            <div className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Description</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{detailModalOrg.description}</p>
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Verification Documents ({detailModalOrg.documents.length})
              </h3>
              {detailModalOrg.documents.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No verification files uploaded yet.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {detailModalOrg.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{doc.name}</p>
                        <p className="text-slate-500">
                          {doc.category} · Uploaded {doc.uploadedAt}
                        </p>
                      </div>
                      {doc.url ? (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                        >
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">Unavailable</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  const org = detailModalOrg;
                  setDetailModalOrg(null);
                  setRejectModalOrg(org);
                  setRejectionReason("");
                  setModalError(null);
                }}
                className="rounded-xl border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => {
                  const org = detailModalOrg;
                  setDetailModalOrg(null);
                  setApproveModalOrg(org);
                  setModalError(null);
                }}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                Approve Organization
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approve confirm modal */}
      {approveModalOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Approve {approveModalOrg.name}?</h2>
            <p className="mt-1.5 text-xs text-slate-600">
              Confirming verification activates the organization ({approveModalOrg.reg}) and enables its Project Manager account to create projects and invite staff.
            </p>
            {modalError && <p className="mt-2 text-xs font-medium text-rose-600">{modalError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApproveModalOrg(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmApprove}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Approving..." : "Confirm Approval"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject reason modal */}
      {rejectModalOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Reject {rejectModalOrg.name}</h2>
            <p className="mt-1 text-xs text-slate-500">
              Provide clear feedback explaining why KYC verification could not be approved.
            </p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g., Registration certificate expired or unclear..."
              className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
            />
            {modalError && <p className="mt-1.5 text-xs font-medium text-rose-600">{modalError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalOrg(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmReject}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Rejecting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
