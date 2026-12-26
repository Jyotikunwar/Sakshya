import { prisma } from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import type { ProjectSector } from "@/app/generated/prisma/client";
import {
  validateCreateProjectPayload,
  type ValidatedMasterTarget,
} from "@/lib/project-master-targets";
import type {
  CreateProjectInput,
  ManagerProjectCategory,
} from "@/lib/types/manager-projects";

const categoryToSector: Record<ManagerProjectCategory, ProjectSector> = {
  "Education & Literacy": "EDUCATION",
  "Health & Nutrition": "HEALTH",
  "Skills & Livelihood": "LIVELIHOOD",
  "Water & Sanitation": "WASH",
  "Climate & Agriculture": "AGRICULTURE",
  Environment: "ENVIRONMENT",
  "Gender Equality": "GENDER_EQUALITY",
  Other: "OTHER",
};

export type ProjectCreateActor = {
  id: string;
  role: string;
  isActive: boolean;
  organizationId: string | null;
};

export type CreateProjectServiceResult =
  | {
      ok: true;
      project: {
        id: string;
        code: string;
        name: string;
        targetCount: number;
      };
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string>;
      targetErrors?: Record<number, Record<string, string>>;
    };

export async function computeNextProjectCodePreview(
  organizationId: string,
  existingCodes: string[]
): Promise<string> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { projectSequence: true },
  });
  let maxNum = org?.projectSequence ?? 0;
  for (const c of existingCodes) {
    const m = /^PRJ-(\d+)$/i.exec(c.trim());
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `PRJ-${String(maxNum + 1).padStart(3, "0")}`;
}

