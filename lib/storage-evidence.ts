import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const EVIDENCE_BUCKET = "activity-evidence";
const DEFAULT_SIGNED_TTL_SECONDS = 3600;

let bucketPrivacyPromise: Promise<void> | null = null;

/**
 * Ensures the evidence bucket exists and is configured as private (`public: false`)
 * once per server process so evidence files require signed URLs.
 */
export async function ensurePrivateEvidenceBucket(
  adminClient?: ReturnType<typeof createAdminClient> | null
): Promise<void> {
  const admin = adminClient ?? createAdminClient();
  if (!admin) return;
  if (!bucketPrivacyPromise) {
    bucketPrivacyPromise = (async () => {
      try {
        const { data: existing, error: getErr } =
          await admin.storage.getBucket(EVIDENCE_BUCKET);
        if (!existing || getErr) {
          await admin.storage
            .createBucket(EVIDENCE_BUCKET, { public: false })
            .catch(() => null);
        } else if (existing.public) {
          await admin.storage
            .updateBucket(EVIDENCE_BUCKET, { public: false })
            .catch(() => null);
        }
      } catch {
        // Ignore transient checks; upload path also handles missing bucket.
      }
    })();
  }
  await bucketPrivacyPromise;
}

export function makeStoredEvidenceUri(path: string): string {
  const clean = path.replace(/^\/+/, "");
  return `storage://${EVIDENCE_BUCKET}/${clean}`;
}

export function extractEvidenceStoragePath(fileUrlOrPath: string): string | null {
  const trimmed = String(fileUrlOrPath ?? "").trim();
  if (!trimmed) return null;

  const storagePrefix = `storage://${EVIDENCE_BUCKET}/`;
  if (trimmed.startsWith(storagePrefix)) {
    return decodeURIComponent(trimmed.slice(storagePrefix.length)) || null;
  }

  if (!trimmed.includes("://") && !trimmed.startsWith("/")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const markers = [
      `/storage/v1/object/public/${EVIDENCE_BUCKET}/`,
      `/storage/v1/object/sign/${EVIDENCE_BUCKET}/`,
      `/storage/v1/object/authenticated/${EVIDENCE_BUCKET}/`,
    ];
    for (const marker of markers) {
      const idx = parsed.pathname.indexOf(marker);
      if (idx !== -1) {
        const raw = parsed.pathname.slice(idx + marker.length);
        return raw ? decodeURIComponent(raw) : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function evidenceFileNameFromUrl(url: string): string {
  const storagePath = extractEvidenceStoragePath(url);
  if (storagePath) {
    const last = storagePath.split("/").filter(Boolean).pop() ?? "file";
    return last.replace(/^[0-9a-f-]{36}-/i, "");
  }
  try {
    const last =
      new URL(url).pathname.split("/").filter(Boolean).pop() ?? "file";
    return decodeURIComponent(last).replace(/^[0-9a-f-]{36}-/i, "");
  } catch {
    const parts = url.split("?")[0].split("/").filter(Boolean);
    return (parts.pop() ?? "file").replace(/^[0-9a-f-]{36}-/i, "");
  }
}

/**
 * Resolves stored evidence URLs / storage URIs to short-lived private signed URLs.
 * Leaves non-evidence external URLs untouched.
 */
export async function signEvidenceUrlMap(
  urls: ReadonlyArray<string>,
  expiresInSeconds: number = DEFAULT_SIGNED_TTL_SECONDS
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const pathByInput = new Map<string, string>();

  for (const raw of urls) {
    if (!raw || result.has(raw) || pathByInput.has(raw)) continue;
    const path = extractEvidenceStoragePath(raw);
    if (path) {
      pathByInput.set(raw, path);
    } else {
      result.set(raw, raw);
    }
  }

  if (pathByInput.size === 0) return result;

  const uniquePaths = [...new Set(pathByInput.values())];
  const admin = createAdminClient();
  const storageClient = admin ?? (await createClient());

  if (admin) {
    await ensurePrivateEvidenceBucket(admin);
  }

  const signedByPath = new Map<string, string>();
  try {
    const { data, error } = await storageClient.storage
      .from(EVIDENCE_BUCKET)
      .createSignedUrls(uniquePaths, expiresInSeconds);

    if (!error && Array.isArray(data)) {
      for (const item of data) {
        if (item.path && item.signedUrl) {
          signedByPath.set(item.path, item.signedUrl);
        }
      }
    }
  } catch {
    // Fall back to individual signing below if batch signing fails.
  }

  // Fallback for any missing paths
  const missing = uniquePaths.filter((p) => !signedByPath.has(p));
  if (missing.length > 0) {
    await Promise.all(
      missing.map(async (p) => {
        try {
          const { data } = await storageClient.storage
            .from(EVIDENCE_BUCKET)
            .createSignedUrl(p, expiresInSeconds);
          if (data?.signedUrl) {
            signedByPath.set(p, data.signedUrl);
          }
        } catch {
          // Ignore individual failures
        }
      })
    );
  }

  for (const [raw, path] of pathByInput.entries()) {
    result.set(raw, signedByPath.get(path) ?? raw);
  }

  return result;
}

const PROOF_MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_PROOF_MIMES: Record<string, true> = {
  "application/pdf": true,
  "image/jpeg": true,
  "image/jpg": true,
  "image/png": true,
  "image/webp": true,
};

function resolveProofMime(file: File): string | null {
  const raw = file.type.toLowerCase().trim();
  if (raw && ALLOWED_PROOF_MIMES[raw]) {
    return raw === "image/jpg" ? "image/jpeg" : raw;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "application/pdf";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return null;
}

export async function uploadPrivateProofFile(
  file: File,
  folder: string
): Promise<{ ok: true; uri: string; fileName: string } | { ok: false; error: string }> {
  const contentType = resolveProofMime(file);
  if (!contentType) {
    return { ok: false, error: "Use a PDF, JPG, JPEG, PNG, or WebP payment proof file." };
  }
  if (file.size <= 0) {
    return { ok: false, error: "The selected payment proof file is empty." };
  }
  if (file.size > PROOF_MAX_BYTES) {
    return { ok: false, error: "Payment proof file must be 5 MB or smaller." };
  }

  const admin = createAdminClient();
  const storageClient = admin ?? (await createClient());
  if (admin) {
    await ensurePrivateEvidenceBucket(admin);
  }

  const cleanName = file.name.replace(/[^\w.\- ]/g, "_").slice(0, 80);
  const path = `${folder}/${randomUUID()}-${cleanName}`;
  const body = Buffer.from(await file.arrayBuffer());

  const { error } = await storageClient.storage
    .from(EVIDENCE_BUCKET)
    .upload(path, body, { contentType });

  if (error) {
    console.error("uploadPrivateProofFile error:", error);
    return { ok: false, error: `Proof upload failed (${error.message || "storage error"}).` };
  }

  return { ok: true, uri: makeStoredEvidenceUri(path), fileName: file.name };
}

export async function removePrivateStorageUri(uri: string | null | undefined): Promise<void> {
  if (!uri) return;
  const path = extractEvidenceStoragePath(uri);
  if (!path) return;
  try {
    const admin = createAdminClient();
    const storageClient = admin ?? (await createClient());
    await storageClient.storage.from(EVIDENCE_BUCKET).remove([path]);
  } catch (e) {
    console.error("removePrivateStorageUri error:", e);
  }
}
