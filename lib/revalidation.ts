import { revalidatePath } from "next/cache";

const TARGET_FLOW_PATHS = [
  "/manager/target",
  "/manager/activities",
  "/manager/dashboard",
  "/staff/activities",
  "/staff/dashboard",
  "/staff/projects",
  "/staff/documents",
  "/donor/dashboard",
  "/donor/projects",
  "/donor/results",
] as const;

const FINANCE_FLOW_PATHS = [
  "/manager/expenses",
  "/manager/dashboard",
  "/manager/projects",
  "/finance/expenses",
  "/finance/budget-vs-expense",
  "/donor/dashboard",
  "/donor/projects",
  "/donor/results",
] as const;

/** Revalidates all Manager, Staff, and Donor routes impacted by Target/Activity changes. */
export function revalidateTargetFlowPaths(): void {
  for (const path of TARGET_FLOW_PATHS) {
    revalidatePath(path);
  }
}

/** Revalidates all Manager, Finance, and Donor routes impacted by Budget/Expense changes. */
export function revalidateFinanceFlowPaths(): void {
  for (const path of FINANCE_FLOW_PATHS) {
    revalidatePath(path);
  }
}
