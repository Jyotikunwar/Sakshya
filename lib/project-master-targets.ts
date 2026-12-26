import {
  getDistrictsForProvince,
  isValidDistrictForProvince,
} from "./nepal-locations";

export const MASTER_TARGET_UNITS = [
  "People",
  "Students",
  "Beneficiaries",
  "Households",
  "Women",
  "Children",
  "Training Sessions",
  "Health Camps",
  "Organizations",
  "Percentage",
] as const;

export type MasterTargetUnit = (typeof MASTER_TARGET_UNITS)[number];

export const MASTER_TARGET_LEVELS = ["Output", "Outcome"] as const;
export type MasterTargetLevel = (typeof MASTER_TARGET_LEVELS)[number];

export const MAX_MASTER_TARGETS = 20;
export const MAX_PROJECT_NAME_LENGTH = 180;
export const MAX_PROJECT_DESCRIPTION_LENGTH = 2000;
export const MAX_PROJECT_LOCATION_LENGTH = 180;
export const MAX_TARGET_TITLE_LENGTH = 120;
export const MAX_TARGET_DESCRIPTION_LENGTH = 500;
export const MAX_MONETARY_AMOUNT = 999_999_999_999.99; // Decimal(14, 2) ceiling (< 1e12)
export const MAX_TARGET_VALUE = 1_000_000_000; // Matches Decimal(14, 2) & staff/activities limit

export const VALID_UNIT_SET = new Set<string>(MASTER_TARGET_UNITS);
export const VALID_LEVEL_SET = new Set<string>(MASTER_TARGET_LEVELS);

export const PROJECT_CATEGORIES = [
  "Education & Literacy",
  "Health & Nutrition",
  "Skills & Livelihood",
  "Water & Sanitation",
  "Climate & Agriculture",
  "Environment",
  "Gender Equality",
  "Other",
] as const;

export const VALID_CATEGORY_SET = new Set<string>(PROJECT_CATEGORIES);

export const NEPAL_PROVINCES = [
  "Bagmati Province",
  "Gandaki Province",
  "Koshi Province",
  "Madhesh Province",
  "Lumbini Province",
  "Karnali Province",
  "Sudurpashchim Province",
] as const;

export const VALID_PROVINCE_SET = new Set<string>(NEPAL_PROVINCES);

/**
 * Distributes 100 integer percentage points evenly across `count` targets.
 * Example: count = 3 -> [34, 33, 33].
 */
export function distributeWeightsEqually(count: number): number[] {
  if (!Number.isInteger(count) || count < 1 || count > MAX_MASTER_TARGETS) {
    return [];
  }
  const base = Math.floor(100 / count);
  const remainder = 100 % count;
  return Array.from({ length: count }, (_, idx) =>
    idx < remainder ? base + 1 : base
  );
}

/**
 * Parses a strict YYYY-MM-DD calendar day as UTC midnight, rejecting
 * rolled-over calendar dates such as 2026-02-31.
 */
export function parseStrictUtcDate(raw: unknown): Date | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!m) return null;

  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(d.getTime()) ||
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

/**
 * Strictly parses a finite positive numeric value (rejects "", whitespace,
 * non-numeric strings, NaN, Infinity, 0, negatives, and excessive values).
 */
export function parseFinitePositiveNumber(
  raw: unknown,
  maxAllowed: number
): number | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw <= 0 || raw > maxAllowed) return null;
    return raw;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n <= 0 || n > maxAllowed) return null;
    return n;
  }
  return null;
}

export type MasterTargetDraftInput = {
  title: string;
  description?: string;
  level: MasterTargetLevel;
  targetValue: number | string;
  unit: string;
  weight: number | string;
  deadline: string;
};

export type ValidatedMasterTarget = {
  title: string;
  description: string | null;
  level: MasterTargetLevel;
  targetValue: number;
  unit: MasterTargetUnit;
  weight: number;
  deadlineIso: string;
  deadlineDate: Date;
};

export type ValidatedProjectCreatePayload = {
  name: string;
  description: string;
  category: (typeof PROJECT_CATEGORIES)[number];
  location: string;
  district: string;
  province: string;
  budget: number;
  startDateIso: string;
  startDate: Date;
  endDateIso: string;
  endDate: Date;
  managerId: string;
  targets: ValidatedMasterTarget[];
};

