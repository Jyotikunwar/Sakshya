// SAKSHYA Staff Portal Data Store & Client State
// Persona: Ramesh Thapa (Field Officer & Digital Literacy Trainer)

export type StaffTaskStatus =
  | "In Progress"
  | "Pending Review"
  | "Needs Correction"
  | "Completed"
  | "Assigned";

export type StaffEvidence = {
  id: string;
  title: string;
  fileName: string;
  fileType: "Photo" | "PDF Document" | "Attendance Sheet" | "Spreadsheet" | "Voucher / Bill";
  url: string;
  caption: string;
  uploadedAt: string;
  location?: string;
  status: "Confirmed" | "Pending Review" | "Rejected";
  rejectionReason?: string;
};

export type StaffWorkUpdate = {
  id: string;
  date: string;
  note: string;
  submittedBy: string;
  resultIncrement?: number;
  status?: "Pending Review" | "Confirmed" | "Rejected";
};

export type StaffActivity = {
  id: string;
  code: string;
  title: string;
  projectId: string;
  projectName: string;
  projectManager: string;
  assignedStaff: string;
  startDate: string;
  dueDate: string;
  targetIndicator: string;
  targetValue: number;
  currentActual: number;
  unit: string;
  status: StaffTaskStatus;
  description: string;
  location: string;
  workUpdates: StaffWorkUpdate[];
  evidenceFiles: StaffEvidence[];
  correctionNote?: string;
  history: {
    id: string;
    date: string;
    title: string;
    description: string;
  }[];
};

export type StaffProject = {
  id: string;
  code: string;
  name: string;
  category: string;
  location: string;
  province: string;
  projectManager: string;
  pmEmail: string;
  pmPhone: string;
  staffRole: string;
  progress: number;
  startDate: string;
  endDate: string;
  description: string;
  objectives: string[];
  targets: {
    indicator: string;
    target: number;
    actual: number;
    unit: string;
    progressPercent: number;
  }[];
};

export type StaffNotification = {
  id: string;
  staffEmail?: string;
  title: string;
  message: string;
  timestamp: string;
  type: "task" | "correction" | "approval" | "deadline" | "system";
  read: boolean;
  activityCode?: string;
  activityTitle?: string;
  projectName?: string;
  correctionInstructions?: string;
  dueDate?: string;
  daysRemaining?: number;
  actionUrl?: string;
  dedupeKey?: string;
};

export type StaffProfile = {
  name: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  district: string;
  province: string;
  avatarUrl: string;
  bio: string;
  joinedDate: string;
  notifications: {
    taskAssigned: boolean;
    pmApproved: boolean;
    correctionRequested: boolean;
    deadlineAlerts: boolean;
    emailSummary: boolean;
  };
};

/* -------------------------------------------------------------------------- */
/* Initial Mock Data                                                          */
/* -------------------------------------------------------------------------- */

export const initialStaffProfile: StaffProfile = {
  name: "Ramesh Thapa",
  email: "ramesh.thapa@sakshya.org.np",
  phone: "+977 9841234567",
  designation: "Field Officer & Digital Trainer",
  department: "Field Operations & ICT Education",
  district: "Bidur, Nuwakot",
  province: "Bagmati Province",
  avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
  bio: "Experienced community educator and ICT field coordinator managing digital lab deployments and teacher training programs in rural secondary schools of Nuwakot.",
  joinedDate: "January 2025",
  notifications: {
    taskAssigned: true,
    pmApproved: true,
    correctionRequested: true,
    deadlineAlerts: true,
    emailSummary: false,
  },
};

