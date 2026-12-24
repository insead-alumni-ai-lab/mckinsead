/**
 * Safe post-auth return path (invite links land on
 * /engagement/:id; signing in must return there, not dashboard).
 * Only same-app absolute paths are accepted.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (!decoded.startsWith("/") || decoded.startsWith("//")) return null;
  if (decoded.includes("\\") || decoded.includes("://")) return null;
  if (
    decoded === "/login" ||
    decoded === "/signup" ||
    decoded.startsWith("/login?") ||
    decoded.startsWith("/signup?")
  ) {
    return null;
  }
  return decoded;
}

export function withNext(path: string, next: string | null): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
