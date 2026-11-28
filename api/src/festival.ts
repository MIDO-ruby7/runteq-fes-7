import { Hono } from "hono";
import { isAdminLogin, isDevLoginEnabled, isGithubOAuthConfigured, isProduction } from "../../src/lib/config";
import { addComment, dashboardCounts, listComments, listLiveFeed, listHeroBubbles, listVideoJobs, reactionCounts, reactionMine, toggleReaction } from "../../src/lib/db/community";
import { db } from "../../src/lib/db/client";
import { findOwnedEntry, findUserById, getEntryDetail, listForVoting, listPublicEntries, saveEntry, upsertDevUser, upsertGithubUser, castVote, withdrawVote } from "../../src/lib/db/queries";
import { videoJobs } from "../../src/lib/db/schema";
import { threadComments, type CommentRow } from "../../src/lib/comments";
import { HEART_STAMP, isStamp } from "../../src/lib/stamps";
import { decideGithubAccess, githubAccessFromEnv } from "../../src/lib/github-access";
import { exchangeGithubCode, githubAuthorizeUrl } from "../../src/lib/github";
import { deleteUserData, listAllowlist, purgePersonalData } from "../../src/lib/privacy";
import { getPhase, phaseLabel, phaseMessage, isPreviewId, resolveNow, festivalCalendar } from "../../src/lib/phase";
import { loadCalendar } from "../../src/lib/settings";
import { listShots, replaceShots } from "../../src/lib/shot-store";
import { validateShotFile } from "../../src/lib/shots";
import { objectStore } from "../../src/lib/video/storage";
import { buildIntroScript } from "../../src/lib/video/script";
import { kickVideoQueue } from "../../src/lib/video/queue";
import { appUrl } from "../../src/lib/config";
import { eq } from "drizzle-orm";
import { openSession, readCookie, sealSession, sessionCookie } from "./session";

async function clock(preview: string | null) {
  const database = await db();
  const calendar = await loadCalendar(database).catch(() => festivalCalendar);
  const realNow = new Date();
  const now = isPreviewId(preview) && process.env.NODE_ENV !== "production" ? resolveNow(preview, realNow) : realNow;
  return { now, calendar, database };
}

async function userFrom(c: { req: { header: (name: string) => string | undefined } }) {
  const session = await openSession(readCookie(c.req.header("cookie"), "runteq_fes_session"));
  if (!session) return null;
  const row = await findUserById(await db(), session.userId);
  if (!row) return null;
  return { ...row, isAdmin: isAdminLogin(row.login) };
}

function originOk(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return false;
  try {
    const from = new URL(origin).host;
    return from === new URL(appUrl()).host || from === host;
  } catch {
    return false;
  }
}