export const initialStaffProjects: StaffProject[] = [
  {
    id: "PRJ-001",
    code: "PRJ-001",
    name: "Rural Student Digital Literacy",
    category: "Education & Literacy",
    location: "Bidur & Trishuli, Nuwakot",
    province: "Bagmati Province",
    projectManager: "Sita Sharma",
    pmEmail: "sita.sharma@sakshya.org.np",
    pmPhone: "+977 9851122334",
    staffRole: "Lead Field Trainer & Lab Deployment Officer",
    progress: 88.5,
    startDate: "01 Jan 2026",
    endDate: "30 Jun 2026",
    description: "Equipping 12 rural community secondary schools with desktop labs, offline digital education resources, and teacher coding pedagogy.",
    objectives: [
      "Set up 12 functional computer laboratories with local offline servers.",
      "Train 45 rural school teachers to teach basic typing and programming.",
      "Equip 500 Grade-8 students with hands-on digital literacy and spreadsheet competence.",
      "Conduct safe internet and parent-teacher awareness orientations.",
    ],
    targets: [
      {
        indicator: "Students Certified in Digital Literacy",
        target: 500,
        actual: 442,
        unit: "students",
        progressPercent: 88,
      },
      {
        indicator: "School Computer Labs Installed",
        target: 12,
        actual: 12,
        unit: "labs",
        progressPercent: 100,
      },
      {
        indicator: "Teachers Trained in Scratch/Python",
        target: 45,
        actual: 38,
        unit: "teachers",
        progressPercent: 84,
      },
      {
        indicator: "Parents Oriented on Cyber Safety",
        target: 150,
        actual: 165,
        unit: "parents",
        progressPercent: 110,
      },
    ],
  },
  {
    id: "PRJ-002",
    code: "PRJ-002",
    name: "Community Health & Nutrition Camp",
    category: "Health & Nutrition",
    location: "Benighat, Dhading",
    province: "Bagmati Province",
    projectManager: "Sita Sharma",
    pmEmail: "sita.sharma@sakshya.org.np",
    pmPhone: "+977 9851122334",
    staffRole: "Field Data & Tablet Support Officer",
    progress: 72.0,
    startDate: "15 Jan 2026",
    endDate: "15 Jul 2026",
    description: "Mobile maternal screening clinics and vital malnutrition screening camps across rural health posts in Dhading.",
    objectives: [
      "Screen 1,200 expectant mothers for vital health and nutrition indicators.",
      "Train 30 community health volunteers on mobile digital data collection.",
      "Provide therapeutic food supplements to malnourished infants.",
    ],
    targets: [
      {
        indicator: "Mothers Screened for Health Vitals",
        target: 1200,
        actual: 1040,
        unit: "mothers",
        progressPercent: 87,
      },
      {
        indicator: "Health Volunteers Trained",
        target: 30,
        actual: 28,
        unit: "volunteers",
        progressPercent: 93,
      },
    ],
  },
];

