"use server";

import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/* ------------------------------------------------------------------ */
/* Types (exported as types only - erased at build, safe in "use server") */
/* ------------------------------------------------------------------ */

const TEAM_ROLES = [
  "Project Lead",
  "Field Officer",
  "Finance Officer",
  "Health Specialist",
  "Regional Engineer",
  "Agronomist",
  "M&E Specialist",
] as const;

export type TeamRole = (typeof TEAM_ROLES)[number];
export type StaffStatus = "Active" | "On Leave" | "Inactive";
export type ProjectOption = { id: string; name: string };

export type StaffMember = {
  id: string;
  name: string;
  role: TeamRole;
  email: string;
  phone: string;
  location: string;
  assignedProjects: ProjectOption[];
  activeTasksCount: number;
  completedTasksCount: number;
  assignedTasks: string[];
  status: StaffStatus;
  joinedDate: string;
  mustChangePassword: boolean;
};

export type NewStaffInput = {
  name: string;
  email: string;
  phone: string;
  location: string;
  role: TeamRole;
  projectIds: string[];
  tempPassword: string;
};

export type UpdateStaffInput = {
  name: string;
  email: string;
  phone: string;
  location: string;
  role: TeamRole;
  status: StaffStatus;
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

// Users that appear on the Team page (UserRole values in schema.prisma).
const TEAM_DB_ROLES = ["STAFF", "FINANCE_OFFICER"] as const;

const STATUS_FROM_DB = {
  ACTIVE: "Active",
  ON_LEAVE: "On Leave",
  INACTIVE: "Inactive",
} as const;

const STATUS_TO_DB = {
  Active: "ACTIVE",
  "On Leave": "ON_LEAVE",
  Inactive: "INACTIVE",
} as const;

const ACTIVE_ACTIVITY = new Set(["PLANNED", "IN_PROGRESS", "PENDING_REVIEW"]);
const DONE_ACTIVITY = new Set(["COMPLETED", "VERIFIED"]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}
function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function isTeamRole(value: string): value is TeamRole {
  return (TEAM_ROLES as readonly string[]).includes(value);
}

function dbRoleFor(role: TeamRole): "FINANCE_OFFICER" | "STAFF" {
  return role === "Finance Officer" ? "FINANCE_OFFICER" : "STAFF";
}

function handleError(e: unknown, fallback: string) {
  if ((e as { code?: string })?.code === "P2002") {
    return fail("A user with that email already exists.");
  }
  console.error(fallback, e);
  return fail(fallback);
}

/**
 * Only a logged-in, active PROJECT_MANAGER that belongs to an organization may
 * use these actions. Every query below is scoped to that organization.
 *
 * Uses your existing getCurrentUser() (Supabase session). Unlike the
 * redirecting requireManager() in lib/auth, this returns null so the action can
 * answer with an error instead of redirecting.
 */
async function requireManager() {
  const user = await getCurrentUser();
  if (
    !user ||
    !user.isActive ||
    user.role !== "PROJECT_MANAGER" ||
    !user.organizationId
  ) {
    return null;
  }
  return { id: user.id, organizationId: user.organizationId };
}

// Server-only client with the service-role key: needed to create/update
// Supabase login accounts for staff. Never expose this key to the browser.
function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createSupabaseAdminClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const NOT_ALLOWED = "You are not allowed to manage the team.";

// A target user must belong to the manager's organization AND be a team role,
// so a manager can never edit admins, donors, or users of another organization.
function findTeamMember(id: string, organizationId: string) {
  return prisma.user.findFirst({
    where: { id, organizationId, role: { in: [...TEAM_DB_ROLES] } },
    select: { id: true, jobTitle: true, email: true, supabaseId: true },
  });
}

async function projectsBelongToOrg(projectIds: string[], organizationId: string) {
  const count = await prisma.project.count({
    where: { id: { in: projectIds }, organizationId },
  });
  return count === new Set(projectIds).size;
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

export async function getTeamData(): Promise<
  ActionResult<{ members: StaffMember[]; projects: ProjectOption[] }>
> {
  const me = await requireManager();
  if (!me) return fail(NOT_ALLOWED);

  try {
    const [users, projects] = await Promise.all([
      prisma.user.findMany({
        where: { organizationId: me.organizationId, role: { in: [...TEAM_DB_ROLES] } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          jobTitle: true,
          location: true,
          staffStatus: true,
          mustChangePassword: true,
          createdAt: true,
          projectMemberships: {
            where: { project: { organizationId: me.organizationId } },
            select: { project: { select: { id: true, name: true } } },
          },
          assignedActivities: { select: { title: true, status: true } },
        },
      }),
      prisma.project.findMany({
        where: { organizationId: me.organizationId },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
    ]);

    const members: StaffMember[] = users.map((u) => {
      const role: TeamRole =
        u.jobTitle && isTeamRole(u.jobTitle)
          ? u.jobTitle
          : u.role === "FINANCE_OFFICER"
          ? "Finance Officer"
          : "Field Officer";

      const active = u.assignedActivities.filter((a) => ACTIVE_ACTIVITY.has(a.status));
      const done = u.assignedActivities.filter((a) => DONE_ACTIVITY.has(a.status));

      return {
        id: u.id,
        name: u.name ?? u.email,
        role,
        email: u.email,
        phone: u.phone ?? "",
        location: u.location ?? "",
        assignedProjects: u.projectMemberships.map((m) => m.project),
        activeTasksCount: active.length,
        completedTasksCount: done.length,
        assignedTasks: active.map((a) => a.title),
        status: STATUS_FROM_DB[u.staffStatus],
        joinedDate: u.createdAt.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        mustChangePassword: u.mustChangePassword,
      };
    });

    return ok({ members, projects });
  } catch (e) {
    return handleError(e, "Could not load team members.");
  }
}

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */

export async function createTeamMember(input: NewStaffInput): Promise<ActionResult> {
  const me = await requireManager();
  if (!me) return fail(NOT_ALLOWED);

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  const location = input.location.trim();
  const projectIds = [...new Set(input.projectIds)];

  if (!name) return fail("Full name is required.");
  if (!EMAIL_RE.test(email)) return fail("Enter a valid email address.");
  if (!isTeamRole(input.role)) return fail("Invalid role.");
  if (input.tempPassword.length < 8) {
    return fail("Temporary password must be at least 8 characters.");
  }
  if (projectIds.length === 0) return fail("Please assign at least one project.");

  try {
    if (!(await projectsBelongToOrg(projectIds, me.organizationId))) {
      return fail("One or more selected projects are invalid.");
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) return fail("A user with that email already exists.");

    const admin = supabaseAdmin();
    if (!admin) {
      return fail("Server is missing SUPABASE_SERVICE_ROLE_KEY in .env.");
    }

    // 1) Create the Supabase login account (Supabase stores the password hash).
    const { data: created, error: authError } = await admin.auth.admin.createUser({
      email,
      password: input.tempPassword,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (authError || !created.user) {
      console.error("Supabase createUser failed", authError);
      return fail(authError?.message ?? "Could not create the login account.");
    }

    // 2) Create the matching database profile. If it fails, undo step 1.
    try {
      await prisma.user.create({
        data: {
          supabaseId: created.user.id,
          name,
          email,
          emailVerified: new Date(),
          phone: phone || null,
          location: location || null,
          jobTitle: input.role,
          role: dbRoleFor(input.role),
          staffStatus: "ACTIVE",
          isActive: true,
          mustChangePassword: true,
          organizationId: me.organizationId,
          createdById: me.id,
          projectMemberships: {
            create: projectIds.map((projectId) => ({ projectId, role: input.role })),
          },
        },
      });
    } catch (e) {
      await admin.auth.admin.deleteUser(created.user.id);
      throw e;
    }

    return ok(null);
  } catch (e) {
    return handleError(e, "Could not create the staff account.");
  }
}

/* ------------------------------------------------------------------ */
/* Update                                                              */
/* ------------------------------------------------------------------ */

export async function updateTeamMember(
  id: string,
  input: UpdateStaffInput
): Promise<ActionResult> {
  const me = await requireManager();
  if (!me) return fail(NOT_ALLOWED);

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();

  if (!name) return fail("Full name is required.");
  if (!EMAIL_RE.test(email)) return fail("Enter a valid email address.");
  if (!isTeamRole(input.role)) return fail("Invalid role.");
  if (!(input.status in STATUS_TO_DB)) return fail("Invalid status.");

  try {
    const member = await findTeamMember(id, me.organizationId);
    if (!member) return fail("Staff member not found.");

    const emailTaken = await prisma.user.findFirst({
      where: { email, NOT: { id } },
      select: { id: true },
    });
    if (emailTaken) return fail("A user with that email already exists.");

    // The login email lives in Supabase too, so change it there first.
    if (member.supabaseId && email !== member.email) {
      const admin = supabaseAdmin();
      if (!admin) {
        return fail("Server is missing SUPABASE_SERVICE_ROLE_KEY in .env.");
      }
      const { error: authError } = await admin.auth.admin.updateUserById(
        member.supabaseId,
        { email, email_confirm: true }
      );
      if (authError) return fail(authError.message);
    }

    const staffStatus = STATUS_TO_DB[input.status];

    await prisma.user.update({
      where: { id },
      data: {
        name,
        email,
        phone: input.phone.trim() || null,
        location: input.location.trim() || null,
        jobTitle: input.role,
        role: dbRoleFor(input.role),
        staffStatus,
        isActive: staffStatus !== "INACTIVE",
        projectMemberships: { updateMany: { where: {}, data: { role: input.role } } },
      },
    });

    return ok(null);
  } catch (e) {
    return handleError(e, "Could not update the staff member.");
  }
}

export async function updateTeamMemberStatus(
  id: string,
  status: StaffStatus
): Promise<ActionResult> {
  const me = await requireManager();
  if (!me) return fail(NOT_ALLOWED);
  if (!(status in STATUS_TO_DB)) return fail("Invalid status.");

  try {
    const member = await findTeamMember(id, me.organizationId);
    if (!member) return fail("Staff member not found.");

    const staffStatus = STATUS_TO_DB[status];
    await prisma.user.update({
      where: { id },
      data: { staffStatus, isActive: staffStatus !== "INACTIVE" },
    });

    return ok(null);
  } catch (e) {
    return handleError(e, "Could not change the status.");
  }
}

export async function updateTeamMemberProjects(
  id: string,
  projectIdsInput: string[]
): Promise<ActionResult> {
  const me = await requireManager();
  if (!me) return fail(NOT_ALLOWED);

  const projectIds = [...new Set(projectIdsInput)];
  if (projectIds.length === 0) {
    return fail("A staff member must be assigned to at least one project.");
  }

  try {
    const member = await findTeamMember(id, me.organizationId);
    if (!member) return fail("Staff member not found.");

    if (!(await projectsBelongToOrg(projectIds, me.organizationId))) {
      return fail("One or more selected projects are invalid.");
    }

    await prisma.$transaction([
      prisma.projectMember.deleteMany({
        where: {
          userId: id,
          project: { organizationId: me.organizationId },
          projectId: { notIn: projectIds },
        },
      }),
      prisma.projectMember.createMany({
        data: projectIds.map((projectId) => ({
          projectId,
          userId: id,
          role: member.jobTitle,
        })),
        skipDuplicates: true,
      }),
    ]);

    return ok(null);
  } catch (e) {
    return handleError(e, "Could not update project assignments.");
  }
}