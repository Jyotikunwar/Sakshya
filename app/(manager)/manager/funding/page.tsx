"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  Coins,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Search,
  RotateCcw,
  Eye,
  X,
  Check,
  FolderKanban,
  Calendar,
  Building2,
  FileText,
  Mail,
  User,
  CreditCard,
  Download,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import ManagerTopBar from "@/components/Manager/ManagerTopBar";

/* ------------------------------------------------------------------ */
/* Types & Constants                                                   */
/* ------------------------------------------------------------------ */

export type FundingConfirmationStatus = "Confirmed" | "Waiting" | "Disputed";

export type PaymentMethod =
  | "Bank Transfer"
  | "Cheque Deposit"
  | "Digital Wallet"
  | "Direct Cash";

export type FundingRecord = {
  id: string;
  code: string; // e.g. FND-001
  donorName: string;
  donorEmail: string;
  projectName: string;
  projectCode: string;
  amount: number; // NPR
  dateReceived: string; // e.g. "18 Nov 2026"
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentProofFileName: string;
  notes?: string;
  addedBy: string; // e.g. "Sita Sharma (Project Manager)"
  status: FundingConfirmationStatus;
  confirmationDate?: string; // e.g. "20 Nov 2026"
  donorResponseText?: string; // e.g. "Confirmed by donor" or "Amount does not match"
};

export type NewFundingInput = {
  projectName: string;
  donorName: string;
  donorEmail: string;
  amount: number;
  dateReceived: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentProofFileName: string;
  notes: string;
};

const PROJECTS = [
  { code: "PRJ-001", name: "Rural Student Digital Literacy" },
  { code: "PRJ-002", name: "Community Health & Nutrition Camp" },
  { code: "PRJ-003", name: "Community Climate Resilient Farming" },
  { code: "PRJ-004", name: "Karnali Safe Drinking Water Initiative" },
];

const PAYMENT_METHODS: PaymentMethod[] = [
  "Bank Transfer",
  "Cheque Deposit",
  "Digital Wallet",
  "Direct Cash",
];

const CURRENT_USER = { name: "Sita Sharma", role: "Project Manager" };

