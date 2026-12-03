import "server-only";

/**
 * Team accounts with unlimited live research whose research is always saved
 * (our test history). Set on the server only: DEVELOPER_EMAILS="a@x.com,b@y.com".
 * The list is never sent to the browser; the API only says `developer: true`
 * for the signed-in user's own account.
 */
export function isDeveloperEmail(email: string | null | undefined): boolean {
  const target = email?.trim().toLowerCase();
  if (!target) return false;
  return (process.env.DEVELOPER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(target);
}
