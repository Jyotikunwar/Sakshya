

// Every admin server action calls this first.
// TODO: replace the body with a real check once login is connected:
// read the session, and throw unless the user's role is PLATFORM_ADMIN.
export async function requireAdmin(): Promise<void> {
  // Intentionally empty for now. NOT SAFE for production.
}