export async function createProjectWithMasterTargets(
  actor: ProjectCreateActor | null,
  input: CreateProjectInput | Record<string, unknown>,
  internalHooks?: {
    beforeTargetCreate?: (index: number, target: ValidatedMasterTarget) => Promise<void> | void;
  }
): Promise<CreateProjectServiceResult> {
  if (!actor || !actor.isActive) {
    return {
      ok: false,
      error: "Authentication required. Please sign in as an active Project Manager.",
    };
  }

  if (actor.role === "SUPER_ADMIN") {
    return {
      ok: false,
      error:
        "Platform Admin is not allowed to create organization projects. Only an authorized Project Manager can create projects.",
    };
  }

  if (actor.role !== "PROJECT_MANAGER") {
    return {
      ok: false,
      error: "Only an authorized Project Manager can create an organization project.",
    };
  }

  if (!actor.organizationId) {
    return {
      ok: false,
      error: "Your account is not linked to an organization.",
    };
  }

  const organizationId = actor.organizationId;

  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true, status: true },
  });
  if (!org || org.status !== "APPROVED") {
    return {
      ok: false,
      error: "Your organization must be approved before creating projects.",
    };
  }

  const validation = validateCreateProjectPayload(input as Record<string, unknown>);
  if (!validation.ok) {
    return {
      ok: false,
      error: validation.error,
      fieldErrors: validation.fieldErrors,
      targetErrors: validation.targetErrors,
    };
  }
  const payload = validation.data;

  const selectedManager = await prisma.user.findFirst({
    where: {
      id: payload.managerId,
      organizationId,
      role: "PROJECT_MANAGER",
      isActive: true,
    },
    select: { id: true, name: true, email: true },
  });

  if (!selectedManager) {
    return {
      ok: false,
      error:
        "Selected Project Manager must be an active Project Manager belonging to your organization.",
      fieldErrors: {
        managerId:
          "Selected Project Manager does not belong to your organization or does not hold the Project Manager role.",
      },
    };
  }

  const sector = categoryToSector[payload.category] ?? "OTHER";

  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const createdProject = await prisma.$transaction(async (tx) => {
        // Lock the organization's row and increment its sequence atomically.
        const orgSeqRow = await tx.organization.update({
          where: { id: organizationId },
          data: { projectSequence: { increment: 1 } },
          select: { projectSequence: true },
        });

        let seq = orgSeqRow.projectSequence;
        let projectCode = `PRJ-${String(seq).padStart(3, "0")}`;

        while (
          await tx.project.findUnique({
            where: { code: projectCode },
            select: { id: true },
          })
        ) {
          seq += 1;
          projectCode = `PRJ-${String(seq).padStart(3, "0")}`;
        }

        if (seq !== orgSeqRow.projectSequence) {
          await tx.organization.update({
            where: { id: organizationId },
            data: { projectSequence: seq },
          });
        }

        const project = await tx.project.create({
          data: {
            organizationId,
            createdById: actor.id,
            code: projectCode,
            name: payload.name,
            description: payload.description,
            sector,
            status: "ONGOING",
            province: payload.province,
            district: payload.district,
            location: payload.location,
            budget: payload.budget,
            startDate: payload.startDate,
            endDate: payload.endDate,
          },
          select: { id: true, code: true, name: true },
        });

        await tx.projectMember.create({
          data: {
            projectId: project.id,
            userId: selectedManager.id,
            role: "Project Manager",
          },
        });

        const createdTargets: Array<{
          id: string;
          code: string;
          title: string;
          level: string;
          weight: number;
          targetValue: number;
          unit: string;
        }> = [];

        for (let idx = 0; idx < payload.targets.length; idx += 1) {
          const targetInput = payload.targets[idx];
          if (internalHooks?.beforeTargetCreate) {
            await internalHooks.beforeTargetCreate(idx, targetInput);
          }

          const targetCode = `${project.code}-T${String(idx + 1).padStart(2, "0")}`;
          const createdTarget = await tx.target.create({
            data: {
              projectId: project.id,
              createdById: actor.id,
              assignedToId: null,
              code: targetCode,
              title: targetInput.title,
              description: targetInput.description,
              level: targetInput.level === "Outcome" ? "OUTCOME" : "OUTPUT",
              weight: targetInput.weight,
              targetValue: targetInput.targetValue,
              unit: targetInput.unit,
              deadline: targetInput.deadlineDate,
              status: "ACTIVE",
              isMaster: true,
            },
            select: {
              id: true,
              code: true,
              title: true,
              level: true,
              weight: true,
              unit: true,
            },
          });

          createdTargets.push({
            ...createdTarget,
            targetValue: targetInput.targetValue,
          });
        }

        if (createdTargets[0]) {
          await tx.project.update({
            where: { id: project.id },
            data: { mainTargetId: createdTargets[0].id },
          });
        }

        await tx.auditLog.create({
          data: {
            userId: actor.id,
            action: "Project created",
            module: "PROJECT",
            recordId: project.id,
            details: JSON.stringify({
              projectCode: project.code,
              projectName: project.name,
              province: payload.province,
              district: payload.district,
              budget: payload.budget,
              assignedManagerId: selectedManager.id,
              masterTargetCount: createdTargets.length,
            }),
          },
        });

        await tx.auditLog.createMany({
          data: createdTargets.map((tgt) => ({
            userId: actor.id,
            action: "Master target created",
            module: "TARGET",
            recordId: tgt.id,
            details: JSON.stringify({
              projectId: project.id,
              projectCode: project.code,
              targetCode: tgt.code,
              title: tgt.title,
              level: tgt.level,
              targetValue: tgt.targetValue,
              unit: tgt.unit,
              weight: tgt.weight,
              isMaster: true,
            }),
          })),
        });

        return {
          id: project.id,
          code: project.code,
          name: project.name,
          targetCount: createdTargets.length,
        };
      });

      return { ok: true, project: createdProject };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002" &&
        attempt < maxAttempts
      ) {
        continue;
      }
      throw err;
    }
  }

  return {
    ok: false,
    error: "Could not allocate a unique project code. Please try again.",
  };
}
