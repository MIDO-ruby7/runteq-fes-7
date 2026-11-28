import { getIronSession } from "iron-session";
import { NextResponse, type NextRequest } from "next/server";
import { decideAdminRequest } from "@/lib/admin-guard";
import { isAdminLogin, sessionPassword } from "@/lib/config";

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const session = await getIronSession<{ user?: { login: string } }>(request, response, {
    cookieName: "runteq_fes_session",
    password: sessionPassword(),
  });
  const decision = decideAdminRequest({
    host: request.headers.get("host") ?? "",
    pathname: request.nextUrl.pathname,
    adminHost: process.env.ADMIN_HOST,
    isAdmin: Boolean(session.user && isAdminLogin(session.user.login)),
  });
  if (decision.type === "allow") return response;
  if (decision.type === "forbid") return new NextResponse("運営だけが開けます。", { status: 403 });
  if (decision.type === "login") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(decision.next)}`;
    return NextResponse.redirect(url);
  }
  const url = request.nextUrl.clone();
  url.pathname = decision.pathname;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
