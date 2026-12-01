import { isAdminGithubId } from "./config";

export type AdminAccess = "anonymous" | "forbidden" | "ok";

export function adminAccess(user: { githubId: string } | null): AdminAccess {
  if (!user) return "anonymous";
  return isAdminGithubId(user.githubId) ? "ok" : "forbidden";
}