// Sample Data strictly matching the user's figures (Total: 42L = 30L Confirmed + 10L Waiting + 2L Disputed)
const initialRecords: FundingRecord[] = [
  {
    id: "fnd-1",
    code: "FND-001",
    donorName: "Sita Foundation",
    donorEmail: "info@sitafoundation.org.np",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    amount: 500000,
    dateReceived: "18 Nov 2026",
    paymentMethod: "Bank Transfer",
    paymentReference: "NABIL-TRF-99214",
    paymentProofFileName: "Nabil_Bank_Slip_500k.pdf",
    addedBy: "Sita Sharma (Project Manager)",
    status: "Confirmed",
    confirmationDate: "20 Nov 2026",
    donorResponseText: "Confirmed by donor",
    notes: "First installment received for computer equipment setup.",
  },
  {
    id: "fnd-2",
    code: "FND-002",
    donorName: "ABC Foundation",
    donorEmail: "contact@abcfoundation.org",
    projectName: "Community Health & Nutrition Camp",
    projectCode: "PRJ-002",
    amount: 300000,
    dateReceived: "19 Nov 2026",
    paymentMethod: "Cheque Deposit",
    paymentReference: "CHQ-GIBL-008129",
    paymentProofFileName: "Cheque_Deposit_Slip_300k.pdf",
    addedBy: "Sita Sharma (Project Manager)",
    status: "Waiting",
    donorResponseText: "Not received yet",
    notes: "Payment confirmation request sent automatically to donor email.",
  },
  {
    id: "fnd-3",
    code: "FND-003",
    donorName: "Himalayan Support Group",
    donorEmail: "support@himalayangroup.org",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    amount: 200000,
    dateReceived: "15 Nov 2026",
    paymentMethod: "Bank Transfer",
    paymentReference: "SCB-WIRE-4410",
    paymentProofFileName: "Bank_Transfer_Slip_Nov15.pdf",
    addedBy: "Sita Sharma (Project Manager)",
    status: "Disputed",
    confirmationDate: "17 Nov 2026",
    donorResponseText: "Amount does not match",
    notes: "Donor reported: 'Wire transfer was NPR 1,80,000 after intermediary bank fees, please verify.'",
  },
  {
    id: "fnd-4",
    code: "FND-004",
    donorName: "Global Water Trust",
    donorEmail: "grants@globalwatertrust.org",
    projectName: "Karnali Safe Drinking Water Initiative",
    projectCode: "PRJ-004",
    amount: 1500000,
    dateReceived: "12 Oct 2026",
    paymentMethod: "Bank Transfer",
    paymentReference: "SWIFT-GWT-WATER-04",
    paymentProofFileName: "GWT_Bank_Swift_Advice.pdf",
    addedBy: "Sita Sharma (Project Manager)",
    status: "Confirmed",
    confirmationDate: "14 Oct 2026",
    donorResponseText: "Confirmed by donor",
    notes: "Full project grant payment confirmed by donor headquarters.",
  },
  {
    id: "fnd-5",
    code: "FND-005",
    donorName: "Swiss Agency for Development (SDC)",
    donorEmail: "kathmandu@eda.admin.ch",
    projectName: "Community Climate Resilient Farming",
    projectCode: "PRJ-003",
    amount: 1000000,
    dateReceived: "01 Nov 2026",
    paymentMethod: "Bank Transfer",
    paymentReference: "SDC-TRF-2026-CH",
    paymentProofFileName: "SDC_Payment_Voucher.pdf",
    addedBy: "Sita Sharma (Project Manager)",
    status: "Confirmed",
    confirmationDate: "03 Nov 2026",
    donorResponseText: "Confirmed by donor",
    notes: "Tranche 1 confirmed without deductions.",
  },
  {
    id: "fnd-6",
    code: "FND-006",
    donorName: "Education For Nepal Trust",
    donorEmail: "finance@educationnepal.org",
    projectName: "Rural Student Digital Literacy",
    projectCode: "PRJ-001",
    amount: 700000,
    dateReceived: "21 Nov 2026",
    paymentMethod: "Bank Transfer",
    paymentReference: "NABIL-EFN-7781",
    paymentProofFileName: "EFN_Bank_Receipt_700k.pdf",
    addedBy: "Sita Sharma (Project Manager)",
    status: "Waiting",
    donorResponseText: "Not received yet",
    notes: "Awaiting response from donor representative.",
  },
];

const statusStyles: Record<
  FundingConfirmationStatus,
  { badge: string; dot: string; label: string }
> = {
  Confirmed: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
    dot: "bg-emerald-500",
    label: "Confirmed",
  },
  Waiting: {
    badge: "bg-amber-50 text-amber-700 border-amber-200/60",
    dot: "bg-amber-500",
    label: "Waiting",
  },
  Disputed: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/60",
    dot: "bg-rose-500",
    label: "Disputed",
  },
};

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";
const labelCls = "text-xs font-bold text-slate-700 uppercase tracking-wide";
const selectCls =
  "rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer";

// Lakh/crore grouping for Nepalese Rupees, e.g. NPR 42,00,000
const formatNPR = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;

function nextFundingCode(list: FundingRecord[]) {
  const nums = list
    .map((r) => {
      const match = r.code.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    })
    .filter((n) => !isNaN(n));
  const max = nums.length > 0 ? Math.max(...nums) : 0;
  return `FND-${String(max + 1).padStart(3, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Accessible Modal Shell                                             */
/* ------------------------------------------------------------------ */

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Modal({
  title,
  subtitle,
  eyebrow,
  icon,
  onClose,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  icon?: ReactNode;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus();
  }, []);

  function handleKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
    ).filter((el) => !el.hasAttribute("disabled"));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`flex max-h-[90vh] w-full ${
          wide ? "max-w-xl" : "max-w-lg"
        } flex-col rounded-2xl bg-white shadow-2xl outline-none`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon}
            <div className="min-w-0">
              {eyebrow && (
                <span className="text-xs font-bold text-blue-600">
                  {eyebrow}
                </span>
              )}
              <h3 id={titleId} className="text-base font-bold text-slate-900">
                {title}
              </h3>
              {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const iconBox = (bg: string, fg: string, icon: ReactNode) => (
  <span
    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${bg} ${fg}`}
  >
    {icon}
  </span>
);

