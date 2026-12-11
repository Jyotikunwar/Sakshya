export const ADMIN_COOKIE_NAME = "sakshya_admin_session";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export function getConfiguredAdminCredentials(): { email: string; password: string } | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || !password) return null;
  return { email, password };
}

function getAdminSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD ||
    "sakshya-local-admin-secret"
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function sha256ConstantEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const viewA = new Uint8Array(hashA);
  const viewB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < viewA.length; i += 1) {
    diff |= viewA[i] ^ viewB[i];
  }
  return diff === 0;
}

async function signPayload(payloadB64: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getAdminSessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payloadB64));
  return toBase64Url(new Uint8Array(sig));
}

export async function verifyAdminCredentials(email: string, password: string): Promise<boolean> {
  const creds = getConfiguredAdminCredentials();
  if (!creds) return false;

  const [emailOk, passwordOk] = await Promise.all([
    sha256ConstantEqual(email.trim().toLowerCase(), creds.email),
    sha256ConstantEqual(password, creds.password),
  ]);
  return emailOk && passwordOk;
}

export async function createAdminSessionToken(email: string): Promise<string> {
  const payload = JSON.stringify({
    email: email.trim().toLowerCase(),
    exp: Date.now() + SESSION_TTL_MS,
  });
  const payloadB64 = toBase64Url(new TextEncoder().encode(payload));
  const signature = await signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export async function verifyAdminSessionToken(
  token: string | undefined
): Promise<{ email: string } | null> {
  if (!token) return null;
  const creds = getConfiguredAdminCredentials();
  if (!creds) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) return null;

  const expectedSig = await signPayload(payloadB64);
  const sigValid = await sha256ConstantEqual(signature, expectedSig);
  if (!sigValid) return null;

  const payloadBytes = fromBase64Url(payloadB64);
  if (!payloadBytes) return null;

  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      email?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.email !== "string" || typeof parsed.exp !== "number") {
      return null;
    }
    if (parsed.exp <= Date.now()) {
      return null;
    }
    if (parsed.email.toLowerCase() !== creds.email) {
      return null;
    }
    return { email: creds.email };
  } catch {
    return null;
  }
}