export type ProjectCreateValidationResult =
  | { ok: true; data: ValidatedProjectCreatePayload }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string>;
      targetErrors?: Record<number, Record<string, string>>;
    };

/**
 * Validates the complete Create Project + Master Targets payload using the
 * exact same rules on client and server.
 */
export function validateCreateProjectPayload(raw: {
  name?: unknown;
  description?: unknown;
  category?: unknown;
  location?: unknown;
  district?: unknown;
  province?: unknown;
  budget?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  managerId?: unknown;
  targets?: unknown;
}): ProjectCreateValidationResult {
  const fieldErrors: Record<string, string> = {};
  const targetErrors: Record<number, Record<string, string>> = {};

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const description = typeof raw.description === "string" ? raw.description.trim() : "";
  const category = typeof raw.category === "string" ? raw.category.trim() : "";
  const location = typeof raw.location === "string" ? raw.location.trim() : "";
  const districtRaw = typeof raw.district === "string" ? raw.district.trim() : "";
  const province = typeof raw.province === "string" ? raw.province.trim() : "";
  const managerId = typeof raw.managerId === "string" ? raw.managerId.trim() : "";

  if (!name) {
    fieldErrors.name = "Project name is required.";
  } else if (name.length > MAX_PROJECT_NAME_LENGTH) {
    fieldErrors.name = `Project name must be ${MAX_PROJECT_NAME_LENGTH} characters or less.`;
  }

  if (!description) {
    fieldErrors.description = "Project description is required.";
  } else if (description.length > MAX_PROJECT_DESCRIPTION_LENGTH) {
    fieldErrors.description = `Project description must be ${MAX_PROJECT_DESCRIPTION_LENGTH} characters or less.`;
  }

  if (!VALID_CATEGORY_SET.has(category)) {
    fieldErrors.category = "Select a valid project category.";
  }

  if (!location) {
    fieldErrors.location = "Location is required.";
  } else if (location.length > MAX_PROJECT_LOCATION_LENGTH) {
    fieldErrors.location = `Location must be ${MAX_PROJECT_LOCATION_LENGTH} characters or less.`;
  }

  if (!province || !VALID_PROVINCE_SET.has(province)) {
    fieldErrors.province = "Select a valid province.";
  }

  let district = districtRaw;
  if (!districtRaw) {
    fieldErrors.district = "District is required.";
  } else if (VALID_PROVINCE_SET.has(province)) {
    if (!isValidDistrictForProvince(province, districtRaw)) {
      fieldErrors.district = "Select a valid district for the selected province.";
    } else {
      const matched = getDistrictsForProvince(province).find(
        (d) => d.toLowerCase() === districtRaw.toLowerCase()
      );
      if (matched) district = matched;
    }
  }

  const budget = parseFinitePositiveNumber(raw.budget, MAX_MONETARY_AMOUNT);
  if (budget === null) {
    fieldErrors.budget =
      "Approved budget must be a valid positive amount within NPR 999,999,999,999.99.";
  }

  const startDate = parseStrictUtcDate(raw.startDate);
  const endDate = parseStrictUtcDate(raw.endDate);
  if (!startDate) {
    fieldErrors.startDate = "Valid project start date (YYYY-MM-DD) is required.";
  }
  if (!endDate) {
    fieldErrors.endDate = "Valid project end date (YYYY-MM-DD) is required.";
  }
  if (startDate && endDate && endDate <= startDate) {
    fieldErrors.endDate = "Project end date must be after start date.";
  }

  if (!managerId) {
    fieldErrors.managerId = "Project Manager is required.";
  }

  const rawTargets = Array.isArray(raw.targets) ? raw.targets : null;
  if (!rawTargets || rawTargets.length === 0) {
    fieldErrors.targets = "At least one Project Master Target is required.";
  } else if (rawTargets.length > MAX_MASTER_TARGETS) {
    fieldErrors.targets = `A project can have at most ${MAX_MASTER_TARGETS} master targets.`;
  }

  const validatedTargets: ValidatedMasterTarget[] = [];
  const seenTitles = new Map<string, number>();
  let totalWeight = 0;

  if (rawTargets && rawTargets.length > 0 && rawTargets.length <= MAX_MASTER_TARGETS) {
    rawTargets.forEach((item, idx) => {
      const tErr: Record<string, string> = {};
      const obj = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;

      const title = typeof obj.title === "string" ? obj.title.trim() : "";
      if (!title) {
        tErr.title = "Target title is required.";
      } else if (title.length > MAX_TARGET_TITLE_LENGTH) {
        tErr.title = `Target title must be ${MAX_TARGET_TITLE_LENGTH} characters or less.`;
      } else {
        const normalized = title.toLowerCase();
        if (seenTitles.has(normalized)) {
          tErr.title = `Duplicate target title "${title}" is not allowed in the same project.`;
        } else {
          seenTitles.set(normalized, idx);
        }
      }

      const tDescRaw = typeof obj.description === "string" ? obj.description.trim() : "";
      if (tDescRaw.length > MAX_TARGET_DESCRIPTION_LENGTH) {
        tErr.description = `Description must be ${MAX_TARGET_DESCRIPTION_LENGTH} characters or less.`;
      }

      const level = typeof obj.level === "string" ? obj.level.trim() : "";
      if (!VALID_LEVEL_SET.has(level)) {
        tErr.level = "Target level must be Output or Outcome.";
      }

      const targetValue = parseFinitePositiveNumber(
        obj.targetValue,
        MAX_TARGET_VALUE
      );
      if (targetValue === null) {
        tErr.targetValue =
          "Target value must be a valid finite number greater than 0.";
      }

      const unit = typeof obj.unit === "string" ? obj.unit.trim() : "";
      if (!VALID_UNIT_SET.has(unit)) {
        tErr.unit = "Select a supported unit from the list.";
      }

      const rawWeight =
        typeof obj.weight === "number"
          ? obj.weight
          : typeof obj.weight === "string" && obj.weight.trim() !== ""
            ? Number(obj.weight.trim())
            : Number.NaN;
      if (
        !Number.isFinite(rawWeight) ||
        !Number.isInteger(rawWeight) ||
        rawWeight < 1 ||
        rawWeight > 100
      ) {
        tErr.weight = "Weight must be a whole number between 1% and 100%.";
      } else {
        totalWeight += rawWeight;
      }

      const deadlineDate = parseStrictUtcDate(obj.deadline);
      if (!deadlineDate) {
        tErr.deadline = "Valid target deadline (YYYY-MM-DD) is required.";
      } else if (
        startDate &&
        endDate &&
        (deadlineDate < startDate || deadlineDate > endDate)
      ) {
        tErr.deadline =
          "Target deadline must fall within the project start and end dates.";
      }

      if (Object.keys(tErr).length > 0) {
        targetErrors[idx] = tErr;
      } else {
        validatedTargets.push({
          title,
          description: tDescRaw || null,
          level: level as MasterTargetLevel,
          targetValue: Math.round(targetValue! * 100) / 100,
          unit: unit as MasterTargetUnit,
          weight: rawWeight,
          deadlineIso: (obj.deadline as string).trim(),
          deadlineDate: deadlineDate!,
        });
      }
    });

    if (totalWeight !== 100) {
      fieldErrors.targets = `Master target weights must total exactly 100% (currently ${totalWeight}%).`;
    }
  }

  const firstFieldError = Object.values(fieldErrors)[0];
  const firstTargetErrIndex = Object.keys(targetErrors)[0];
  const firstTargetError =
    firstTargetErrIndex !== undefined
      ? `Target #${Number(firstTargetErrIndex) + 1}: ${
          Object.values(targetErrors[Number(firstTargetErrIndex)])[0]
        }`
      : undefined;

  if (firstFieldError || firstTargetError) {
    return {
      ok: false,
      error: firstFieldError ?? firstTargetError ?? "Invalid project data.",
      fieldErrors,
      targetErrors,
    };
  }

  return {
    ok: true,
    data: {
      name,
      description,
      category: category as (typeof PROJECT_CATEGORIES)[number],
      location,
      district,
      province,
      budget: Math.round(budget! * 100) / 100,
      startDateIso: (raw.startDate as string).trim(),
      startDate: startDate!,
      endDateIso: (raw.endDate as string).trim(),
      endDate: endDate!,
      managerId,
      targets: validatedTargets,
    },
  };
}