export const initialStaffActivities: StaffActivity[] = [
  {
    id: "act-2",
    code: "ACT-02",
    title: "Trainer Training for Rural School Teachers",
    projectId: "PRJ-001",
    projectName: "Rural Student Digital Literacy",
    projectManager: "Sita Sharma",
    assignedStaff: "Ramesh Thapa",
    startDate: "27 Sep 2026",
    dueDate: "16 Dec 2026",
    targetIndicator: "Teachers Trained in Scratch/Python",
    targetValue: 45,
    currentActual: 38,
    unit: "teachers",
    status: "In Progress",
    description: "Conduct training workshops for school teachers to independently deliver digital literacy and basic coding curriculum to students.",
    location: "Trishuli Training Center, Nuwakot",
    workUpdates: [
      {
        id: "w-2",
        date: "20 Nov 2026",
        note: "Phase 1 practical teacher pedagogy sessions completed with 18 local teachers from 6 schools.",
        submittedBy: "Ramesh Thapa",
        resultIncrement: 18,
        status: "Confirmed",
      },
      {
        id: "w-2b",
        date: "26 Nov 2026",
        note: "Phase 2 workshop commenced with 20 teachers from Bidur valley schools.",
        submittedBy: "Ramesh Thapa",
        resultIncrement: 20,
        status: "Confirmed",
      },
    ],
    evidenceFiles: [
      {
        id: "e-2a",
        title: "Teacher Training Workshop Session",
        fileName: "Teacher_Training_Nuwakot.jpg",
        fileType: "Photo",
        url: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80",
        caption: "Hands-on pedagogy training delivered to Nuwakot mathematics and science teachers.",
        uploadedAt: "20 Nov 2026",
        location: "Trishuli, Nuwakot",
        status: "Confirmed",
      },
      {
        id: "e-2b",
        title: "Signed Teacher Attendance Roster - Batch 1",
        fileName: "Teacher_Attendance_Batch1_Signed.pdf",
        fileType: "Attendance Sheet",
        url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
        caption: "Official participant attendance sheet signed by 18 secondary school teachers.",
        uploadedAt: "20 Nov 2026",
        location: "Trishuli Training Center",
        status: "Confirmed",
      },
    ],
    history: [
      {
        id: "h-1",
        date: "27 Sep 2026",
        title: "Task Assigned",
        description: "Activity assigned to Ramesh Thapa by PM Sita Sharma.",
      },
      {
        id: "h-2",
        date: "20 Nov 2026",
        title: "Progress Submitted (+18 Teachers)",
        description: "Ramesh Thapa submitted Phase 1 completion note and verified attendance sheets.",
      },
      {
        id: "h-3",
        date: "22 Nov 2026",
        title: "Approved by PM Sita Sharma",
        description: "PM reviewed and confirmed actual progress update.",
      },
    ],
  },
  {
    id: "act-3",
    code: "ACT-03",
    title: "Hands-on Student Coding & Literacy Classes",
    projectId: "PRJ-001",
    projectName: "Rural Student Digital Literacy",
    projectManager: "Sita Sharma",
    assignedStaff: "Ramesh Thapa",
    startDate: "10 Jan 2026",
    dueDate: "30 Apr 2026",
    targetIndicator: "Students Certified in Digital Literacy",
    targetValue: 500,
    currentActual: 442,
    unit: "students",
    status: "Pending Review",
    description: "Deliver weekly classroom practical computer logic and digital typing classes for Grade-8 students in participating schools.",
    location: "Nuwakot Secondary School Lab 2",
    workUpdates: [
      {
        id: "w-3",
        date: "Today at 10:30 AM",
        note: "Weekly student lab classes completed across 4 schools. 50 new Grade-8 students completed the module on basic spreadsheets and document preparation.",
        submittedBy: "Ramesh Thapa",
        resultIncrement: 50,
        status: "Pending Review",
      },
    ],
    evidenceFiles: [
      {
        id: "e-3a",
        title: "Classroom Hands-on Computer Session Field Photo",
        fileName: "Student_Lab_Session4.jpg",
        fileType: "Photo",
        url: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=900&q=80",
        caption: "Students actively practicing spreadsheets and typing in lab session 4.",
        uploadedAt: "Today at 10:45 AM",
        location: "Bidur, Nuwakot",
        status: "Pending Review",
      },
      {
        id: "e-3b",
        title: "Grade-8 Computer Logic Practical Class Attendance Sheet",
        fileName: "Grade8_Attendance_Signed.pdf",
        fileType: "Attendance Sheet",
        url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
        caption: "Attendance ledger for 24 Grade-8 students certified by instructor.",
        uploadedAt: "Today at 10:30 AM",
        location: "Lab 2, Bidur",
        status: "Pending Review",
      },
    ],
    history: [
      {
        id: "h-4",
        date: "10 Jan 2026",
        title: "Activity Commenced",
        description: "Student semester practical classes initiated across 4 schools.",
      },
      {
        id: "h-5",
        date: "Today",
        title: "Submitted for PM Review",
        description: "Ramesh Thapa submitted practical classes progress note (+50 students) and 2 verification documents.",
      },
    ],
  },
  {
    id: "act-8",
    code: "ACT-08",
    title: "School Digital Library Installation & Verification",
    projectId: "PRJ-001",
    projectName: "Rural Student Digital Literacy",
    projectManager: "Sita Sharma",
    assignedStaff: "Ramesh Thapa",
    startDate: "15 Oct 2026",
    dueDate: "10 Dec 2026",
    targetIndicator: "School Computer Labs Installed",
    targetValue: 12,
    currentActual: 10,
    unit: "labs",
    status: "Needs Correction",
    description: "Install offline e-Pustakalaya digital library mirrors on local server in 2 secondary schools and verify local network connectivity.",
    location: "Shree Saraswati Secondary School, Bidur",
    correctionNote:
      "The server diagnostic log screenshot is illegible and the principal sign-off voucher is missing an official school stamp. Please re-upload legible photos and signed stamp voucher.",
    workUpdates: [
      {
        id: "w-8",
        date: "24 Nov 2026",
        note: "Configured offline server cache and local Wi-Fi router for intranet e-library access.",
        submittedBy: "Ramesh Thapa",
        status: "Rejected",
      },
    ],
    evidenceFiles: [
      {
        id: "e-8a",
        title: "Server Diagnostic Log (Blurry)",
        fileName: "server_diagnostic_screenshot.jpg",
        fileType: "Photo",
        url: "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=900&q=80",
        caption: "Server diagnostic console output.",
        uploadedAt: "24 Nov 2026",
        location: "Bidur, Nuwakot",
        status: "Rejected",
        rejectionReason: "Screenshot is low resolution and illegible; cannot verify IP and service uptime.",
      },
    ],
    history: [
      {
        id: "h-6",
        date: "15 Oct 2026",
        title: "Task Assigned",
        description: "Activity assigned to Ramesh Thapa.",
      },
      {
        id: "h-7",
        date: "24 Nov 2026",
        title: "Update Submitted",
        description: "Ramesh Thapa submitted server setup evidence.",
      },
      {
        id: "h-8",
        date: "25 Nov 2026",
        title: "Correction Requested by PM",
        description: "PM Sita Sharma rejected submission: Server log illegible, principal stamp missing.",
      },
    ],
  },
  {
    id: "act-9",
    code: "ACT-09",
    title: "Mid-Term Student Practical Assessment",
    projectId: "PRJ-001",
    projectName: "Rural Student Digital Literacy",
    projectManager: "Sita Sharma",
    assignedStaff: "Ramesh Thapa",
    startDate: "20 Nov 2026",
    dueDate: "05 Dec 2026",
    targetIndicator: "Students Certified in Digital Literacy",
    targetValue: 200,
    currentActual: 0,
    unit: "students",
    status: "In Progress",
    description: "Administer 45-minute practical spreadsheet and word processing test for Grade 8 students to evaluate digital literacy retention.",
    location: "Trishuli Secondary School, Nuwakot",
    workUpdates: [
      {
        id: "w-9",
        date: "25 Nov 2026",
        note: "Assessment question rubrics and testing terminals prepared in Lab 1.",
        submittedBy: "Ramesh Thapa",
        status: "Confirmed",
      },
    ],
    evidenceFiles: [],
    history: [
      {
        id: "h-9",
        date: "20 Nov 2026",
        title: "Task Assigned",
        description: "Activity assigned by PM Sita Sharma.",
      },
    ],
  },
  {
    id: "act-10",
    code: "ACT-10",
    title: "Parent-Teacher Digital Safety Orientation",
    projectId: "PRJ-001",
    projectName: "Rural Student Digital Literacy",
    projectManager: "Sita Sharma",
    assignedStaff: "Ramesh Thapa",
    startDate: "01 Nov 2026",
    dueDate: "20 Nov 2026",
    targetIndicator: "Parents Oriented on Cyber Safety",
    targetValue: 150,
    currentActual: 165,
    unit: "parents",
    status: "Completed",
    description: "Community awareness gathering explaining safe online learning and cyber safety for guardians.",
    location: "Community Hall, Bidur",
    workUpdates: [
      {
        id: "w-10",
        date: "19 Nov 2026",
        note: "Completed 2 community hall sessions with 165 parents attending. Handed out safety brochures in Nepali.",
        submittedBy: "Ramesh Thapa",
        resultIncrement: 165,
        status: "Confirmed",
      },
    ],
    evidenceFiles: [
      {
        id: "e-10a",
        title: "Community Hall Awareness Session",
        fileName: "Parent_Orientation_Bidur.jpg",
        fileType: "Photo",
        url: "https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?auto=format&fit=crop&w=900&q=80",
        caption: "165 community parents attending internet safety orientation.",
        uploadedAt: "19 Nov 2026",
        location: "Bidur Community Hall",
        status: "Confirmed",
      },
    ],
    history: [
      {
        id: "h-10",
        date: "01 Nov 2026",
        title: "Activity Assigned",
        description: "Activity assigned by PM Sita Sharma.",
      },
      {
        id: "h-11",
        date: "19 Nov 2026",
        title: "Evidence Submitted",
        description: "Ramesh Thapa uploaded photo proof and roster.",
      },
      {
        id: "h-12",
        date: "20 Nov 2026",
        title: "Verified by PM",
        description: "PM Sita Sharma approved actual result (+165 parents) and closed activity as Completed.",
      },
    ],
  },
];

