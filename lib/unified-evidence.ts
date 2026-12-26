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
