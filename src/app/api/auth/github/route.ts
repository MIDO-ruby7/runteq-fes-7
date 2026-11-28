import { NextResponse } from "next/server";
import { isGithubOAuthConfigured, safeNext } from "@/lib/config";
import { githubAuthorizeUrl } from "@/lib/github";

export async function GET(request: Request) {
  if (!isGithubOAuthConfigured()) {
    return NextResponse.redirect(new URL("/login?error=github_config", request.url));
  }
  const next = safeNext(new URL(request.url).searchParams.get("next"));
  const state = crypto.randomUUID();
  const response = NextResponse.redirect(githubAuthorizeUrl(state));
  const cookie = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  };
  response.cookies.set("oauth_state", state, cookie);
  response.cookies.set("oauth_next", next, cookie);
  return response;
}
