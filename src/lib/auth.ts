import "server-only";
import { isAdminLogin } from "./config";
import { db } from "./db/client";
import { findUserById, type DbUser } from "./db/queries";
import { getSession } from "./session";

export type CurrentUser = {
  id: string;
  login: string;
  name: string;
  avatarUrl: string | null;
  isAdmin: boolean;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  const user = session.user;
  if (!user?.userId || !user.login) return null;
  return {
    id: user.userId,
    login: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatarUrl,
    isAdmin: isAdminLogin(user.login),
  };
}

/** Re-reads the account from the database so actions do not trust a stale cookie alone. */
export async function getDbUser(): Promise<DbUser | null> {
  const current = await getCurrentUser();
  if (!current) return null;
  const database = await db();
  return findUserById(database, current.id);
}