const MONTHS_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

export function parseStaffDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.trim().split(/\s+/);
  if (parts.length !== 3) {
    const fallback = new Date(dateStr);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  const day = parseInt(parts[0], 10);
  const monthIdx = MONTHS_MAP[parts[1].slice(0, 3).toLowerCase()];
  const year = parseInt(parts[2], 10);
  if (Number.isNaN(day) || monthIdx === undefined || Number.isNaN(year)) {
    return null;
  }
  return new Date(year, monthIdx, day);
}

export function calculateDaysRemaining(
  dueDateStr: string,
  referenceDate: Date = new Date()
): number | null {
  const due = parseStaffDate(dueDateStr);
  if (!due) return null;
  const dueStart = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const refStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  return Math.round((dueStart.getTime() - refStart.getTime()) / 86400000);
}

export function formatDeadlinePhrase(daysRemaining: number): string {
  if (daysRemaining < 0) {
    const overdue = Math.abs(daysRemaining);
    return `overdue by ${overdue} day${overdue === 1 ? "" : "s"}`;
  }
  if (daysRemaining === 0) return "due today";
  if (daysRemaining === 1) return "due tomorrow (1 day remaining)";
  return `due in ${daysRemaining} days`;
}

export function getNotificationDedupeKey(n: StaffNotification): string {
  if (n.dedupeKey) return n.dedupeKey;
  return `${n.type}:${n.activityCode || "general"}:${n.title.toLowerCase().trim()}`;
}

