import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { getManagerProjectDetail } from "@/app/actions/manager/project";
import ProjectDetailsClient from "./ProjectDetailClient";

export async function generateMetadata(
  props: PageProps<"/manager/projects/[id]">
): Promise<Metadata> {
  await connection();
  const { id } = await props.params;
  const result = await getManagerProjectDetail(id);
  if (!result.ok) {
    return { title: "Project Not Found" };
  }
  return {
    title: `${result.data.project.code} · ${result.data.project.name}`,
  };
}

export default async function ProjectDetailsPage(
  props: PageProps<"/manager/projects/[id]">
) {
  // Read the request first: the details use the current time (target deadlines)
  // and the signed-in manager, so this page must render at request time.
  await connection();

  const { id } = await props.params;
  const result = await getManagerProjectDetail(id);

  if (!result.ok) {
    return (
      <main className="p-6 sm:p-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-bold text-slate-900">{result.error}</p>
          <Link
            href="/manager/projects"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Projects Portfolio
          </Link>
        </div>
      </main>
    );
  }

  const canonicalCode = result.data.project.code;
  if (canonicalCode && id !== canonicalCode) {
    redirect(`/manager/projects/${encodeURIComponent(canonicalCode)}`);
  }

  return (
    <ProjectDetailsClient
      project={result.data.project}
      fieldEvidence={result.data.fieldEvidence}
      closureInfo={result.data.closureInfo}
    />
  );
}
