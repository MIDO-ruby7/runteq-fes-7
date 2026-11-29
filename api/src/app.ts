import { Hono } from "hono";
import { decideGithubAccess, type AccessDecision } from "../../src/lib/github-access";

export type AuthDeps = {
  decide: typeof decideGithubAccess;
  deleteUser: (userId: string) => Promise<void>;
  currentUserId: (authorization: string | undefined) => string | null;
};

export function createFestivalApi(deps: AuthDeps) {
  const app = new Hono();

  app.post("/auth/github/complete", async (c) => {
    const body = (await c.req.json()) as {
      githubId?: string;
      login?: string;
      token?: string;
      org?: string | null;
      team?: string | null;
      allowlist?: string[];
      failClosed?: boolean;
    };
    const decision: AccessDecision = await deps.decide({
      githubId: body.githubId ?? "",
      login: body.login ?? "",
      token: body.token ?? "",
      org: body.org ?? null,
      team: body.team ?? null,
      allowlist: body.allowlist ?? [],
      failClosed: Boolean(body.failClosed),
    });
    if (!decision.ok) return c.json({ error: decision.reason }, 403);
    return c.json({ ok: true, via: decision.via });
  });

  app.delete("/me", async (c) => {
    const userId = deps.currentUserId(c.req.header("authorization"));
    if (!userId) return c.json({ error: "ログインしてください。" }, 401);
    await deps.deleteUser(userId);
    return c.json({ ok: true });
  });

  return app;
}
