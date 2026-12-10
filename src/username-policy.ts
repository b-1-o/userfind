/**
 * Names intentionally excluded from every discovery and manual-check path.
 * Telegram may report an account as occupied even when a username cannot
 * actually be claimed through the normal username flow.
 */
export const EXCLUDED_USERNAMES = new Set(["dobro"]);

export function isExcludedUsername(username: string): boolean {
  return EXCLUDED_USERNAMES.has(username.trim().replace(/^@/, "").toLowerCase());
}
