export type AdminAccess = "anonymous" | "forbidden" | "ok";

export function adminAccess(user: { role: string } | null): AdminAccess {
  if (!user) return "anonymous";
  return user.role === "admin" ? "ok" : "forbidden";
}
