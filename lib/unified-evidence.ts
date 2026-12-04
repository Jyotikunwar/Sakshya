// SAKSHYA Unified Evidence Chain:
// Field Staff -> Activities -> PM Confirm -> Automatic Documents -> Donor Visible

export type DocumentCategory =
  | "Grant & Legal Agreements"
  | "Financial & Invoices"
  | "Field Verification & Evidence"
  | "Technical & Engineering Plans";

export type DocStatus = "Pending Review" | "Confirmed" | "Rejected";
export type DocType = "Photo" | "PDF Document" | "Attendance Sheet" | "Spreadsheet" | "Voucher / Bill";

export type UnifiedDocument = {
  id: string;
  title: string;
  fileName: string;
  fileType: DocType;
  category: DocumentCategory;
  url: string;
  projectName: string;
  activityCode?: string;
  activityTitle?: string;
  uploadedBy: string;
  uploadedDate: string;
  status: DocStatus;
  rejectionReason?: string;
  description: string;
  autoSyncedFromActivity?: boolean;
  confirmedAt?: string;
};

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  "Grant & Legal Agreements",
  "Financial & Invoices",
  "Field Verification & Evidence",
  "Technical & Engineering Plans",
];

export const initialUnifiedDocuments: UnifiedDocument[] = [
  // -------------------------------------------------------------
  // 1. Grant & Legal Agreements
  // -------------------------------------------------------------
  {
    id: "doc-legal-1",
    title: "UNESCO Grant Agreement (Signed)",
    fileName: "UNESCO_Agreement_2026.pdf",
    fileType: "PDF Document",
    category: "Grant & Legal Agreements",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Rural Student Digital Literacy",
    uploadedBy: "Project Administration",
    uploadedDate: "05 Jan 2026",
    status: "Confirmed",
    description: "Official bilateral grant contract between UNESCO Nepal and SAKSHYA for Nuwakot district digital literacy labs.",
  },
  {
    id: "doc-legal-2",
    title: "UNICEF Maternal & Child Health Support MOU",
    fileName: "UNICEF_MOU_Pokhara.pdf",
    fileType: "PDF Document",
    category: "Grant & Legal Agreements",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Community Health & Nutrition Camp",
    uploadedBy: "Project Administration",
    uploadedDate: "06 Feb 2026",
    status: "Confirmed",
    description: "Cooperation memorandum for field clinic coordination, maternal health screening, and nutritional powder tranches.",
  },
  {
    id: "doc-legal-3",
    title: "Drinking Water User Committee Agreement & Municipal Approval",
    fileName: "Drinking_Water_Committee_Charter.pdf",
    fileType: "PDF Document",
    category: "Grant & Legal Agreements",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Karnali Safe Drinking Water Initiative",
    uploadedBy: "Project Administration",
    uploadedDate: "12 Feb 2026",
    status: "Confirmed",
    description: "Local rural municipality clearance and community user committee governance charter for spring reservoir.",
  },
  {
    id: "doc-legal-4",
    title: "SDC Climate Resilience Agroforestry Grant Contract",
    fileName: "SDC_Agroforestry_Grant_2026.pdf",
    fileType: "PDF Document",
    category: "Grant & Legal Agreements",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Community Climate Resilient Farming",
    uploadedBy: "Project Administration",
    uploadedDate: "10 Jan 2026",
    status: "Confirmed",
    description: "Swiss Agency for Development and Cooperation grant contract governing riverbank bio-engineering and farmer training.",
  },

  // -------------------------------------------------------------
  // 2. Financial & Invoices
  // -------------------------------------------------------------
  {
    id: "doc-fin-1",
    title: "Signed Hardware Delivery Challan & Headmaster Handover",
    fileName: "Hardware_Delivery_Note_Signed.pdf",
    fileType: "PDF Document",
    category: "Financial & Invoices",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Rural Student Digital Literacy",
    activityCode: "ACT-01",
    activityTitle: "School Lab Computer Hardware Setup",
    uploadedBy: "Sita Sharma",
    uploadedDate: "28 Aug 2026",
    status: "Confirmed",
    description: "Vendor VAT bill and signed delivery challan certified by Shree Saraswati Secondary School principal.",
  },
  {
    id: "doc-fin-2",
    title: "Benighat Medical Supplies Procurement Delivery Challan",
    fileName: "Medical_Supplies_Challan_Signed.pdf",
    fileType: "PDF Document",
    category: "Financial & Invoices",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Community Health & Nutrition Camp",
    activityCode: "ACT-04",
    activityTitle: "Community Maternal Health Screening Camp - Phase 1",
    uploadedBy: "Dr. Bishal Adhikari",
    uploadedDate: "16 Feb 2026",
    status: "Confirmed",
    description: "Pharmaceutical distributor delivery note and clinical maternal health test supplies voucher.",
  },
  {
    id: "doc-fin-3",
    title: "Riverbank Nursery Bamboo Sapling Purchase Invoice",
    fileName: "Riverbank_Bamboo_Seedling_Voucher.pdf",
    fileType: "Voucher / Bill",
    category: "Financial & Invoices",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Community Climate Resilient Farming",
    activityCode: "ACT-07",
    activityTitle: "Riverbank Bamboo & Fodder Seedling Plantation",
    uploadedBy: "Sunita Chaudhary",
    uploadedDate: "25 Feb 2026",
    status: "Confirmed",
    description: "Tax receipt for 500 clumping bamboo and local fodder saplings from Kailali Community Forest Nursery.",
  },
  {
    id: "doc-fin-4",
    title: "Pipe Blasting Rock Excavator Contractor Note",
    fileName: "Pipe_Trench_Contractor_Voucher.pdf",
    fileType: "Voucher / Bill",
    category: "Financial & Invoices",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Karnali Safe Drinking Water Initiative",
    activityCode: "ACT-05",
    activityTitle: "Gravity Drinking Water Pipe Line Trenching & Fitting",
    uploadedBy: "Dipendra Shahi",
    uploadedDate: "20 Jan 2026",
    status: "Rejected",
    rejectionReason: "Missing contractor VAT pan registration stamp and municipal site engineer sign-off.",
    description: "Local rock excavation contractor invoice note for Ward-4 mountain trench.",
  },

  // -------------------------------------------------------------
  // 3. Field Verification & Evidence (Auto-synced from Activities)
  // -------------------------------------------------------------
  {
    id: "doc-field-1",
    title: "Nuwakot School Lab Setup & Server Verification Photo",
    fileName: "Nuwakot_Lab_Setup_Photo_01.jpg",
    fileType: "Photo",
    category: "Field Verification & Evidence",
    url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
    projectName: "Rural Student Digital Literacy",
    activityCode: "ACT-01",
    activityTitle: "School Lab Computer Hardware Setup",
    uploadedBy: "Sita Sharma",
    uploadedDate: "28 Aug 2026",
    status: "Confirmed",
    autoSyncedFromActivity: true,
    confirmedAt: "29 Aug 2026",
    description: "Installed 10 desktop terminals, server rack, and tested educational software in Nuwakot lab.",
  },
  {
    id: "doc-field-2",
    title: "Teacher Pedagogy Training Workshop Session Photo",
    fileName: "Teacher_Training_Workshop_Nuwakot.jpg",
    fileType: "Photo",
    category: "Field Verification & Evidence",
    url: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80",
    projectName: "Rural Student Digital Literacy",
    activityCode: "ACT-02",
    activityTitle: "Trainer Training for Rural School Teachers",
    uploadedBy: "Ramesh Thapa",
    uploadedDate: "20 Nov 2026",
    status: "Confirmed",
    autoSyncedFromActivity: true,
    confirmedAt: "22 Nov 2026",
    description: "Hands-on pedagogy training delivered to 18 Nuwakot school teachers from 6 schools.",
  },
  {
    id: "doc-field-3",
    title: "Benighat Rural Clinic Expectant Mothers Screening Photo",
    fileName: "Maternal_Checkup_Clinic_Photo.jpg",
    fileType: "Photo",
    category: "Field Verification & Evidence",
    url: "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=900&q=80",
    projectName: "Community Health & Nutrition Camp",
    activityCode: "ACT-04",
    activityTitle: "Community Maternal Health Screening Camp - Phase 1",
    uploadedBy: "Dr. Bishal Adhikari",
    uploadedDate: "15 Feb 2026",
    status: "Confirmed",
    autoSyncedFromActivity: true,
    confirmedAt: "16 Feb 2026",
    description: "Medical staff screening expectant mothers at Benighat Health Post clinic.",
  },
  {
    id: "doc-field-4",
    title: "Farmers Cooperative Bio-Compost Pit Training Photo",
    fileName: "Kailali_Compost_Pit_Demonstration.jpg",
    fileType: "Photo",
    category: "Field Verification & Evidence",
    url: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=900&q=80",
    projectName: "Community Climate Resilient Farming",
    activityCode: "ACT-06",
    activityTitle: "Bio-composting Workshop & Cooperative Farmer Training",
    uploadedBy: "Sunita Chaudhary",
    uploadedDate: "28 Feb 2026",
    status: "Confirmed",
    autoSyncedFromActivity: true,
    confirmedAt: "01 Mar 2026",
    description: "Smallholder farmer group practical organic bio-fertilizer demonstration and compost bed layering.",
  },
  {
    id: "doc-field-5",
    title: "Riverbank Bamboo & Fodder Seedling Plantation Register",
    fileName: "Riverbank_Seedling_Plantation_Audit.xlsx",
    fileType: "Spreadsheet",
    category: "Field Verification & Evidence",
    url: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=80",
    projectName: "Community Climate Resilient Farming",
    activityCode: "ACT-07",
    activityTitle: "Riverbank Bamboo & Fodder Seedling Plantation",
    uploadedBy: "Sunita Chaudhary",
    uploadedDate: "28 Feb 2026",
    status: "Confirmed",
    autoSyncedFromActivity: true,
    confirmedAt: "01 Mar 2026",
    description: "GPS coordinates and seedling survival tracking for 500 riverbank bamboo clumps.",
  },
  // FIELD EVIDENCE AUTO-SYNCED AND CONFIRMED FROM ACTIVITIES
  {
    id: "doc-field-6",
    title: "Classroom Hands-on Computer Session Field Photo",
    fileName: "Coding_Class_Session_Nuwakot.jpg",
    fileType: "Photo",
    category: "Field Verification & Evidence",
    url: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=900&q=80",
    projectName: "Rural Student Digital Literacy",
    activityCode: "ACT-03",
    activityTitle: "Hands-on Student Coding & Literacy Classes",
    uploadedBy: "Ramesh Thapa",
    uploadedDate: "Today at 10:45 AM",
    status: "Confirmed",
    autoSyncedFromActivity: true,
    confirmedAt: "Today by PM",
    description: "Students actively practicing spreadsheets and typing in lab session 4 across 4 participating schools.",
  },
  {
    id: "doc-field-7",
    title: "Grade-8 Computer Logic Practical Class Attendance Sheet",
    fileName: "Grade8_Student_Attendance_Roll_Feb.pdf",
    fileType: "Attendance Sheet",
    category: "Field Verification & Evidence",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Rural Student Digital Literacy",
    activityCode: "ACT-03",
    activityTitle: "Hands-on Student Coding & Literacy Classes",
    uploadedBy: "Ramesh Thapa",
    uploadedDate: "Today at 10:30 AM",
    status: "Confirmed",
    autoSyncedFromActivity: true,
    confirmedAt: "Today by PM",
    description: "Attendance ledger for 24 Grade-8 students attending practical coding and office productivity classes.",
  },
  {
    id: "doc-field-8",
    title: "Gravity Water Pipeline Mountain Ridge Trench Site Photo",
    fileName: "Karnali_Pipeline_Trench_Site.jpg",
    fileType: "Photo",
    category: "Field Verification & Evidence",
    url: "https://images.unsplash.com/photo-1541888946425-d0fbb18615f8?auto=format&fit=crop&w=900&q=80",
    projectName: "Karnali Safe Drinking Water Initiative",
    activityCode: "ACT-05",
    activityTitle: "Gravity Drinking Water Pipe Line Trenching & Fitting",
    uploadedBy: "Dipendra Shahi",
    uploadedDate: "Yesterday at 03:45 PM",
    status: "Confirmed",
    autoSyncedFromActivity: true,
    confirmedAt: "28 Feb 2026",
    description: "HDPE pipe trenching across mountain ridge slope connecting spring intake reservoir.",
  },

  // -------------------------------------------------------------
  // 4. Technical & Engineering Plans
  // -------------------------------------------------------------
  {
    id: "doc-tech-1",
    title: "Karnali Water Pipeline Mountain Trench Engineering Blueprint",
    fileName: "Karnali_Pipeline_Blueprint.pdf",
    fileType: "PDF Document",
    category: "Technical & Engineering Plans",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Karnali Safe Drinking Water Initiative",
    activityCode: "ACT-05",
    activityTitle: "Gravity Drinking Water Pipe Line Trenching & Fitting",
    uploadedBy: "Dipendra Shahi",
    uploadedDate: "15 Jan 2026",
    status: "Confirmed",
    description: "Topographical hydraulic elevation and HDPE pipeline route layout certified by civil engineer.",
  },
  {
    id: "doc-tech-2",
    title: "Drinking Water Heavy Metal & Bacterial Lab Certification",
    fileName: "Lab_Cert_Jumla.pdf",
    fileType: "PDF Document",
    category: "Technical & Engineering Plans",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Karnali Safe Drinking Water Initiative",
    activityCode: "ACT-05",
    activityTitle: "Gravity Drinking Water Pipe Line Trenching & Fitting",
    uploadedBy: "Dipendra Shahi",
    uploadedDate: "20 Feb 2026",
    status: "Confirmed",
    description: "Water quality laboratory chemical and microbiological test clearance meeting WHO potable standards.",
  },
  {
    id: "doc-tech-3",
    title: "Agroforestry Species Guide & Clonal Propagation Manual",
    fileName: "Nursery_Manual_SDC.pdf",
    fileType: "PDF Document",
    category: "Technical & Engineering Plans",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Community Climate Resilient Farming",
    activityCode: "ACT-06",
    activityTitle: "Bio-composting Workshop & Cooperative Farmer Training",
    uploadedBy: "Sunita Chaudhary",
    uploadedDate: "10 Jan 2026",
    status: "Confirmed",
    description: "SDC technical handbook for clumping bamboo and local high-altitude fodder species cultivation.",
  },
  {
    id: "doc-tech-4",
    title: "Rural Digital Education Curriculum & Laboratory Syllabus",
    fileName: "Digital_Curriculum_Syllabus.pdf",
    fileType: "PDF Document",
    category: "Technical & Engineering Plans",
    url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    projectName: "Rural Student Digital Literacy",
    activityCode: "ACT-02",
    activityTitle: "Trainer Training for Rural School Teachers",
    uploadedBy: "Ramesh Thapa",
    uploadedDate: "18 Jan 2026",
    status: "Confirmed",
    description: "Standardized curriculum syllabus approved by local education committee for grades 6 to 8.",
  },
];

const STORAGE_KEY = "sakshya_unified_documents_v2";
const CONFIRMED_ACT3_KEY = "sakshya_act3_confirmed_v1";

export function getStoredDocuments(): UnifiedDocument[] {
  if (typeof window === "undefined") return initialUnifiedDocuments;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialUnifiedDocuments;
    return JSON.parse(raw);
  } catch {
    return initialUnifiedDocuments;
  }
}

export function saveStoredDocuments(docs: UnifiedDocument[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
  } catch (e) {
    console.error("Failed to save documents", e);
  }
}

export function isAct3Confirmed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(CONFIRMED_ACT3_KEY) === "true";
  } catch {
    return false;
  }
}

export function setAct3Confirmed(val: boolean) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CONFIRMED_ACT3_KEY, val ? "true" : "false");
  } catch (e) {
    console.error("Failed to set act3 status", e);
  }
}
