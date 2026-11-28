import { isAdminLogin } from "./config";

export type AdminAccess = "anonymous" | "forbidden" | "ok";

export function adminAccess(user: { login: string } | null): AdminAccess {
  if (!user) return "anonymous";
  return isAdminLogin(user.login) ? "ok" : "forbidden";
}