export function dedupeStaffNotifications(
  list: StaffNotification[]
): StaffNotification[] {
  const seen = new Map<string, StaffNotification>();
  for (const item of list) {
    const key = getNotificationDedupeKey(item);
    const normalized: StaffNotification = {
      ...item,
      dedupeKey: key,
      actionUrl:
        item.actionUrl ||
        (item.activityCode
          ? item.type === "correction"
            ? `/staff/activities?code=${item.activityCode}&submit=true`
            : `/staff/activities?code=${item.activityCode}`
          : undefined),
    };
    if (!seen.has(key)) {
      seen.set(key, normalized);
    }
  }
  return Array.from(seen.values());
}

export function upsertNotificationInList(
  list: StaffNotification[],
  incoming: StaffNotification
): StaffNotification[] {
  const key = getNotificationDedupeKey(incoming);
  const normalized: StaffNotification = {
    ...incoming,
    dedupeKey: key,
    actionUrl:
      incoming.actionUrl ||
      (incoming.activityCode
        ? incoming.type === "correction"
          ? `/staff/activities?code=${incoming.activityCode}&submit=true`
          : `/staff/activities?code=${incoming.activityCode}`
        : undefined),
  };
  const filtered = list.filter((item) => getNotificationDedupeKey(item) !== key);
  return [normalized, ...filtered];
}

export function getNotificationCounts(list: StaffNotification[]) {
  return {
    total: list.length,
    unread: list.filter((n) => !n.read).length,
    correction: list.filter((n) => n.type === "correction").length,
    deadline: list.filter((n) => n.type === "deadline").length,
    approval: list.filter((n) => n.type === "approval").length,
    task: list.filter((n) => n.type === "task").length,
  };
}

