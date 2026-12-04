"use client";

import {
  dedupeStaffNotifications,
  getNotificationCounts,
  getStaffActivities,
  getStaffNotifications,
  getStaffProfile,
  saveStaffNotifications,
  syncNotificationsWithActivities,
  upsertNotificationInList,
  type StaffActivity,
  type StaffNotification,
} from "@/lib/staff-data";

export type NotificationApiResponse = {
  staffEmail: string;
  notifications: StaffNotification[];
  allNotifications: StaffNotification[];
  counts: {
    total: number;
    unread: number;
    correction: number;
    deadline: number;
    approval: number;
    task: number;
  };
  unreadCount: number;
};

function currentStaffEmail(): string {
  return getStaffProfile().email;
}

export async function fetchStaffNotificationsFromBackend(
  filter: string = "all"
): Promise<NotificationApiResponse> {
  const staffEmail = currentStaffEmail();
  const params = new URLSearchParams({
    staffEmail,
    filter,
  });

  try {
    const res = await fetch(`/api/staff/notifications?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as NotificationApiResponse;

    // Keep local cache synchronized (without stripping read state if local already marked read, or trusting backend)
    if (Array.isArray(data.allNotifications)) {
      const merged = mergeLocalReadIfNewer(data.allNotifications);
      saveStaffNotifications(merged);
      const counts = getNotificationCounts(merged);
      return {
        ...data,
        allNotifications: merged,
        counts,
        unreadCount: counts.unread,
      };
    }
    return data;
  } catch {
    const localAll = getStaffNotifications();
    const counts = getNotificationCounts(localAll);
    return {
      staffEmail,
      notifications: localAll,
      allNotifications: localAll,
      counts,
      unreadCount: counts.unread,
    };
  }
}

function mergeLocalReadIfNewer(serverList: StaffNotification[]): StaffNotification[] {
  // Server is source of truth when API succeeds; ensure deduplication
  return dedupeStaffNotifications(serverList);
}

export async function syncActivitiesWithNotificationBackend(
  activities?: StaffActivity[]
): Promise<NotificationApiResponse> {
  const staffEmail = currentStaffEmail();
  const list = activities || getStaffActivities();
  try {
    const res = await fetch("/api/staff/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "syncActivities",
        staffEmail,
        activities: list,
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as NotificationApiResponse;
    saveStaffNotifications(data.allNotifications || data.notifications);
    return data;
  } catch {
    const synced = syncNotificationsWithActivities(
      getStaffNotifications(),
      list,
      staffEmail
    );
    saveStaffNotifications(synced);
    const counts = getNotificationCounts(synced);
    return {
      staffEmail,
      notifications: synced,
      allNotifications: synced,
      counts,
      unreadCount: counts.unread,
    };
  }
}

export async function createOrUpsertStaffNotification(
  payload: Omit<StaffNotification, "id" | "staffEmail"> & { id?: string }
): Promise<StaffNotification[]> {
  const staffEmail = currentStaffEmail();
  const localOptimistic = upsertNotificationInList(getStaffNotifications(), {
    ...payload,
    id: payload.id || `notif-${Date.now()}`,
    staffEmail,
  });
  saveStaffNotifications(localOptimistic);

  try {
    const res = await fetch("/api/staff/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        staffEmail,
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as NotificationApiResponse;
    const updated = data.allNotifications || data.notifications;
    saveStaffNotifications(updated);
    return updated;
  } catch {
    return localOptimistic;
  }
}

export async function toggleNotificationReadStatus(
  id: string,
  read: boolean
): Promise<StaffNotification[]> {
  const staffEmail = currentStaffEmail();
  const localOptimistic = getStaffNotifications().map((n) =>
    n.id === id ? { ...n, read } : n
  );
  saveStaffNotifications(localOptimistic);

  try {
    const res = await fetch("/api/staff/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, read, staffEmail }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as NotificationApiResponse;
    const updated = data.allNotifications || data.notifications;
    saveStaffNotifications(updated);
    return updated;
  } catch {
    return localOptimistic;
  }
}

export async function markAllStaffNotificationsRead(): Promise<StaffNotification[]> {
  const staffEmail = currentStaffEmail();
  const localOptimistic = getStaffNotifications().map((n) => ({
    ...n,
    read: true,
  }));
  saveStaffNotifications(localOptimistic);

  try {
    const res = await fetch("/api/staff/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markAllRead", staffEmail }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as NotificationApiResponse;
    const updated = data.allNotifications || data.notifications;
    saveStaffNotifications(updated);
    return updated;
  } catch {
    return localOptimistic;
  }
}

export async function deleteStaffNotificationById(
  id: string
): Promise<StaffNotification[]> {
  const staffEmail = currentStaffEmail();
  const localOptimistic = getStaffNotifications().filter((n) => n.id !== id);
  saveStaffNotifications(localOptimistic);

  try {
    const params = new URLSearchParams({ id, staffEmail });
    const res = await fetch(`/api/staff/notifications?${params.toString()}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as NotificationApiResponse;
    const updated = data.allNotifications || data.notifications;
    saveStaffNotifications(updated);
    return updated;
  } catch {
    return localOptimistic;
  }
}
