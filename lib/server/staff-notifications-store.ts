import {
  buildInitialNotificationsForStaff,
  dedupeStaffNotifications,
  getNotificationCounts,
  getNotificationDedupeKey,
  initialStaffActivities,
  initialStaffProfile,
  syncNotificationsWithActivities,
  upsertNotificationInList,
  type StaffActivity,
  type StaffNotification,
} from "@/lib/staff-data";

type StaffNotificationBucket = {
  notifications: StaffNotification[];
  activities: StaffActivity[];
  dismissedKeys: Set<string>;
};

type GlobalStore = typeof globalThis & {
  __sakshyaStaffNotificationStore?: Map<string, StaffNotificationBucket>;
};

function getStoreMap(): Map<string, StaffNotificationBucket> {
  const g = globalThis as GlobalStore;
  if (!g.__sakshyaStaffNotificationStore) {
    g.__sakshyaStaffNotificationStore = new Map();
  }
  return g.__sakshyaStaffNotificationStore;
}

function normalizeEmail(staffEmail?: string | null): string {
  const trimmed = (staffEmail || "").trim().toLowerCase();
  return trimmed || initialStaffProfile.email.toLowerCase();
}

function getBucket(staffEmail?: string | null): StaffNotificationBucket {
  const email = normalizeEmail(staffEmail);
  const store = getStoreMap();
  let bucket = store.get(email);

  if (!bucket) {
    const isDefaultStaff = email === initialStaffProfile.email.toLowerCase();
    const activities = isDefaultStaff ? [...initialStaffActivities] : [];
    const notifications = isDefaultStaff
      ? buildInitialNotificationsForStaff(email)
      : [];
    bucket = {
      notifications,
      activities,
      dismissedKeys: new Set<string>(),
    };
    store.set(email, bucket);
  }

  return bucket;
}

function refreshBucket(email: string, bucket: StaffNotificationBucket) {
  bucket.notifications = syncNotificationsWithActivities(
    bucket.notifications,
    bucket.activities,
    email,
    bucket.dismissedKeys
  );
  return bucket.notifications;
}

export function filterNotificationsByType(
  list: StaffNotification[],
  filter?: string | null
): StaffNotification[] {
  const f = (filter || "all").toLowerCase();
  if (f === "unread") return list.filter((n) => !n.read);
  if (f === "correction") return list.filter((n) => n.type === "correction");
  if (f === "deadline") return list.filter((n) => n.type === "deadline");
  if (f === "approval") return list.filter((n) => n.type === "approval");
  if (f === "task") return list.filter((n) => n.type === "task");
  return list;
}

export function getServerStaffNotifications(
  staffEmail?: string | null,
  filter?: string | null
) {
  const email = normalizeEmail(staffEmail);
  const bucket = getBucket(email);
  const allNotifications = refreshBucket(email, bucket);
  const counts = getNotificationCounts(allNotifications);
  const filtered = filterNotificationsByType(allNotifications, filter);

  return {
    staffEmail: email,
    notifications: filtered,
    allNotifications,
    counts,
    unreadCount: counts.unread,
  };
}

export function createOrUpsertServerNotification(
  staffEmail: string | null | undefined,
  incoming: Omit<StaffNotification, "id"> & { id?: string }
) {
  const email = normalizeEmail(staffEmail || incoming.staffEmail);
  const bucket = getBucket(email);

  const notification: StaffNotification = {
    ...incoming,
    id:
      incoming.id ||
      `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    staffEmail: email,
    read: incoming.read ?? false,
    timestamp: incoming.timestamp || "Just now",
  };

  const key = getNotificationDedupeKey(notification);
  bucket.dismissedKeys.delete(key);
  bucket.notifications = dedupeStaffNotifications(
    upsertNotificationInList(bucket.notifications, notification)
  );
  const allNotifications = refreshBucket(email, bucket);
  const counts = getNotificationCounts(allNotifications);

  return {
    staffEmail: email,
    notification,
    notifications: allNotifications,
    counts,
    unreadCount: counts.unread,
  };
}

export function syncServerActivities(
  staffEmail: string | null | undefined,
  activities: StaffActivity[]
) {
  const email = normalizeEmail(staffEmail);
  const bucket = getBucket(email);
  bucket.activities = activities;
  const allNotifications = refreshBucket(email, bucket);
  const counts = getNotificationCounts(allNotifications);

  return {
    staffEmail: email,
    notifications: allNotifications,
    counts,
    unreadCount: counts.unread,
  };
}

export function setServerNotificationRead(
  staffEmail: string | null | undefined,
  id: string,
  read: boolean
) {
  const email = normalizeEmail(staffEmail);
  const bucket = getBucket(email);
  bucket.notifications = bucket.notifications.map((n) =>
    n.id === id ? { ...n, read } : n
  );
  const allNotifications = refreshBucket(email, bucket);
  const counts = getNotificationCounts(allNotifications);

  return {
    staffEmail: email,
    notifications: allNotifications,
    counts,
    unreadCount: counts.unread,
  };
}

export function markAllServerNotificationsRead(
  staffEmail: string | null | undefined
) {
  const email = normalizeEmail(staffEmail);
  const bucket = getBucket(email);
  bucket.notifications = bucket.notifications.map((n) => ({
    ...n,
    read: true,
  }));
  const allNotifications = refreshBucket(email, bucket);
  const counts = getNotificationCounts(allNotifications);

  return {
    staffEmail: email,
    notifications: allNotifications,
    counts,
    unreadCount: counts.unread,
  };
}

export function deleteServerNotification(
  staffEmail: string | null | undefined,
  id: string
) {
  const email = normalizeEmail(staffEmail);
  const bucket = getBucket(email);
  const target = bucket.notifications.find((n) => n.id === id);
  if (target) {
    bucket.dismissedKeys.add(getNotificationDedupeKey(target));
  }
  bucket.notifications = bucket.notifications.filter((n) => n.id !== id);
  const allNotifications = refreshBucket(email, bucket);
  const counts = getNotificationCounts(allNotifications);

  return {
    staffEmail: email,
    notifications: allNotifications,
    counts,
    unreadCount: counts.unread,
  };
}