export function syncNotificationsWithActivities(
  existing: StaffNotification[],
  activities: StaffActivity[],
  staffEmail: string = initialStaffProfile.email,
  dismissedKeys: Set<string> = new Set(),
  referenceDate: Date = new Date()
): StaffNotification[] {
  let result: StaffNotification[] = dedupeStaffNotifications(existing).map((n) => ({
    ...n,
    staffEmail: n.staffEmail || staffEmail,
  }));

  const activityMap = new Map(activities.map((a) => [a.code, a]));

  // 1. Update existing notifications with accurate activity data & remove stale correction/deadline notices for completed/submitted tasks
  result = result
    .filter((n) => {
      if (!n.activityCode) return true;
      const act = activityMap.get(n.activityCode);
      if (!act) return true;
      if (n.type === "deadline" && (act.status === "Completed" || act.status === "Pending Review")) {
        return false;
      }
      if (n.type === "correction" && act.status !== "Needs Correction") {
        return false;
      }
      return true;
    })
    .map((n) => {
      if (!n.activityCode) return n;
      const act = activityMap.get(n.activityCode);
      if (!act) return n;

      if (n.type === "correction" && act.status === "Needs Correction") {
        return {
          ...n,
          activityTitle: act.title,
          projectName: act.projectName,
          correctionInstructions: act.correctionNote || n.correctionInstructions,
          message: `PM ${act.projectManager} requested revision on ${act.code} (${act.title}) in ${act.projectName}.`,
          actionUrl: `/staff/activities?code=${act.code}&submit=true`,
          dedupeKey: `correction:${act.code}`,
        };
      }

      if (n.type === "deadline") {
        const days = calculateDaysRemaining(act.dueDate, referenceDate);
        const phrase = days !== null ? formatDeadlinePhrase(days) : `due on ${act.dueDate}`;
        return {
          ...n,
          activityTitle: act.title,
          projectName: act.projectName,
          dueDate: act.dueDate,
          daysRemaining: days ?? undefined,
          message: `${act.code} (${act.title}) is ${phrase} (${act.dueDate}). Current progress: ${act.currentActual} / ${act.targetValue} ${act.unit}.`,
          actionUrl: `/staff/activities?code=${act.code}`,
          dedupeKey: `deadline:${act.code}`,
        };
      }

      if (n.type === "approval" && act.status === "Completed") {
        const pct = act.targetValue > 0 ? Math.round((act.currentActual / act.targetValue) * 100) : 100;
        return {
          ...n,
          activityTitle: act.title,
          projectName: act.projectName,
          message: `PM ${act.projectManager} verified and approved ${act.code} (${act.title}) with ${act.currentActual} / ${act.targetValue} ${act.unit} (${pct}%).`,
          actionUrl: `/staff/activities?code=${act.code}`,
        };
      }

      return {
        ...n,
        activityTitle: n.activityTitle || act.title,
        projectName: n.projectName || act.projectName,
      };
    });

  // 2. Dynamically generate/update deadline reminders for active tasks due within 21 days (or overdue)
  const existingByKey = new Map<string, StaffNotification>(
    result.map((n) => [getNotificationDedupeKey(n), n])
  );

  for (const act of activities) {
    if (act.status !== "In Progress" && act.status !== "Needs Correction" && act.status !== "Assigned") {
      continue;
    }

    // Ensure active Needs Correction always has a notification unless explicitly dismissed
    if (act.status === "Needs Correction" && act.correctionNote) {
      const corrKey = `correction:${act.code}`;
      if (!existingByKey.has(corrKey) && !dismissedKeys.has(corrKey)) {
        const corrNotif: StaffNotification = {
          id: `notif-correction-${act.code.toLowerCase()}`,
          staffEmail,
          title: "Correction Requested by PM",
          message: `PM ${act.projectManager} requested revision on ${act.code} (${act.title}) in ${act.projectName}.`,
          correctionInstructions: act.correctionNote,
          timestamp: "1 hour ago",
          type: "correction",
          read: false,
          activityCode: act.code,
          activityTitle: act.title,
          projectName: act.projectName,
          dueDate: act.dueDate,
          actionUrl: `/staff/activities?code=${act.code}&submit=true`,
          dedupeKey: corrKey,
        };
        result = upsertNotificationInList(result, corrNotif);
        existingByKey.set(corrKey, corrNotif);
      }
    }

    const days = calculateDaysRemaining(act.dueDate, referenceDate);
    if (days !== null && days <= 21) {
      const deadlineKey = `deadline:${act.code}`;
      if (!existingByKey.has(deadlineKey) && !dismissedKeys.has(deadlineKey)) {
        const phrase = formatDeadlinePhrase(days);
        const deadlineNotif: StaffNotification = {
          id: `notif-deadline-${act.code.toLowerCase()}`,
          staffEmail,
          title: days < 0 ? "Overdue Activity Reminder" : "Upcoming Deadline Reminder",
          message: `${act.code} (${act.title}) is ${phrase} (${act.dueDate}). Current progress: ${act.currentActual} / ${act.targetValue} ${act.unit}.`,
          timestamp: days <= 5 ? "Today" : "Recently updated",
          type: "deadline",
          read: days > 7,
          activityCode: act.code,
          activityTitle: act.title,
          projectName: act.projectName,
          dueDate: act.dueDate,
          daysRemaining: days,
          actionUrl: `/staff/activities?code=${act.code}`,
          dedupeKey: deadlineKey,
        };
        result = [...result, deadlineNotif];
        existingByKey.set(deadlineKey, deadlineNotif);
      }
    }
  }

  return dedupeStaffNotifications(result);
}

