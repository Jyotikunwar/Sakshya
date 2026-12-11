export type AdminOrgStatus = "approved" | "pending" | "suspended" | "rejected";

export type AdminPendingRequest = {
  id: string;
  name: string;
  reg: string;
  date: string;
};

export type AdminOrgRow = {
  id: string;
  name: string;
  reg: string;
  province: string;
  status: AdminOrgStatus;
  projects: number;
  users: number;
  plan: "Paid" | "Free";
};

export type AdminProvinceRow = {
  name: string;
  count: number;
};

export type AdminActivityRow = {
  id: string;
  text: string;
  time: string;
};

export type AdminNoticeRow = {
  id: string;
  text: string;
  time: string;
  read: boolean;
};

export type AdminDashboardData = {
  admin: {
    name: string;
    role: string;
    initials: string;
    avatarUrl?: string;
  };
  stats: {
    registered: number;
    approved: number;
    pending: number;
    suspended: number;
    rejected: number;
    activeLast30Days: number;
    totalUsers: number;
    totalProjects: number;
    paidPlans: number;
  };
  pendingRequests: AdminPendingRequest[];
  organizations: AdminOrgRow[];
  provinces: AdminProvinceRow[];
  recentActivity: AdminActivityRow[];
  notices: AdminNoticeRow[];
};
