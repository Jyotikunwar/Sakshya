export type ProjectStatus = "Ongoing" | "Completed" | "Delayed";

export type ProjectCategory =
  | "Education & Literacy"
  | "Health & Nutrition"
  | "Skills & Livelihood"
  | "Water & Sanitation"
  | "Climate & Agriculture";

export type ProjectTarget = {
  id: string;
  indicator: string;
  target: number;
  actual: number;
  unit: string;
  status: "Achieved" | "On Track" | "Behind";
  level?: "Output" | "Outcome";
  weight?: number;
  isMaster?: boolean;
};

export type ProjectActivity = {
  id: string;
  code: string;
  title: string;
  assignedStaff: string;
  dueDate: string;
  progress: number;
  status: "Completed" | "In Progress" | "Pending";
};

export type ProjectFundingRecord = {
  id: string;
  donor: string;
  pledgedAmount: number;
  receivedAmount: number;
  status: "Verified" | "Pending";
  date: string;
  agreementDoc: string;
};

export type ProjectExpenseRecord = {
  id: string;
  code: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  submittedBy: string;
  status: "Approved" | "Pending";
};

export type ProjectTeamMember = {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
};

export type ProjectDocument = {
  id: string;
  title: string;
  category: string;
  fileName: string;
  size: string;
  date: string;
};

export type Project = {
  id: string;
  code: string;
  name: string;
  description: string;
  category: ProjectCategory;
  location: string;
  district?: string;
  province: string;
  budget: number;
  spent: number;
  progress: number;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  projectManager: string;
  targetBeneficiaries: number;
  hasMasterTargets?: boolean;
  masterTargetCount?: number;
  targets: ProjectTarget[];
  activities: ProjectActivity[];
  funding: ProjectFundingRecord[];
  expenses: ProjectExpenseRecord[];
  team: ProjectTeamMember[];
  documents: ProjectDocument[];
};

export { npr } from "@/lib/format";