export function buildInitialNotificationsForStaff(
  staffEmail: string = initialStaffProfile.email,
  referenceDate: Date = new Date()
): StaffNotification[] {
  const act8 = initialStaffActivities.find((a) => a.code === "ACT-08");
  const act9 = initialStaffActivities.find((a) => a.code === "ACT-09");
  const act3 = initialStaffActivities.find((a) => a.code === "ACT-03");
  const act10 = initialStaffActivities.find((a) => a.code === "ACT-10");

  const act9Days = act9 ? calculateDaysRemaining(act9.dueDate, referenceDate) : null;
  const act8Days = act8 ? calculateDaysRemaining(act8.dueDate, referenceDate) : null;

  const base: StaffNotification[] = [
    {
      id: "notif-1",
      staffEmail,
      title: "Correction Requested by PM",
      message: `PM ${act8?.projectManager || "Sita Sharma"} requested revision on ACT-08 (${act8?.title || "School Digital Library Installation & Verification"}) in ${act8?.projectName || "Rural Student Digital Literacy"}.`,
      correctionInstructions:
        act8?.correctionNote ||
        "The server diagnostic log screenshot is illegible and the principal sign-off voucher is missing an official school stamp. Please re-upload legible photos and signed stamp voucher.",
      timestamp: "1 hour ago",
      type: "correction",
      read: false,
      activityCode: "ACT-08",
      activityTitle: act8?.title,
      projectName: act8?.projectName,
      dueDate: act8?.dueDate,
      actionUrl: "/staff/activities?code=ACT-08&submit=true",
      dedupeKey: "correction:ACT-08",
    },
    {
      id: "notif-2",
      staffEmail,
      title: "Upcoming Deadline Reminder",
      message: `ACT-09 (${act9?.title || "Mid-Term Student Practical Assessment"}) is ${act9Days !== null ? formatDeadlinePhrase(act9Days) : "due soon"} (${act9?.dueDate || "05 Dec 2026"}). Current progress: ${act9?.currentActual ?? 0} / ${act9?.targetValue ?? 200} ${act9?.unit || "students"}.`,
      timestamp: "3 hours ago",
      type: "deadline",
      read: false,
      activityCode: "ACT-09",
      activityTitle: act9?.title,
      projectName: act9?.projectName,
      dueDate: act9?.dueDate || "05 Dec 2026",
      daysRemaining: act9Days ?? undefined,
      actionUrl: "/staff/activities?code=ACT-09",
      dedupeKey: "deadline:ACT-09",
    },
    {
      id: "notif-6",
      staffEmail,
      title: "Upcoming Deadline Reminder",
      message: `ACT-08 (${act8?.title || "School Digital Library Installation & Verification"}) is ${act8Days !== null ? formatDeadlinePhrase(act8Days) : "due soon"} (${act8?.dueDate || "10 Dec 2026"}). Current progress: ${act8?.currentActual ?? 10} / ${act8?.targetValue ?? 12} ${act8?.unit || "labs"}.`,
      timestamp: "4 hours ago",
      type: "deadline",
      read: true,
      activityCode: "ACT-08",
      activityTitle: act8?.title,
      projectName: act8?.projectName,
      dueDate: act8?.dueDate || "10 Dec 2026",
      daysRemaining: act8Days ?? undefined,
      actionUrl: "/staff/activities?code=ACT-08",
      dedupeKey: "deadline:ACT-08",
    },
    {
      id: "notif-3",
      staffEmail,
      title: "Update Submitted for Review",
      message: `Your submission for ACT-03 (${act3?.title || "Hands-on Student Coding & Literacy Classes"}, +50 students, 2 evidence files) was sent to PM ${act3?.projectManager || "Sita Sharma"} for review.`,
      timestamp: "Today at 10:45 AM",
      type: "task",
      read: true,
      activityCode: "ACT-03",
      activityTitle: act3?.title,
      projectName: act3?.projectName,
      actionUrl: "/staff/activities?code=ACT-03",
      dedupeKey: "submission:ACT-03",
    },
    {
      id: "notif-4",
      staffEmail,
      title: "Milestone Verified & Approved",
      message: `PM ${act10?.projectManager || "Sita Sharma"} verified and approved ACT-10 (${act10?.title || "Parent-Teacher Digital Safety Orientation"}) with 165 / 150 parents reached (110%).`,
      timestamp: "20 Nov 2026",
      type: "approval",
      read: true,
      activityCode: "ACT-10",
      activityTitle: act10?.title,
      projectName: act10?.projectName,
      actionUrl: "/staff/activities?code=ACT-10",
      dedupeKey: "approval:ACT-10",
    },
    {
      id: "notif-5",
      staffEmail,
      title: "New Task Assigned",
      message: `PM ${act9?.projectManager || "Sita Sharma"} assigned you to ACT-09: ${act9?.title || "Mid-Term Student Practical Assessment"} (Target: 200 students certified).`,
      timestamp: "20 Nov 2026",
      type: "task",
      read: true,
      activityCode: "ACT-09",
      activityTitle: act9?.title,
      projectName: act9?.projectName,
      dueDate: act9?.dueDate,
      actionUrl: "/staff/activities?code=ACT-09",
      dedupeKey: "assigned:ACT-09",
    },
  ];

  return dedupeStaffNotifications(base);
}