/* ------------------------------------------------------------------ */
/* Modal 1: Add Funding Form                                          */
/* ------------------------------------------------------------------ */

function AddFundingModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (input: NewFundingInput) => void;
}) {
  const [projectName, setProjectName] = useState(PROJECTS[0].name);
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [dateReceived, setDateReceived] = useState(
    new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Bank Transfer");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentProofFileName, setPaymentProofFileName] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const numAmount = Number(amount);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!projectName) return setError("Please select a project.");
    if (!donorName.trim()) return setError("Donor name is required.");
    if (!donorEmail.trim()) return setError("Donor email is required.");
    if (!(numAmount > 0)) return setError("Amount received must be greater than 0.");
    if (!dateReceived.trim()) return setError("Date received is required.");

    onSave({
      projectName,
      donorName: donorName.trim(),
      donorEmail: donorEmail.trim(),
      amount: numAmount,
      dateReceived: dateReceived.trim(),
      paymentMethod,
      paymentReference: paymentReference.trim() || `REF-${Date.now().toString().slice(-6)}`,
      paymentProofFileName:
        paymentProofFileName.trim() || "Payment_Receipt_Bank_Slip.pdf",
      notes: notes.trim(),
    });
  }

  return (
    <Modal
      wide
      title="Add Funding"
      subtitle="Fill in the details after receiving payment from the donor"
      icon={iconBox("bg-blue-50", "text-blue-600", <Coins className="h-4 w-4" />)}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
        {/* Project Selection */}
        <div>
          <label className="block">
            <span className={labelCls}>
              Select Project <span className="text-rose-500">*</span>
            </span>
            <select
              required
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className={`${inputCls} cursor-pointer`}
            >
              {PROJECTS.map((p) => (
                <option key={p.code} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Donor Name & Email */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block">
              <span className={labelCls}>
                Donor Name <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                placeholder="e.g. Sita Foundation"
                value={donorName}
                onChange={(e) => {
                  setError("");
                  setDonorName(e.target.value);
                }}
                className={inputCls}
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className={labelCls}>
                Donor Email <span className="text-rose-500">*</span>
              </span>
              <input
                type="email"
                required
                placeholder="e.g. contact@sitafoundation.org"
                value={donorEmail}
                onChange={(e) => {
                  setError("");
                  setDonorEmail(e.target.value);
                }}
                className={inputCls}
              />
            </label>
          </div>
        </div>

        {/* Amount & Date Received */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block">
              <span className={labelCls}>
                Amount Received (NPR) <span className="text-rose-500">*</span>
              </span>
              <input
                type="number"
                required
                min="1"
                step="any"
                placeholder="e.g. 500000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={inputCls}
              />
              {numAmount > 0 && (
                <span className="text-[11px] font-semibold text-emerald-600 mt-1 block">
                  {formatNPR(numAmount)}
                </span>
              )}
            </label>
          </div>

          <div>
            <label className="block">
              <span className={labelCls}>
                Date Received <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                placeholder="e.g. 18 Nov 2026"
                value={dateReceived}
                onChange={(e) => setDateReceived(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
        </div>

        {/* Payment Method & Reference */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block">
              <span className={labelCls}>Payment Method</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className={`${inputCls} cursor-pointer`}
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <label className="block">
              <span className={labelCls}>Payment Reference (Optional)</span>
              <input
                type="text"
                placeholder="e.g. NABIL-TRF-99214 or Cheque #"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
        </div>

        {/* Upload Payment Proof */}
        <div>
          <label className="block">
            <span className={labelCls}>Upload Payment Proof</span>
            <input
              type="text"
              placeholder="e.g. Nabil_Bank_Slip_500k.pdf"
              value={paymentProofFileName}
              onChange={(e) => setPaymentProofFileName(e.target.value)}
              className={inputCls}
            />
            <span className="text-[11px] text-slate-400 mt-1 block">
              Attach receipt or bank slip confirming money arrived in the account.
            </span>
          </label>
        </div>

        {/* Notes */}
        <div>
          <label className="block">
            <span className={labelCls}>Notes (Optional)</span>
            <textarea
              rows={2}
              placeholder="Add any remarks or details for records..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            Save Funding
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Modal 2: View Details Modal                                        */
/* ------------------------------------------------------------------ */

function ViewFundingDetailsModal({
  record,
  onClose,
}: {
  record: FundingRecord;
  onClose: () => void;
}) {
  const st = statusStyles[record.status];

  return (
    <Modal
      wide
      eyebrow={record.code}
      title={record.donorName}
      subtitle={record.projectName}
      icon={iconBox("bg-blue-50", "text-blue-600", <Building2 className="h-4 w-4" />)}
      onClose={onClose}
    >
      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5 text-sm">
        {/* Amount & Status Highlights */}
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div>
            <span className="text-xs font-medium text-slate-400">Amount Added</span>
            <p className="text-xl font-extrabold text-slate-900">{formatNPR(record.amount)}</p>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${st.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
              {st.label}
            </span>
            <span className="text-[11px] text-slate-500">
              {record.status === "Confirmed"
                ? `Confirmed: ${record.confirmationDate}`
                : record.status === "Waiting"
                ? "Not received yet"
                : "Donor reported an issue"}
            </span>
          </div>
        </div>

        {/* Details Definition List */}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 text-xs">
          <div>
            <dt className="text-slate-400">Funding ID</dt>
            <dd className="font-mono font-bold text-blue-600 mt-0.5">{record.code}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Donor Name</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.donorName}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Project Name</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.projectName}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Date Received</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.dateReceived}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Payment Method</dt>
            <dd className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
              <CreditCard className="h-3.5 w-3.5 text-slate-400" />
              {record.paymentMethod}
            </dd>
          </div>

          <div>
            <dt className="text-slate-400">Payment Reference</dt>
            <dd className="font-mono font-semibold text-slate-700 mt-0.5">
              {record.paymentReference || "N/A"}
            </dd>
          </div>

          <div>
            <dt className="text-slate-400">Added By</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.addedBy}</dd>
          </div>

          <div>
            <dt className="text-slate-400">Donor Email</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{record.donorEmail}</dd>
          </div>
        </dl>

        {/* Donor Response & Issue Box */}
        {record.status === "Disputed" && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-rose-800 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4" />
              Donor Response: Issue Reported
            </p>
            <p className="mt-1 text-xs text-rose-900 font-medium">
              &quot;{record.donorResponseText}&quot;
            </p>
            {record.notes && (
              <p className="mt-1 text-xs text-rose-700">
                {record.notes}
              </p>
            )}
          </div>
        )}

        {record.status === "Confirmed" && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <p className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Confirmed by Donor on {record.confirmationDate}
            </p>
            <p className="mt-1 text-xs text-emerald-900">
              The donor verified this payment record and confirmed the amount matches their transfer.
            </p>
          </div>
        )}

        {record.status === "Waiting" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
            <p className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-amber-600" />
              Waiting for Donor Confirmation
            </p>
            <p className="mt-1 text-xs text-amber-900">
              An email notification was sent to {record.donorEmail}. The record will change to Confirmed once the donor checks and approves it.
            </p>
          </div>
        )}

        {/* Payment Proof File Box */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <FileText className="h-4 w-4" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="truncate text-xs font-bold text-slate-900">
                {record.paymentProofFileName}
              </span>
              <span className="text-[11px] text-slate-400">
                Verified payment proof / bank deposit slip
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => alert(`Downloading ${record.paymentProofFileName}...`)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-400" />
            Download
          </button>
        </div>

        {/* Important Explanation Note */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-500 leading-relaxed">
          <strong className="text-slate-700">Important Note:</strong> Donor confirmation verifies that the donor agreed to the amount added. Independent proof of money in the bank is verified via the uploaded receipt or bank slip.
        </div>
      </div>

      <div className="flex justify-end border-t border-slate-100 p-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Page Content                                                       */
/* ------------------------------------------------------------------ */

function FundingContent() {
  const statusFilterId = useId();
  const projectFilterId = useId();

  const [records, setRecords] = useState<FundingRecord[]>(initialRecords);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<
    "All" | FundingConfirmationStatus
  >("All");
  const [selectedProject, setSelectedProject] = useState("All");

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<FundingRecord | null>(null);

  // Exact Summary Calculations
  const totalMoneyAdded = useMemo(
    () => records.reduce((sum, r) => sum + r.amount, 0),
    [records]
  );
  const confirmedTotal = useMemo(
    () =>
      records
        .filter((r) => r.status === "Confirmed")
        .reduce((sum, r) => sum + r.amount, 0),
    [records]
  );
  const waitingTotal = useMemo(
    () =>
      records
        .filter((r) => r.status === "Waiting")
        .reduce((sum, r) => sum + r.amount, 0),
    [records]
  );
  const disputedTotal = useMemo(
    () =>
      records
        .filter((r) => r.status === "Disputed")
        .reduce((sum, r) => sum + r.amount, 0),
    [records]
  );

  // Filtered rows
  const query = searchQuery.trim().toLowerCase();
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const matchesSearch =
        query === "" ||
        r.donorName.toLowerCase().includes(query) ||
        r.code.toLowerCase().includes(query) ||
        r.projectName.toLowerCase().includes(query) ||
        r.paymentMethod.toLowerCase().includes(query);

      const matchesStatus =
        selectedStatus === "All" || r.status === selectedStatus;
      const matchesProject =
        selectedProject === "All" || r.projectName === selectedProject;

      return matchesSearch && matchesStatus && matchesProject;
    });
  }, [records, query, selectedStatus, selectedProject]);

  function handleSaveFunding(input: NewFundingInput) {
    const newRecord: FundingRecord = {
      id: `fnd-${Date.now()}`,
      code: nextFundingCode(records),
      donorName: input.donorName,
      donorEmail: input.donorEmail,
      projectName: input.projectName,
      projectCode: "PRJ-001",
      amount: input.amount,
      dateReceived: input.dateReceived,
      paymentMethod: input.paymentMethod,
      paymentReference: input.paymentReference,
      paymentProofFileName: input.paymentProofFileName,
      notes: input.notes,
      addedBy: `${CURRENT_USER.name} (${CURRENT_USER.role})`,
      status: "Waiting",
      donorResponseText: "Not received yet",
    };

    setRecords((prev) => [newRecord, ...prev]);
    setIsAddModalOpen(false);
  }

  return (
    <>
      {/* 1. Standard TopBar */}
      <ManagerTopBar
        title="Funding"
        subtitle="Manage donor payments and track confirmations"
        searchPlaceholder="Search funding records by donor, ID, project..."
        onSearch={setSearchQuery}
      />

      <main className="flex flex-col gap-6 p-6 sm:p-8 min-w-0 w-full overflow-x-hidden">
        {/* 1. Summary Cards (Exact figures from prompt) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Money Added */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Money Added
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {formatNPR(totalMoneyAdded)}
              </span>
              <span className="text-xs text-slate-400">
                All funding records
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Coins className="h-5 w-5" />
            </span>
          </div>

          {/* Card 2: Confirmed by Donors */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                Confirmed by Donors
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {formatNPR(confirmedTotal)}
              </span>
              <span className="text-xs text-emerald-600 font-medium">
                Donors checked and confirmed
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>

          {/* Card 3: Waiting for Confirmation */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-amber-700 uppercase tracking-wide">
                Waiting for Confirmation
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {formatNPR(waitingTotal)}
              </span>
              <span className="text-xs text-amber-600 font-medium">
                Donors have not responded yet
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <Clock className="h-5 w-5" />
            </span>
          </div>

          {/* Card 4: Disputed Records */}
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-rose-700 uppercase tracking-wide">
                Disputed Records
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {formatNPR(disputedTotal)}
              </span>
              <span className="text-xs text-rose-600 font-medium">
                Donors reported an issue
              </span>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <AlertTriangle className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* 2. Search, Filters & Action Toolbar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search records by donor, ID, project..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-2">
              <label
                htmlFor={statusFilterId}
                className="text-xs font-semibold text-slate-500"
              >
                Status:
              </label>
              <select
                id={statusFilterId}
                value={selectedStatus}
                onChange={(e) =>
                  setSelectedStatus(
                    e.target.value as "All" | FundingConfirmationStatus
                  )
                }
                className={selectCls}
              >
                <option value="All">All Statuses</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Waiting">Waiting</option>
                <option value="Disputed">Disputed</option>
              </select>
            </div>

            {/* Project Filter */}
            <div className="flex items-center gap-2">
              <label
                htmlFor={projectFilterId}
                className="text-xs font-semibold text-slate-500"
              >
                Project:
              </label>
              <select
                id={projectFilterId}
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className={`${selectCls} max-w-[200px] truncate`}
              >
                <option value="All">All Projects</option>
                {PROJECTS.map((p) => (
                  <option key={p.code} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset */}
            {(searchQuery || selectedStatus !== "All" || selectedProject !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("All");
                  setSelectedProject("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          {/* Action button: Add Funding */}
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Funding
          </button>
        </div>

        {/* 3. Section Title & List */}
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-base font-bold text-slate-900">Funding Records</h2>
            <p className="text-xs text-slate-500">
              Showing {filteredRecords.length} of {records.length} records
            </p>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-slate-500 shadow-xs">
            <Coins className="mx-auto h-8 w-8 text-slate-300 mb-2" />
            <p className="font-medium text-slate-700">No funding records found</p>
            <p className="text-xs text-slate-400 mt-1">
              Try adjusting your filters or search terms.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredRecords.map((rec) => {
              const st = statusStyles[rec.status];

              return (
                <div
                  key={rec.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md"
                >
                  <div className="flex flex-col gap-3.5">
                    {/* Top Row: Code & Status */}
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <span className="font-mono text-xs font-bold text-blue-600">
                        {rec.code}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${st.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                        {st.label}
                      </span>
                    </div>

                    {/* Donor Name & Project */}
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {rec.donorName}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <FolderKanban className="h-3 w-3 text-slate-400 shrink-0" />
                        <span className="truncate">{rec.projectName}</span>
                      </p>
                    </div>

                    {/* Amount & Date Added */}
                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-slate-900">
                          {formatNPR(rec.amount)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Added on: {rec.dateReceived}
                        </span>
                      </div>
                    </div>

                    {/* Donor Confirmation Status Info */}
                    <div className="rounded-xl border border-slate-100 p-2.5 bg-white text-xs">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase">
                        <span>
                          {rec.status === "Confirmed"
                            ? "Confirmed by donor"
                            : rec.status === "Waiting"
                            ? "Donor confirmation"
                            : "Donor response"}
                        </span>
                      </div>
                      <p
                        className={`font-semibold text-xs mt-0.5 ${
                          rec.status === "Confirmed"
                            ? "text-emerald-700"
                            : rec.status === "Waiting"
                            ? "text-amber-700"
                            : "text-rose-700"
                        }`}
                      >
                        {rec.status === "Confirmed"
                          ? rec.confirmationDate || "Confirmed"
                          : rec.donorResponseText || "Not received yet"}
                      </p>
                    </div>
                  </div>

                  {/* Footer with View Details */}
                  <div className="flex items-center justify-end border-t border-slate-100 pt-3 mt-4">
                    <button
                      type="button"
                      onClick={() => setViewingRecord(rec)}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-600 hover:text-white transition cursor-pointer"
                    >
                      View Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p className="text-[11px] text-slate-400 text-center mt-2">
          Sample UI data for design purposes.
        </p>
      </main>

      {/* Add Funding Modal */}
      {isAddModalOpen && (
        <AddFundingModal
          onClose={() => setIsAddModalOpen(false)}
          onSave={handleSaveFunding}
        />
      )}

      {/* View Details Modal */}
      {viewingRecord && (
        <ViewFundingDetailsModal
          record={viewingRecord}
          onClose={() => setViewingRecord(null)}
        />
      )}
    </>
  );
}

export default function FundingPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <>
        <ManagerTopBar
          title="Funding"
          subtitle="Manage donor payments and track confirmations"
          searchPlaceholder="Search funding records by donor, ID, project..."
          onSearch={() => {}}
        />
        <main className="p-6 sm:p-8">
          <p className="text-sm text-slate-500" role="status">
            Loading funding records...
          </p>
        </main>
      </>
    );
  }

  return <FundingContent />;
}