export function createApp() {
  const app = new Hono();

  app.use("*", async (c, next) => {
    if (c.req.method === "GET" || c.req.method === "HEAD" || c.req.method === "OPTIONS") return next();
    if (!originOk(c.req.header("origin"), c.req.header("host"))) return c.json({ error: "別のサイトからは操作できません。" }, 403);
    return next();
  });

  app.get("/api/health", (c) => c.json({ ok: true }));

  app.get("/api/session", async (c) => {
    const user = await userFrom(c);
    return c.json({ user });
  });

  app.get("/api/phase", async (c) => {
    const { now, calendar } = await clock(c.req.query("preview") ?? null);
    const phase = getPhase(now, calendar);
    return c.json({ phase, label: phaseLabel[phase], message: phaseMessage[phase] });
  });

  app.get("/api/hero-bubbles", async (c) => {
    const { now, calendar, database } = await clock(c.req.query("preview") ?? null);
    const payload = await listHeroBubbles(database, now.getTime(), calendar);
    return c.json({ ...payload, asOf: now.getTime() });
  });

  app.get("/api/live", async (c) => c.json(await listLiveFeed(await db())));

  app.get("/api/entries", async (c) => {
    const database = await db();
    const entries = await listPublicEntries(database, {
      q: c.req.query("q"),
      category: c.req.query("category"),
      entryType: c.req.query("type"),
      sort: c.req.query("sort"),
    });
    const counts = await reactionCounts(database, "entry", entries.map((entry) => entry.id));
    return c.json({
      entries: entries.map((entry) => ({ ...entry, stamps: counts.get(entry.id) ?? [] })),
    });
  });

  app.get("/api/entries/:id", async (c) => {
    const database = await db();
    const entry = await getEntryDetail(database, c.req.param("id"));
    if (!entry || entry.hidden || !entry.verified) return c.json({ error: "見つかりません。" }, 404);
    const shots = await listShots(database, entry.id);
    const viewer = await userFrom(c);
    const rows = await listComments(database, entry.id, false);
    const [counts, mine, entryCounts, entryMine] = await Promise.all([
      reactionCounts(database, "comment", rows.map((row) => row.id)),
      reactionMine(database, viewer?.id ?? "", "comment", rows.map((row) => row.id)),
      reactionCounts(database, "entry", [entry.id]),
      reactionMine(database, viewer?.id ?? "", "entry", [entry.id]),
    ]);
    const shaped: CommentRow[] = rows.map((row) => {
      const all = counts.get(row.id) ?? [];
      return {
        id: row.id,
        parentId: row.parentId,
        body: row.body,
        createdAt: row.createdAt,
        name: row.authorName,
        login: row.login,
        author: row.userId === entry.ownerId,
        stamps: all.filter((item) => item.stamp !== HEART_STAMP),
        hearts: all.find((item) => item.stamp === HEART_STAMP)?.count ?? 0,
        mine: mine.get(row.id) ?? [],
      };
    });
    return c.json({
      entry,
      shots,
      stamps: entryCounts.get(entry.id) ?? [],
      mine: entryMine.get(entry.id) ?? [],
      comments: threadComments(shaped),
    });
  });

  app.get("/api/vote", async (c) => {
    const user = await userFrom(c);
    const { entries, used } = await listForVoting(await db(), user ? { id: user.id, login: user.login } : null);
    return c.json({ entries, used });
  });

  app.post("/api/entries", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const body = (await c.req.json()) as Record<string, string> & { shots?: { path: string; alt?: string; cover?: boolean }[] };
    const { now, calendar, database } = await clock(typeof body.preview === "string" ? body.preview : null);
    const raw: Record<string, string> = {};
    for (const [key, value] of Object.entries(body)) {
      if (typeof value === "string") raw[key] = value;
    }
    const saved = await saveEntry(database, { owner: user, now, calendar, raw });
    if (!saved.ok) return c.json({ error: saved.error }, 400);
    if (Array.isArray(body.shots)) {
      const shots = await replaceShots(database, saved.id, body.shots);
      if (!shots.ok) return c.json({ error: shots.error }, 400);
    }
    const { enqueueIntro } = await import("../../src/lib/db/community");
    await enqueueIntro(database, saved.id);
    kickVideoQueue();
    return c.json({ id: saved.id });
  });

  app.post("/api/uploads/shots", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const form = await c.req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return c.json({ error: "ファイルがありません。" }, 400);
    const check = validateShotFile({ size: file.size, mime: file.type });
    if (!check.ok) return c.json({ error: check.error }, 400);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : file.type === "image/gif" ? "gif" : "jpg";
    const key = `shots/${crypto.randomUUID()}.${ext}`;
    await objectStore().put(key, Buffer.from(await file.arrayBuffer()), file.type);
    return c.json({ path: key, alt: "" });
  });

  app.get("/api/media/*", async (c) => {
    const key = c.req.path.replace(/^\/api\/media\//, "");
    const file = await objectStore().get(key);
    if (!file) return c.notFound();
    return c.body(new Uint8Array(file.body), 200, { "Content-Type": file.contentType, "Cache-Control": "public, max-age=3600" });
  });

  app.post("/api/votes", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const body = (await c.req.json()) as { entryId?: string; preview?: string };
    const { now } = await clock(typeof body.preview === "string" ? body.preview : null);
    const result = await castVote(await db(), { now, voterId: user.id, entryId: body.entryId ?? "", maxVotes: 3 });
    if (!result.ok) return c.json({ error: "投票できません。" }, 400);
    return c.json({ ok: true });
  });

  app.delete("/api/votes/:entryId", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const { now } = await clock(null);
    const result = await withdrawVote(await db(), { now, voterId: user.id, entryId: c.req.param("entryId") });
    if (!result.ok) return c.json({ error: "取り消せません。" }, 400);
    return c.json({ ok: true });
  });

  app.post("/api/comments", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const body = (await c.req.json()) as { entryId?: string; body?: string; parentId?: string | null };
    if (!body.entryId) return c.json({ error: "作品がありません。" }, 400);
    const database = await db();
    const entry = await getEntryDetail(database, body.entryId);
    if (!entry || entry.hidden || !entry.verified) return c.json({ error: "見つかりません。" }, 404);
    const saved = await addComment(database, {
      entryId: body.entryId,
      userId: user.id,
      body: body.body ?? "",
      parentId: body.parentId,
    });
    if (!saved.ok) return c.json({ error: saved.error }, 400);
    return c.json({
      comment: {
        id: saved.id,
        parentId: body.parentId || null,
        body: (body.body ?? "").trim(),
        createdAt: saved.createdAt,
        name: user.name,
        login: user.login,
        author: user.id === entry.ownerId,
        stamps: [],
        hearts: 0,
        mine: [],
        replies: [],
      },
    });
  });

  app.post("/api/reactions", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const body = (await c.req.json()) as { targetType?: "entry" | "comment"; targetId?: string; stamp?: string };
    if (!body.targetId || !body.stamp || (body.targetType !== "entry" && body.targetType !== "comment") || !isStamp(body.stamp)) {
      return c.json({ error: "スタンプを確認してください。" }, 400);
    }
    const result = await toggleReaction(await db(), {
      userId: user.id,
      targetType: body.targetType,
      targetId: body.targetId,
      stamp: body.stamp,
    });
    if (!result.ok) return c.json({ error: "スタンプを確認してください。" }, 400);
    return c.json({ ok: true, added: result.added });
  });

  app.post("/api/auth/dev", async (c) => {
    if (!isDevLoginEnabled()) return c.json({ error: "開発用ログインは無効です。" }, 403);
    const body = (await c.req.json()) as { login?: string; name?: string };
    const result = await upsertDevUser(await db(), body.login ?? "", body.name);
    if (!result.ok) return c.json({ error: result.error }, 400);
    const token = await sealSession({
      userId: result.user.id,
      login: result.user.login,
      name: result.user.name,
      avatarUrl: result.user.avatarUrl,
    });
    c.header("Set-Cookie", sessionCookie(token));
    return c.json({ ok: true });
  });

  app.get("/api/auth/github", (c) => {
    if (!isGithubOAuthConfigured()) return c.json({ error: "github_config" }, 400);
    return c.redirect(githubAuthorizeUrl(crypto.randomUUID()));
  });

  app.get("/api/auth/callback", async (c) => {
    const code = c.req.query("code");
    if (!code) return c.json({ error: "state" }, 400);
    try {
      const { profile, accessToken } = await exchangeGithubCode(code);
      const database = await db();
      const configured = githubAccessFromEnv();
      const decision = await decideGithubAccess({
        login: profile.login,
        token: accessToken,
        org: configured.org,
        team: configured.team,
        allowlist: [...configured.allowlist, ...(await listAllowlist(database))],
        failClosed: configured.failClosed || isProduction(),
      });
      if (!decision.ok) return c.json({ error: decision.reason }, 403);
      const user = await upsertGithubUser(database, profile);
      const token = await sealSession({ userId: user.id, login: user.login, name: user.name, avatarUrl: user.avatarUrl });
      c.header("Set-Cookie", sessionCookie(token));
      return c.redirect("/");
    } catch {
      return c.json({ error: "github" }, 400);
    }
  });

  app.post("/api/auth/logout", (c) => {
    c.header("Set-Cookie", sessionCookie("", true));
    return c.json({ ok: true });
  });

  app.delete("/api/me", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    await deleteUserData(await db(), user.id);
    c.header("Set-Cookie", sessionCookie("", true));
    return c.json({ ok: true });
  });

  app.get("/api/me/entry", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ entry: null, shots: [] });
    const entry = await findOwnedEntry(await db(), user.id);
    if (!entry) return c.json({ entry: null, shots: [] });
    return c.json({ entry, shots: await listShots(await db(), entry.id) });
  });

  app.get("/api/ops/summary", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    return c.json(await dashboardCounts(await db()));
  });

  app.get("/api/ops/videos", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    return c.json({ jobs: await listVideoJobs(await db()) });
  });

  app.post("/api/ops/videos/generate", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const body = (await c.req.json()) as { entryId?: string };
    const database = await db();
    const entry = body.entryId ? await getEntryDetail(database, body.entryId) : null;
    if (!entry) return c.json({ error: "作品がありません。" }, 404);
    const script = await buildIntroScript({
      name: entry.name,
      description: entry.description,
      highlights: entry.highlights,
      repoUrl: entry.repoUrl,
    });
    const { enqueueIntro } = await import("../../src/lib/db/community");
    const id = await enqueueIntro(database, entry.id);
    await database.update(videoJobs).set({ script: JSON.stringify(script), updatedAt: Date.now() }).where(eq(videoJobs.id, id));
    kickVideoQueue();
    return c.json({ id, script });
  });

  app.post("/api/ops/videos/:id", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const body = (await c.req.json()) as { event?: string };
    const database = await db();
    const id = c.req.param("id");
    if (body.event === "approve") {
      await database.update(videoJobs).set({ approved: 1, status: "ready", updatedAt: Date.now() }).where(eq(videoJobs.id, id));
    } else if (body.event === "hide") {
      await database.update(videoJobs).set({ approved: 0, status: "hidden", updatedAt: Date.now() }).where(eq(videoJobs.id, id));
    }
    return c.json({ ok: true });
  });

  app.post("/api/admin/purge", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが実行できます。" }, 403);
    const { now, calendar } = await clock(null);
    if (getPhase(now, calendar) !== "after") return c.json({ error: "祭が終わってから実行できます。" }, 409);
    const removed = await purgePersonalData(await db(), []);
    return c.json({ ok: true, removed });
  });

  return app;
}
