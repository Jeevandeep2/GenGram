const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;
const RESERVED_USERNAMES = new Set([
  "admin", "api", "help", "login", "logout", "me", "null", "official",
  "profile", "profiles", "register", "root", "search", "settings", "staff",
  "support", "undefined",
]);

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function usernameError(value: string): string | null {
  const normalized = normalizeUsername(value);
  if (!USERNAME_PATTERN.test(normalized)) return "Use 3–24 letters, numbers, or underscores.";
  if (RESERVED_USERNAMES.has(normalized)) return "That username is reserved. Choose another.";
  return null;
}
