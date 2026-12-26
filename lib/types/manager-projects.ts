import type { DashboardNotice } from "@/lib/types/dashboard";
import type {
  MasterTargetLevel,
  MasterTargetUnit,
} from "@/lib/project-master-targets";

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
  district: string;
  province: string;
  budget: number;
  spent: number;
  progress: number;
  status: ManagerProjectStatus;
  startDate: string;
  endDate: string;
  projectManager: string;
  targetBeneficiaries: number;
  masterTargetCount: number;
  masterTargetWeightTotal: number;
  hasMasterTargets: boolean;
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
  nextProjectCodePreview: string;
  projects: ManagerProjectRow[];
};

export type CreateMasterTargetInput = {
  title: string;
  description?: string;
  level: MasterTargetLevel;
  targetValue: number;
  unit: MasterTargetUnit | string;
  weight: number;
  deadline: string;
};

export type CreateProjectInput = {
  name: string;
  description: string;
  category: ManagerProjectCategory;
  location: string;
  district: string;
  province: string;
  budget: number;
  startDate: string;
  endDate: string;
  managerId: string;
  targets: CreateMasterTargetInput[];
};

export type UpdateProjectInput = {
  id: string;
  name: string;
  status: ManagerProjectStatus;
  budget: number;
  location: string;
  district?: string;
  endDate: string;
  description: string;
};
