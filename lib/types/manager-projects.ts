import type { DashboardNotice } from "@/lib/types/dashboard";

export type ManagerProjectStatus = "Ongoing" | "Completed" | "Delayed";

export type ManagerProjectCategory =
  | "Education & Literacy"
  | "Health & Nutrition"
  | "Skills & Livelihood"
  | "Water & Sanitation"
  | "Climate & Agriculture"
  | "Environment"
  | "Gender Equality"
  | "Other";

export type ManagerProjectRow = {
  id: string;
  code: string;
  name: string;
  description: string;
  category: ManagerProjectCategory;
  location: string;
  province: string;
  budget: number;
  spent: number;
  progress: number;
  status: ManagerProjectStatus;
  startDate: string;
  endDate: string;
  projectManager: string;
  targetBeneficiaries: number;
};

export type ManagerOption = {
  id: string;
  name: string;
};

export type ManagerProjectsPageData = {
  manager: {
    id: string;
    name: string;
    role: string;
    initials: string;
    avatarUrl?: string;
  };
  notices: DashboardNotice[];
  managers: ManagerOption[];
  projects: ManagerProjectRow[];
};

export type CreateProjectInput = {
  name: string;
  code: string;
  description: string;
  category: ManagerProjectCategory;
  location: string;
  province: string;
  budget: number;
  startDate: string;
  endDate: string;
  managerId: string;
  targetBeneficiaries: number;
};

export type UpdateProjectInput = {
  id: string;
  name: string;
  status: ManagerProjectStatus;
  budget: number;
  location: string;
  endDate: string;
  description: string;
};
