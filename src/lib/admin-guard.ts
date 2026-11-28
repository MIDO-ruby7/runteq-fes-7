export function hostnameOf(host: string): string {
  return host.split(":")[0]?.toLowerCase() ?? "";
}

export type AdminDecision =
  | { type: "allow" }
  | { type: "rewrite"; pathname: string }
  | { type: "login"; next: string }
  | { type: "forbid" };

const STATIC = /^\/(_next|favicon|lanterns|illust|stamps|seed|icons)(\/|$)/;

export function decideAdminRequest(input: {
  host: string;
  pathname: string;
  adminHost?: string;
  isAdmin: boolean;
}): AdminDecision {
  const host = hostnameOf(input.host);
  const configured = (input.adminHost ?? "").trim().toLowerCase();
  const onAdminHost = configured !== "" && host === configured;
  const { pathname } = input;
  if (STATIC.test(pathname)) return { type: "allow" };

  const ops = pathname === "/ops" || pathname.startsWith("/ops/");
  const adminApi = pathname.startsWith("/api/admin");
  const login = pathname === "/login" || pathname.startsWith("/api/auth");

  if (onAdminHost) {
    if (login) return { type: "allow" };
    if (!input.isAdmin) {
      if (pathname.startsWith("/api")) return { type: "forbid" };
      return { type: "login", next: pathname };
    }
    if (ops || adminApi || pathname.startsWith("/api/")) return { type: "allow" };
    const suffix = pathname === "/" ? "" : pathname;
    return { type: "rewrite", pathname: `/ops${suffix}` };
  }

  if (ops || adminApi) {
    if (input.isAdmin) return { type: "allow" };
    if (adminApi) return { type: "forbid" };
    return { type: "login", next: pathname };
  }
  return { type: "allow" };
}
