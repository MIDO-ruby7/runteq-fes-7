import "server-only";
import { getIronSession, type IronSession } from "iron-session";
import { cookies } from "next/headers";
import { sessionPassword } from "./config";

export type SessionUser = {
  userId: string;
  login: string;
  name: string;
  avatarUrl: string | null;
};

type SessionData = {
  user?: SessionUser;
};

export type FestivalSession = IronSession<SessionData>;

export async function getSession(): Promise<FestivalSession> {
  return getIronSession<SessionData>(await cookies(), {
    cookieName: "runteq_fes_session",
    password: sessionPassword(),
    ttl: 60 * 60 * 24 * 30,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
  });
}
