"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  Trash2,
  AlertCircle,
  Clock,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  ShieldAlert,
  RefreshCw,
  MailOpen,
} from "lucide-react";
import StaffTopBar from "@/components/Staff/StaffTopBar";
import StatCard from "@/components/StatCard";
import {
  calculateDaysRemaining,
  getNotificationCounts,
  getStaffActivities,
  getStaffNotifications,
  getStaffProfile,
  subscribeStaffSync,
  type StaffNotification,
} from "@/lib/staff-data";
import {
  deleteStaffNotificationById,
  fetchStaffNotificationsFromBackend,
  markAllStaffNotificationsRead,
  syncActivitiesWithNotificationBackend,
  toggleNotificationReadStatus,
} from "@/lib/staff-notifications-client";

export default function StaffNotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<StaffNotification[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [staffName, setStaffName] = useState<string>("Ramesh Thapa");
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  async function syncAndLoad(showSpinner = false) {
    if (showSpinner) setRefreshing(true);
    try {
      const profile = getStaffProfile();
      await syncActivitiesWithNotificationBackend(getStaffActivities());
      const res = await fetchStaffNotificationsFromBackend("all");
      setStaffName(profile.name);
      setNotifications(res.allNotifications || res.notifications);
    } catch {
      setNotifications(getStaffNotifications());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function initLoad() {
      try {
        const profile = getStaffProfile();
        await syncActivitiesWithNotificationBackend(getStaffActivities());
        const res = await fetchStaffNotificationsFromBackend("all");
        if (!active) return;
        setStaffName(profile.name);
        setNotifications(res.allNotifications || res.notifications);
      } catch {
        if (!active) return;
        setNotifications(getStaffNotifications());
      } finally {
        if (active) setLoading(false);
      }
    }

    void initLoad();

    const unsubscribe = subscribeStaffSync(() => {
      setNotifications(getStaffNotifications());
      setStaffName(getStaffProfile().name);
    });

    const onFocus = () => {
      void initLoad();
    };
    window.addEventListener("focus", onFocus);

    const timer = setInterval(() => {
      void initLoad();
    }, 30000);

    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("focus", onFocus);
      clearInterval(timer);
    };
  }, []);

  async function handleMarkAllAsRead() {
    const updated = await markAllStaffNotificationsRead();
    setNotifications(updated);
  }

  async function handleToggleRead(item: StaffNotification) {
    const updated = await toggleNotificationReadStatus(item.id, !item.read);
    setNotifications(updated);
  }

  async function handleDelete(id: string) {
    const updated = await deleteStaffNotificationById(id);
    setNotifications(updated);
  }

  async function handleOpenActivity(item: StaffNotification) {
    if (!item.read) {
      const updated = await toggleNotificationReadStatus(item.id, true);
      setNotifications(updated);
    }
    const targetUrl =
      item.actionUrl ||
      (item.activityCode
        ? item.type === "correction"
          ? `/staff/activities?code=${item.activityCode}&submit=true`
          : `/staff/activities?code=${item.activityCode}`
        : "/staff/activities");
    router.push(targetUrl);
  }

  // Exact counts derived directly from the deduplicated notifications list
  const counts = useMemo(
    () => getNotificationCounts(notifications),
    [notifications]
  );

  const filteredNotifs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notifications.filter((n) => {
      const matchesFilter =
        selectedFilter === "all"
          ? true
          : selectedFilter === "unread"
          ? !n.read
          : n.type === selectedFilter;

      const matchesSearch =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        (n.activityCode || "").toLowerCase().includes(q) ||
        (n.activityTitle || "").toLowerCase().includes(q) ||
        (n.projectName || "").toLowerCase().includes(q) ||
        (n.correctionInstructions || "").toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [notifications, selectedFilter, searchQuery]);

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <StaffTopBar
        title="Field Notifications & Alerts"
        subtitle={`Real-time task assignments, PM reviews, deadline reminders, and correction alerts for ${staffName}.`}
        searchPlaceholder="Search notifications, activity ID, project..."
        onSearch={(q) => setSearchQuery(q)}
      />

      <main className="flex-1 p-6 max-w-6xl w-full mx-auto space-y-6">
        {/* 4 Summary StatCards matching list counts */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard
            label="Total Alerts"
            value={counts.total}
            subtitle="All active notifications"
            icon={<Bell className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label="Unread"
            value={counts.unread}
            subtitle={counts.unread > 0 ? "Needs your review" : "All caught up"}
            icon={<MailOpen className="h-5 w-5" />}
            tone={counts.unread > 0 ? "emerald" : "slate"}
          />
          <StatCard
            label="Corrections"
            value={counts.correction}
            subtitle={counts.correction > 0 ? "PM revisions requested" : "No pending fixes"}
            icon={<AlertCircle className="h-5 w-5" />}
            tone={counts.correction > 0 ? "rose" : "slate"}
          />
          <StatCard
            label="Deadlines"
            value={counts.deadline}
            subtitle="Dynamic countdown alerts"
            icon={<Clock className="h-5 w-5" />}
            tone={counts.deadline > 0 ? "amber" : "slate"}
          />
        </div>

        {/* Header Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Bell className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Staff Alerts Inbox
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                {counts.unread > 0
                  ? `You have ${counts.unread} unread notification${counts.unread === 1 ? "" : "s"} out of ${counts.total}.`
                  : `All ${counts.total} notification${counts.total === 1 ? "" : "s"} have been read.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => syncAndLoad(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>Sync Alerts</span>
            </button>

            {counts.unread > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition cursor-pointer shadow-xs"
              >
                <CheckCheck className="h-4 w-4" />
                <span>Mark All as Read</span>
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs (exact counts synced with list) */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: "All Alerts", count: counts.total },
            { id: "unread", label: "Unread", count: counts.unread },
            { id: "correction", label: "Corrections Requested", count: counts.correction },
            { id: "deadline", label: "Upcoming Deadlines", count: counts.deadline },
            { id: "approval", label: "PM Approvals", count: counts.approval },
            { id: "task", label: "Tasks & Updates", count: counts.task },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedFilter(tab.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                selectedFilter === tab.id
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  selectedFilter === tab.id
                    ? "bg-slate-800 text-slate-200"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Notifications List */}
        <div className="space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent mx-auto mb-2" />
              <p className="text-xs font-medium">Loading notifications...</p>
            </div>
          ) : filteredNotifs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
              <Bell className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">No notifications in this filter.</p>
              <p className="text-xs text-slate-400 mt-1">You are all caught up!</p>
            </div>
          ) : (
            filteredNotifs.map((item) => {
              const isCorrection = item.type === "correction";
              const isDeadline = item.type === "deadline";
              const isApproval = item.type === "approval";

              const liveDaysRemaining =
                isDeadline && item.dueDate
                  ? calculateDaysRemaining(item.dueDate)
                  : item.daysRemaining ?? null;

              return (
                <article
                  key={item.id}
                  className={`flex flex-col sm:flex-row items-start gap-4 rounded-2xl border p-4.5 transition ${
                    !item.read
                      ? isCorrection
                        ? "border-rose-300 bg-rose-50/40 shadow-xs"
                        : "border-emerald-200 bg-emerald-50/30 shadow-xs"
                      : "border-slate-200/80 bg-white"
                  }`}
                >
                  {/* Icon badge */}
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white mt-0.5">
                    {isCorrection ? (
                      <span className="bg-rose-600 rounded-xl p-2 text-white shadow-xs">
                        <AlertCircle className="h-5 w-5" />
                      </span>
                    ) : isDeadline ? (
                      <span className="bg-amber-500 rounded-xl p-2 text-white shadow-xs">
                        <Clock className="h-5 w-5" />
                      </span>
                    ) : isApproval ? (
                      <span className="bg-emerald-600 rounded-xl p-2 text-white shadow-xs">
                        <CheckCircle2 className="h-5 w-5" />
                      </span>
                    ) : (
                      <span className="bg-blue-600 rounded-xl p-2 text-white shadow-xs">
                        <Sparkles className="h-5 w-5" />
                      </span>
                    )}
                  </span>

                  {/* Content */}
                  <div className="flex-1 min-w-0 space-y-2 w-full">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900">
                        {item.title}
                      </h4>
                      {item.activityCode && (
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                          {item.activityCode}
                        </span>
                      )}
                      {item.projectName && (
                        <span className="text-[11px] font-semibold text-slate-500">
                          · {item.projectName}
                        </span>
                      )}
                      {!item.read && (
                        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-bold text-white tracking-wider">
                          NEW
                        </span>
                      )}
                      {isDeadline && liveDaysRemaining !== null && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            liveDaysRemaining < 0
                              ? "bg-rose-100 text-rose-800"
                              : liveDaysRemaining <= 5
                              ? "bg-amber-100 text-amber-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {liveDaysRemaining < 0
                            ? `${Math.abs(liveDaysRemaining)} day(s) overdue`
                            : liveDaysRemaining === 0
                            ? "Due Today"
                            : `${liveDaysRemaining} day${liveDaysRemaining === 1 ? "" : "s"} left`}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed font-medium">
                      {item.message}
                    </p>

                    {/* Exact PM Correction Instructions Callout */}
                    {isCorrection && item.correctionInstructions && (
                      <div className="rounded-xl border border-rose-200 bg-white/90 p-3 text-xs text-rose-950 space-y-1">
                        <p className="font-bold text-rose-700 flex items-center gap-1.5 text-[11px] uppercase tracking-wide">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          <span>PM Correction Instructions</span>
                        </p>
                        <p className="text-rose-900 leading-relaxed font-medium">
                          &ldquo;{item.correctionInstructions}&rdquo;
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-[11px] text-slate-400 font-medium">
                        {item.timestamp}
                        {item.dueDate ? ` · Deadline: ${item.dueDate}` : ""}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleRead(item)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                            item.read
                              ? "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>{item.read ? "Mark as unread" : "Mark as read"}</span>
                        </button>

                        {(item.actionUrl || item.activityCode) && (
                          <button
                            type="button"
                            onClick={() => handleOpenActivity(item)}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-bold transition cursor-pointer shadow-2xs ${
                              isCorrection
                                ? "bg-rose-600 text-white hover:bg-rose-700"
                                : "bg-emerald-600 text-white hover:bg-emerald-700"
                            }`}
                          >
                            <span>Open Activity</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Delete notification"
                          aria-label="Delete notification"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}