export const initialStaffNotifications: StaffNotification[] =
  buildInitialNotificationsForStaff();

/* -------------------------------------------------------------------------- */
/* Storage Keys & Sync Helpers                                                */
/* -------------------------------------------------------------------------- */

const STAFF_ACTIVITIES_KEY = "sakshya_staff_activities_v1";
const STAFF_PROJECTS_KEY = "sakshya_staff_projects_v1";
const STAFF_NOTIFICATIONS_KEY = "sakshya_staff_notifications_v2";
const STAFF_PROFILE_KEY = "sakshya_staff_profile_v1";

export const STAFF_SYNC_EVENT = "sakshya:staff-sync";

export function emitStaffSync(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(STAFF_SYNC_EVENT));
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("sakshya_staff_sync");
      channel.postMessage({ type: "sync", ts: Date.now() });
      channel.close();
    }
  } catch {
    // ignore broadcast failures
  }
}

export function subscribeStaffSync(onSync: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onSync);
  window.addEventListener(STAFF_SYNC_EVENT, onSync);

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("sakshya_staff_sync");
      channel.onmessage = () => onSync();
    }
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener("storage", onSync);
    window.removeEventListener(STAFF_SYNC_EVENT, onSync);
    if (channel) {
      channel.close();
    }
  };
}

export function getStaffActivities(): StaffActivity[] {
  if (typeof window === "undefined") return initialStaffActivities;
  try {
    const raw = localStorage.getItem(STAFF_ACTIVITIES_KEY);
    if (!raw) return initialStaffActivities;
    return JSON.parse(raw);
  } catch {
    return initialStaffActivities;
  }
}

export function saveStaffActivities(activities: StaffActivity[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STAFF_ACTIVITIES_KEY, JSON.stringify(activities));
    emitStaffSync();
  } catch (e) {
    console.error("Failed to save staff activities", e);
  }
}

export function getStaffProjects(): StaffProject[] {
  if (typeof window === "undefined") return initialStaffProjects;
  try {
    const raw = localStorage.getItem(STAFF_PROJECTS_KEY);
    if (!raw) return initialStaffProjects;
    return JSON.parse(raw);
  } catch {
    return initialStaffProjects;
  }
}

export function saveStaffProjects(projects: StaffProject[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STAFF_PROJECTS_KEY, JSON.stringify(projects));
    emitStaffSync();
  } catch (e) {
    console.error("Failed to save staff projects", e);
  }
}

export function getStaffNotifications(): StaffNotification[] {
  if (typeof window === "undefined") return initialStaffNotifications;
  try {
    const raw = localStorage.getItem(STAFF_NOTIFICATIONS_KEY);
    const activities = getStaffActivities();
    const profile = getStaffProfile();
    if (!raw) {
      return syncNotificationsWithActivities(
        buildInitialNotificationsForStaff(profile.email),
        activities,
        profile.email
      );
    }
    const parsed: StaffNotification[] = JSON.parse(raw);
    return syncNotificationsWithActivities(parsed, activities, profile.email);
  } catch {
    return initialStaffNotifications;
  }
}

export function saveStaffNotifications(notifs: StaffNotification[]): void {
  if (typeof window === "undefined") return;
  try {
    const deduped = dedupeStaffNotifications(notifs);
    localStorage.setItem(STAFF_NOTIFICATIONS_KEY, JSON.stringify(deduped));
    emitStaffSync();
  } catch (e) {
    console.error("Failed to save staff notifications", e);
  }
}

export function getStaffProfile(): StaffProfile {
  if (typeof window === "undefined") return initialStaffProfile;
  try {
    const raw = localStorage.getItem(STAFF_PROFILE_KEY);
    if (!raw) return initialStaffProfile;
    const parsed = JSON.parse(raw);
    // Auto-migrate female avatar to male avatar if old photo is present
    if (parsed.avatarUrl?.includes("photo-1534528741775-53994a69daeb")) {
      parsed.avatarUrl = initialStaffProfile.avatarUrl;
      saveStaffProfile(parsed);
    }
    return parsed;
  } catch {
    return initialStaffProfile;
  }
}

export function saveStaffProfile(profile: StaffProfile): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STAFF_PROFILE_KEY, JSON.stringify(profile));
    emitStaffSync();
  } catch (e) {
    console.error("Failed to save staff profile", e);
  }
}
