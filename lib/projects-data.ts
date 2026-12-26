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

export const initialProjects: Project[] = [
  {
    id: "PRJ-001",
    code: "PRJ-001",
    name: "Rural Student Digital Literacy",
    description: "Equipping 12 rural community secondary schools with desktop labs, offline digital education resources, and teacher coding pedagogy.",
    category: "Education & Literacy",
    location: "Bidur, Nuwakot",
    province: "Bagmati Province",
    budget: 1000000,
    spent: 850000,
    progress: 88.5,
    status: "Ongoing",
    startDate: "01 Jan 2026",
    endDate: "30 Jun 2026",
    projectManager: "Sita Sharma",
    targetBeneficiaries: 500,
    targets: [
      { id: "tgt-1", indicator: "Students Certified in Digital Literacy", target: 500, actual: 442, unit: "students", status: "On Track" },
      { id: "tgt-2", indicator: "School Computer Labs Installed", target: 12, actual: 12, unit: "labs", status: "Achieved" },
      { id: "tgt-3", indicator: "Teachers Trained in Scratch/Python", target: 45, actual: 38, unit: "teachers", status: "On Track" },
    ],
    activities: [
      { id: "act-1", code: "ACT-01", title: "Hardware Procurement & Setup", assignedStaff: "Sita Sharma", dueDate: "28 Feb 2026", progress: 100, status: "Completed" },
      { id: "act-2", code: "ACT-02", title: "Teacher Pedagogy Workshops", assignedStaff: "Ramesh Thapa", dueDate: "30 Apr 2026", progress: 85, status: "In Progress" },
      { id: "act-3", code: "ACT-03", title: "Student Examination & Certification", assignedStaff: "Sita Sharma", dueDate: "25 Jun 2026", progress: 20, status: "Pending" },
    ],
    funding: [
      { id: "f-1", donor: "UNESCO Education Fund", pledgedAmount: 1000000, receivedAmount: 1000000, status: "Verified", date: "15 Jan 2026", agreementDoc: "UNESCO_Grant_Agreement.pdf" },
    ],
    expenses: [
      { id: "e-1", code: "EXP-101", title: "12x Refurbished Desktop PCs & Network Switch", category: "Hardware", amount: 320000, date: "12 Jan 2026", submittedBy: "Sita Sharma", status: "Approved" },
      { id: "e-2", code: "EXP-102", title: "Trainer Daily Allowance & Nuwakot Lodging", category: "Training", amount: 65000, date: "18 Feb 2026", submittedBy: "Ramesh Thapa", status: "Approved" },
    ],
    team: [
      { id: "tm-1", name: "Sita Sharma", role: "Project Manager", email: "sita.sharma@sakshya.org.np", phone: "+977 9851023456" },
      { id: "tm-2", name: "Ramesh Thapa", role: "Field Educator", email: "ramesh.thapa@sakshya.org.np", phone: "+977 9841234567" },
    ],
    documents: [
      { id: "doc-1", title: "UNESCO Grant Agreement (Signed)", category: "Legal", fileName: "UNESCO_Agreement_2026.pdf", size: "4.8 MB", date: "05 Jan 2026" },
      { id: "doc-2", title: "Delivery Challan & Lab Receipts", category: "Invoices", fileName: "Nuwakot_Challan_Signed.pdf", size: "2.1 MB", date: "14 Jan 2026" },
    ],
  },
  {
    id: "PRJ-002",
    code: "PRJ-002",
    name: "Women Health Camp",
    description: "Comprehensive rural maternal diagnostics, free ante-natal screening, nutritional supplement distribution, and maternal care counselling.",
    category: "Health & Nutrition",
    location: "Pokhara, Kaski",
    province: "Gandaki Province",
    budget: 600000,
    spent: 450000,
    progress: 40.0,
    status: "Delayed",
    startDate: "15 Feb 2026",
    endDate: "31 Jul 2026",
    projectManager: "Dr. Bishal Adhikari",
    targetBeneficiaries: 1200,
    targets: [
      { id: "tgt-4", indicator: "Mothers Screened & Health Monitored", target: 1200, actual: 480, unit: "mothers", status: "Behind" },
      { id: "tgt-5", indicator: "Nutritional Supplementary Kits Disbursed", target: 1200, actual: 480, unit: "kits", status: "Behind" },
    ],
    activities: [
      { id: "act-4", code: "ACT-04", title: "Maternal Health Screening - Stage 1", assignedStaff: "Dr. Bishal Adhikari", dueDate: "15 Mar 2026", progress: 100, status: "Completed" },
      { id: "act-5", code: "ACT-05", title: "Medical Supplies Distribution", assignedStaff: "Pooja Gurung", dueDate: "25 Apr 2026", progress: 40, status: "In Progress" },
    ],
    funding: [
      { id: "f-2", donor: "UNICEF Maternal Care Grant", pledgedAmount: 600000, receivedAmount: 500000, status: "Verified", date: "05 Feb 2026", agreementDoc: "UNICEF_Maternal_Health.pdf" },
    ],
    expenses: [
      { id: "e-3", code: "EXP-103", title: "Iron Supplements & Nutritional Food Packs", category: "Supplies", amount: 185000, date: "04 Mar 2026", submittedBy: "Dr. Bishal Adhikari", status: "Pending" },
      { id: "e-4", code: "EXP-104", title: "4WD Jeep Rental for Remote Ward Transport", category: "Logistics", amount: 45000, date: "22 Mar 2026", submittedBy: "Pooja Gurung", status: "Pending" },
    ],
    team: [
      { id: "tm-3", name: "Dr. Bishal Adhikari", role: "Project Manager & Health Specialist", email: "dr.bishal@sakshya.org.np", phone: "+977 9861345678" },
      { id: "tm-4", name: "Pooja Gurung", role: "Logistics Coordinator", email: "pooja.gurung@sakshya.org.np", phone: "+977 9801456789" },
    ],
    documents: [
      { id: "doc-3", title: "UNICEF Maternal MOU", category: "Legal", fileName: "UNICEF_MOU_Pokhara.pdf", size: "3.2 MB", date: "06 Feb 2026" },
    ],
  },
  {
    id: "PRJ-003",
    code: "PRJ-003",
    name: "Youth Skills Training",
    description: "Vocational electrical wiring, solar panel maintenance, and digital freelancing skill bootcamps for underprivileged youth.",
    category: "Skills & Livelihood",
    location: "Bharatpur, Chitwan",
    province: "Bagmati Province",
    budget: 800000,
    spent: 200000,
    progress: 20.0,
    status: "Ongoing",
    startDate: "01 Mar 2026",
    endDate: "30 Sep 2026",
    projectManager: "Sita Sharma",
    targetBeneficiaries: 250,
    targets: [
      { id: "tgt-6", indicator: "Youth Completing Technical Certification", target: 250, actual: 50, unit: "trainees", status: "On Track" },
      { id: "tgt-7", indicator: "Apprenticeship Placement Secured", target: 150, actual: 25, unit: "placements", status: "On Track" },
    ],
    activities: [
      { id: "act-6", code: "ACT-06", title: "Trainee Cohort Selection & Orientation", assignedStaff: "Sita Sharma", dueDate: "25 Mar 2026", progress: 100, status: "Completed" },
      { id: "act-7", code: "ACT-07", title: "Technical Workshop Modules 1-4", assignedStaff: "Karan KC", dueDate: "30 Jun 2026", progress: 20, status: "In Progress" },
    ],
    funding: [
      { id: "f-3", donor: "Himalayan Future Foundation", pledgedAmount: 800000, receivedAmount: 400000, status: "Verified", date: "01 Mar 2026", agreementDoc: "HFF_Youth_Grant.pdf" },
    ],
    expenses: [
      { id: "e-5", code: "EXP-105", title: "Training Tools & Multimeter Kits", category: "Equipment", amount: 95000, date: "15 Mar 2026", submittedBy: "Sita Sharma", status: "Approved" },
    ],
    team: [
      { id: "tm-1", name: "Sita Sharma", role: "Project Manager", email: "sita.sharma@sakshya.org.np", phone: "+977 9851023456" },
      { id: "tm-5", name: "Karan KC", role: "Technical Instructor", email: "karan.kc@sakshya.org.np", phone: "+977 9841789012" },
    ],
    documents: [
      { id: "doc-4", title: "Skill Curriculum Syllabus", category: "Technical", fileName: "Chitwan_Vocational_Module.pdf", size: "1.9 MB", date: "02 Mar 2026" },
    ],
  },
  {
    id: "PRJ-004",
    code: "PRJ-004",
    name: "Karnali Safe Drinking Water Initiative",
    description: "Installation of community gravity-flow water filter tanks and solar-powered UV purification stations in high altitude rural settlements.",
    category: "Water & Sanitation",
    location: "Chandannath, Jumla",
    province: "Karnali Province",
    budget: 1500000,
    spent: 1480000,
    progress: 100.0,
    status: "Completed",
    startDate: "01 Aug 2025",
    endDate: "28 Feb 2026",
    projectManager: "Dipendra Shahi",
    targetBeneficiaries: 350,
    targets: [
      { id: "tgt-8", indicator: "Beneficiary Households with Piped Water", target: 350, actual: 362, unit: "households", status: "Achieved" },
      { id: "tgt-9", indicator: "Public Tap-stands Installed", target: 24, actual: 24, unit: "taps", status: "Achieved" },
    ],
    activities: [
      { id: "act-8", code: "ACT-08", title: "Pipeline & Intake Construction", assignedStaff: "Dipendra Shahi", dueDate: "15 Oct 2025", progress: 100, status: "Completed" },
      { id: "act-9", code: "ACT-09", title: "Water Quality Testing & Handover", assignedStaff: "Dipendra Shahi", dueDate: "20 Feb 2026", progress: 100, status: "Completed" },
    ],
    funding: [
      { id: "f-4", donor: "Global Water Trust", pledgedAmount: 1500000, receivedAmount: 1500000, status: "Verified", date: "10 Aug 2025", agreementDoc: "GWT_Karnali_Water_MOU.pdf" },
    ],
    expenses: [
      { id: "e-6", code: "EXP-106", title: "HDPE Pipe Coils & Stainless Taps", category: "Hardware", amount: 410000, date: "10 Feb 2026", submittedBy: "Dipendra Shahi", status: "Approved" },
    ],
    team: [
      { id: "tm-6", name: "Dipendra Shahi", role: "Regional Engineer & Lead", email: "dipendra.shahi@sakshya.org.np", phone: "+977 9871567890" },
    ],
    documents: [
      { id: "doc-5", title: "Water Quality Lab Report", category: "Audit", fileName: "Lab_Cert_Jumla.pdf", size: "3.6 MB", date: "20 Feb 2026" },
    ],
  },
  {
    id: "PRJ-005",
    code: "PRJ-005",
    name: "Climate Resilient Agroforestry",
    description: "Promotion of flood-resilient sapling plantation, organic composting, and riverbank stabilization for smallholder farming cooperatives.",
    category: "Climate & Agriculture",
    location: "Kawasoti, Nawalparasi",
    province: "Lumbini Province",
    budget: 1200000,
    spent: 780000,
    progress: 65.0,
    status: "Ongoing",
    startDate: "01 Jan 2026",
    endDate: "31 Dec 2026",
    projectManager: "Sunita Chaudhary",
    targetBeneficiaries: 400,
    targets: [
      { id: "tgt-10", indicator: "Saplings Planted along Riverbanks", target: 15000, actual: 9000, unit: "saplings", status: "On Track" },
    ],
    activities: [
      { id: "act-10", code: "ACT-10", title: "Seedling Nursery Setup", assignedStaff: "Sunita Chaudhary", dueDate: "15 May 2026", progress: 60, status: "In Progress" },
    ],
    funding: [
      { id: "f-5", donor: "Swiss Agency for Development (SDC)", pledgedAmount: 1200000, receivedAmount: 800000, status: "Verified", date: "15 Jan 2026", agreementDoc: "SDC_Agreement.pdf" },
    ],
    expenses: [
      { id: "e-7", code: "EXP-107", title: "Nursery Seedling Stock & Organic Manure", category: "Agriculture", amount: 150000, date: "28 Feb 2026", submittedBy: "Sunita Chaudhary", status: "Approved" },
    ],
    team: [
      { id: "tm-7", name: "Sunita Chaudhary", role: "Agronomist & Lead", email: "sunita.chaudhary@sakshya.org.np", phone: "+977 9812678901" },
    ],
    documents: [
      { id: "doc-6", title: "Agroforestry Species Guide", category: "Technical", fileName: "Nursery_Manual_SDC.pdf", size: "2.4 MB", date: "10 Jan 2026" },
    ],
  },
  {
    id: "PRJ-006",
    code: "PRJ-006",
    name: "Maternal Child Nutrition Support",
    description: "Post-natal supplementary nutrition feeding sessions and immunization mobilization in remote mountain settlements.",
    category: "Health & Nutrition",
    location: "Gorkha",
    province: "Gandaki Province",
    budget: 750000,
    spent: 750000,
    progress: 100.0,
    status: "Completed",
    startDate: "01 Jul 2025",
    endDate: "31 Dec 2025",
    projectManager: "Dr. Bishal Adhikari",
    targetBeneficiaries: 600,
    targets: [
      { id: "tgt-11", indicator: "Infants Reached with Nutrition Packs", target: 600, actual: 615, unit: "infants", status: "Achieved" },
    ],
    activities: [
      { id: "act-11", code: "ACT-11", title: "Immunization Drives", assignedStaff: "Dr. Bishal Adhikari", dueDate: "20 Dec 2025", progress: 100, status: "Completed" },
    ],
    funding: [
      { id: "f-6", donor: "Global Nutrition Pact", pledgedAmount: 750000, receivedAmount: 750000, status: "Verified", date: "05 Jul 2025", agreementDoc: "GNP_Grant.pdf" },
    ],
    expenses: [],
    team: [
      { id: "tm-3", name: "Dr. Bishal Adhikari", role: "Project Manager", email: "dr.bishal@sakshya.org.np", phone: "+977 9861345678" },
    ],
    documents: [],
  },
  {
    id: "PRJ-007",
    code: "PRJ-007",
    name: "Community Solar Irrigation",
    description: "Off-grid solar pumping system installation for dry-terrace vegetable farming cooperatives.",
    category: "Climate & Agriculture",
    location: "Ramechhap",
    province: "Bagmati Province",
    budget: 900000,
    spent: 405000,
    progress: 45.0,
    status: "Ongoing",
    startDate: "01 Feb 2026",
    endDate: "30 Sep 2026",
    projectManager: "Dipendra Shahi",
    targetBeneficiaries: 180,
    targets: [],
    activities: [],
    funding: [],
    expenses: [],
    team: [],
    documents: [],
  },
  {
    id: "PRJ-008",
    code: "PRJ-008",
    name: "Emergency Flood Relief Infrastructure",
    description: "Rebuilding washed away footbridges and community shelter water points following seasonal flooding.",
    category: "Water & Sanitation",
    location: "Melamchi, Sindhupalchok",
    province: "Bagmati Province",
    budget: 1400000,
    spent: 1400000,
    progress: 100.0,
    status: "Completed",
    startDate: "01 Sep 2025",
    endDate: "31 Jan 2026",
    projectManager: "Dipendra Shahi",
    targetBeneficiaries: 850,
    targets: [],
    activities: [],
    funding: [],
    expenses: [],
    team: [],
    documents: [],
  },
  {
    id: "PRJ-009",
    code: "PRJ-009",
    name: "Remote Ward Telemedicine Station",
    description: "Connecting mountain health posts with central hospitals via high-bandwidth satellite link and video diagnostics.",
    category: "Health & Nutrition",
    location: "Manang",
    province: "Gandaki Province",
    budget: 550000,
    spent: 192500,
    progress: 35.0,
    status: "Ongoing",
    startDate: "01 Mar 2026",
    endDate: "31 Oct 2026",
    projectManager: "Dr. Bishal Adhikari",
    targetBeneficiaries: 300,
    targets: [],
    activities: [],
    funding: [],
    expenses: [],
    team: [],
    documents: [],
  },
  {
    id: "PRJ-010",
    code: "PRJ-010",
    name: "Rural Cooperative Financial Literacy",
    description: "Digital banking, mobile wallet security, and micro-loan bookkeeping workshops for women cooperative leaders.",
    category: "Skills & Livelihood",
    location: "Dhading",
    province: "Bagmati Province",
    budget: 400000,
    spent: 200000,
    progress: 50.0,
    status: "Ongoing",
    startDate: "15 Jan 2026",
    endDate: "15 Jun 2026",
    projectManager: "Sita Sharma",
    targetBeneficiaries: 220,
    targets: [],
    activities: [],
    funding: [],
    expenses: [],
    team: [],
    documents: [],
  },
  {
    id: "PRJ-011",
    code: "PRJ-011",
    name: "Girl Child STEM Fellowship",
    description: "Robotics kits, coding bootcamps, and female mentor pairings for public secondary school students.",
    category: "Education & Literacy",
    location: "Lalitpur",
    province: "Bagmati Province",
    budget: 650000,
    spent: 487500,
    progress: 75.0,
    status: "Ongoing",
    startDate: "01 Jan 2026",
    endDate: "31 Jul 2026",
    projectManager: "Sita Sharma",
    targetBeneficiaries: 150,
    targets: [],
    activities: [],
    funding: [],
    expenses: [],
    team: [],
    documents: [],
  },
  {
    id: "PRJ-012",
    code: "PRJ-012",
    name: "High-Altitude Herbal Cultivation",
    description: "Sustainable wild herb harvesting, nursery cultivation, and fair-trade market linkages for Himalayan growers.",
    category: "Climate & Agriculture",
    location: "Dolpa",
    province: "Karnali Province",
    budget: 850000,
    spent: 255000,
    progress: 30.0,
    status: "Ongoing",
    startDate: "01 Apr 2026",
    endDate: "30 Nov 2026",
    projectManager: "Sunita Chaudhary",
    targetBeneficiaries: 180,
    targets: [],
    activities: [],
    funding: [],
    expenses: [],
    team: [],
    documents: [],
  },
];

export { npr } from "@/lib/format";
