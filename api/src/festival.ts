import fs from "node:fs";
import path from "node:path";
import { Hono } from "hono";
import { appUrl, isDevLoginEnabled, isGithubOAuthConfigured, isPhasePreviewEnabled, isProduction, revealVotesToAuthors } from "../../src/lib/config";
import { displayFor, githubIdForLogin, loginFor, sanitizeNickname, userIcon, userLabel } from "../../src/lib/github-identity";
import { approvalStatus, approvalView, decideApproval, listApprovalRows, requestApproval } from "../../src/lib/login-approvals";
import { addComment, commentCounts, dashboardCounts, deleteOwnComment, listComments, listLiveFeed, listHeroBubbles, listVideoJobs, reactionCounts, reactionMine, toggleReaction, updateOwnComment } from "../../src/lib/db/community";
import { db } from "../../src/lib/db/client";
import { deleteOwnEntry, findOwnedEntry, findUserById, getEntryDetail, listForVoting, listOwnedEntries, listPublicEntries, listVoteNotes, saveEntry, saveUserProfile, upsertDevUser, upsertGithubUser, castVote, withdrawVote } from "../../src/lib/db/queries";
import { stamps, users, videoJobs } from "../../src/lib/db/schema";
import { threadComments, type CommentRow } from "../../src/lib/comments";
import { matchesOwnReactions, parseStampParam } from "../../src/lib/list-search";
import { HEART_STAMP, EMOJI_STAMPS } from "../../src/lib/stamps";
import { ensureStampCatalog, listStampRows, reactionCountForStamp, stampPublicSrc, visibleStampIds } from "../../src/lib/stamp-catalog";
import { canDeleteStamp, inspectStampUpload, reorderIds } from "../../src/lib/stamp-files";
import { decideGithubAccess, githubAccessFromEnv } from "../../src/lib/github-access";
import { exchangeGithubCode, githubAuthorizeUrl } from "../../src/lib/github";
import { addAllowlist, deleteUserData, listAllowlist, purgePersonalData } from "../../src/lib/privacy";
import { canEditEntry, getPhase, phaseLabel, phaseMessage, isPreviewId, resolveNow, festivalCalendar, scheduleFromCalendar, updateNotice, applicationsOpenNote, emptyListNoticeForPhase, listUpdateNotice } from "../../src/lib/phase";
import { selfHostedExplainerSrc } from "../../src/lib/explainer-src";
import { loadCalendar, loadExplainer, loadVotingOpen, mediaSrc, saveSettings, setVotingOpen, settingKeys } from "../../src/lib/settings";
import { youtubeIdFromUrl, youtubePoster } from "../../src/lib/youtube";
import { contactsCsv, deleteContacts, listContactsForOps, loadContact } from "../../src/lib/contacts";
import { voteNotesCsv } from "../../src/lib/vote-notes";
import { publicEntry } from "../../src/lib/public-entry";
import { iconPayload } from "#image-fit";
import { coverPaths, galleryPaths, listShots, replaceShots } from "../../src/lib/shot-store";
import { validateShotFile } from "../../src/lib/shots";
import { objectStore } from "../../src/lib/video/storage";
import { buildIntroScript } from "../../src/lib/video/script";
import { currentVideoQueue } from "../../src/lib/runtime";
import { kickVideoQueue } from "../../src/lib/video/queue";
import { sanitizeVoteComment } from "../../src/lib/vote-comment";
import { voteDenialMessage } from "../../src/lib/vote-rules";
import { eq } from "drizzle-orm";
import { gateCookie, openGate, openSession, openState, readCookie, sealGate, sealSession, sealState, sessionCookie, stateCookie } from "./session";

async function clock(preview: string | null) {
  const database = await db();
  const calendar = await loadCalendar(database).catch(() => festivalCalendar);
  const realNow = new Date();
  const now = isPreviewId(preview) && isPhasePreviewEnabled() ? resolveNow(preview, realNow) : realNow;
  return { now, calendar, database };
}

async function userFrom(c: { req: { header: (name: string) => string | undefined } }) {
  const session = await openSession(readCookie(c.req.header("cookie"), "runteq_fes_session"));
  if (!session) return null;
  const row = await findUserById(await db(), session.userId);
  if (!row) return null;
  const login = await loginFor(row.githubId);
  return {
    id: row.id,
    githubId: row.githubId,
    name: userLabel(row.nickname, login),
    login: login ?? "",
    avatarUrl: userIcon(row.iconKey, row.githubId),
    nickname: row.nickname,
    iconKey: row.iconKey,
    isAdmin: row.role === "admin",
  };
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

function explainerView(stored: { video: string; poster: string; youtube: string }) {
  const youtubeId = youtubeIdFromUrl(stored.youtube);
  const customPoster = mediaSrc(stored.poster);
  const poster = customPoster ?? (youtubeId ? youtubePoster(youtubeId) : "/illust/explainer-poster.webp");
  return {
    src: youtubeId ? null : selfHostedExplainerSrc(stored.video),
    poster,
    youtubeId,
  };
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
    return c.json({ phase, label: phaseLabel[phase], message: phaseMessage(phase, calendar) });
  });

  app.get("/api/guide", async (c) => {
    const { now, calendar, database } = await clock(null);
    const stored = await loadExplainer(database);
    const phase = getPhase(now, calendar);
    return c.json({
      schedule: scheduleFromCalendar(calendar),
      updateNotice: updateNotice(calendar),
      openNote: phase === "before" ? applicationsOpenNote(calendar) : listUpdateNotice(calendar),
      emptyNotice: emptyListNoticeForPhase(phase, calendar),
      entryNotice: listUpdateNotice(calendar),
      explainer: explainerView(stored),
      about: stored.about,
    });
  });

  app.get("/api/ops/explainer", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    return c.json(await loadExplainer(await db()));
  });

  app.post("/api/ops/explainer", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const body = (await c.req.json()) as { video?: unknown; poster?: unknown; about?: unknown; youtube?: unknown };
    const video = typeof body.video === "string" ? body.video.trim() : "";
    const poster = typeof body.poster === "string" ? body.poster.trim() : "";
    const about = typeof body.about === "string" ? body.about.trim() : "";
    const youtube = typeof body.youtube === "string" ? body.youtube.trim() : "";
    if (video && !mediaSrc(video)) return c.json({ error: "動画は http(s) のURLか、R2のキーで指定してください。" }, 400);
    if (poster && !mediaSrc(poster)) return c.json({ error: "ポスターは http(s) のURLか、R2のキーで指定してください。" }, 400);
    if (about.length > 2000) return c.json({ error: "紹介文は2000字までです。" }, 400);
    if (youtube && !youtubeIdFromUrl(youtube)) return c.json({ error: "YouTubeのURLを確認してください。watch、youtu.be、shorts のいずれかです。" }, 400);
    await saveSettings(await db(), {
      [settingKeys.explainerVideo]: video,
      [settingKeys.explainerPoster]: poster,
      [settingKeys.explainerAbout]: about,
      [settingKeys.explainerYoutube]: youtube,
    });
    return c.json({ ok: true });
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
    const viewer = await userFrom(c);
    const allIds = entries.map((entry) => entry.id);
    const own = await reactionMine(database, viewer?.id ?? "", "entry", allIds);
    const like = viewer ? c.req.query("like") === "1" : false;
    const stamped = viewer ? c.req.query("stamped") === "1" : false;
    const stamps = viewer ? parseStampParam(c.req.query("stamp") ?? "") : [];
    const visible = entries.filter((entry) => matchesOwnReactions(own.get(entry.id) ?? [], { like, stamped, stamps }));
    const ids = visible.map((entry) => entry.id);
    const [counts, covers, galleries, commentsByEntry] = await Promise.all([
      reactionCounts(database, "entry", ids),
      coverPaths(database, ids),
      galleryPaths(database, ids),
      commentCounts(database, ids),
    ]);
    return c.json({
      entries: visible.map((entry) => {
        const images = galleries.get(entry.id) ?? [];
        const imageUrl = covers.get(entry.id) ?? entry.imageUrl;
        return publicEntry({
          ...entry,
          imageUrl,
          images: images.length > 0 ? images : imageUrl ? [imageUrl] : [],
          stamps: counts.get(entry.id) ?? [],
          mine: own.get(entry.id) ?? [],
          commentCount: commentsByEntry.get(entry.id) ?? 0,
        });
      }),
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
    const shaped: CommentRow[] = [];
    for (const row of rows) {
      const all = counts.get(row.id) ?? [];
      const login = row.nickname?.trim() ? "" : await loginFor(row.githubId);
      shaped.push({
        id: row.id,
        parentId: row.parentId,
        body: row.body,
        createdAt: row.createdAt,
        name: userLabel(row.nickname, login),
        login: "",
        avatarUrl: userIcon(row.iconKey, row.githubId),
        author: row.userId === entry.ownerId,
        stamps: all.filter((item) => item.stamp !== HEART_STAMP),
        hearts: all.find((item) => item.stamp === HEART_STAMP)?.count ?? 0,
        mine: mine.get(row.id) ?? [],
        own: viewer?.id === row.userId,
        edited: Boolean(row.updatedAt),
      });
    }
    return c.json({
      entry: publicEntry(entry),
      shots,
      stamps: entryCounts.get(entry.id) ?? [],
      mine: entryMine.get(entry.id) ?? [],
      comments: threadComments(shaped),
    });
  });

  app.get("/api/vote", async (c) => {
    const user = await userFrom(c);
    const database = await db();
    const { entries, used } = await listForVoting(database, user ? { id: user.id, githubId: user.githubId } : null);
    return c.json({ entries: entries.map((entry) => publicEntry(entry)), used, open: await loadVotingOpen(database) });
  });

  app.get("/api/ops/voting", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    return c.json({ open: await loadVotingOpen(await db()) });
  });

  app.post("/api/ops/voting", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    if (!user.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const body = (await c.req.json()) as { open?: unknown };
    if (typeof body.open !== "boolean") return c.json({ error: "投票の状態を指定してください。" }, 400);
    await setVotingOpen(await db(), body.open);
    return c.json({ open: body.open });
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
    const jobId = await enqueueIntro(database, saved.id);
    const queue = currentVideoQueue();
    if (queue) await queue.send({ jobId });
    else kickVideoQueue();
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

  app.post("/api/uploads/icon", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const form = await c.req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return c.json({ error: "ファイルがありません。" }, 400);
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif"];
    if (!allowed.includes(file.type) || file.size > 5_000_000) {
      return c.json({ error: "アイコンは5MBまでのPNG、JPEG、WebP、GIFにしてください。" }, 400);
    }
    let stored: { body: Uint8Array; contentType: string; ext: string };
    try {
      stored = await iconPayload(new Uint8Array(await file.arrayBuffer()), file.type);
    } catch (error) {
      const message = error instanceof Error ? error.message : "アイコンを処理できません。";
      return c.json({ error: message }, 400);
    }
    const key = `icons/${crypto.randomUUID()}.${stored.ext}`;
    await objectStore().put(key, Buffer.from(stored.body), stored.contentType);
    return c.json({ path: key });
  });

  app.get("/api/media/*", async (c) => {
    const key = c.req.path.replace(/^\/api\/media\//, "");
    const file = await objectStore().get(key);
    if (!file) return c.notFound();
    return c.body(new Uint8Array(file.body), 200, { "Content-Type": file.contentType, "Cache-Control": "public, max-age=31536000, immutable" });
  });

  app.patch("/api/comments/:id", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const body = (await c.req.json()) as { body?: string };
    const saved = await updateOwnComment(await db(), { id: c.req.param("id"), userId: user.id, body: body.body ?? "" });
    if (!saved.ok) return c.json({ error: saved.error }, saved.status);
    return c.json({ ok: true, body: saved.body, edited: true });
  });

  app.delete("/api/comments/:id", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const saved = await deleteOwnComment(await db(), { id: c.req.param("id"), userId: user.id });
    if (!saved.ok) return c.json({ error: saved.error }, saved.status);
    return c.json({ ok: true });
  });

  app.delete("/api/entries/:id", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const { now, calendar } = await clock(null);
    if (!canEditEntry(now, calendar)) return c.json({ error: "応募期間のあいだだけ削除できます。" }, 403);
    const saved = await deleteOwnEntry(await db(), { id: c.req.param("id"), userId: user.id, now, calendar });
    if (!saved.ok) return c.json({ error: saved.error }, saved.status);
    return c.json({ ok: true });
  });

  app.post("/api/votes", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const body = (await c.req.json()) as { entryId?: string; preview?: string; comment?: unknown };
    let comment: string | null | undefined;
    if (Object.prototype.hasOwnProperty.call(body, "comment")) {
      const parsed = sanitizeVoteComment(body.comment);
      if (!parsed.ok) return c.json({ error: parsed.error }, 400);
      comment = parsed.comment;
    }
    const { now } = await clock(typeof body.preview === "string" ? body.preview : null);
    const result = await castVote(await db(), { now, voterId: user.id, entryId: body.entryId ?? "", maxVotes: 3, comment });
    if (!result.ok) return c.json({ error: voteDenialMessage(result.reason) }, 400);
    return c.json({ ok: true, updated: result.updated === true });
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
        own: true,
        edited: false,
        name: user.name,
        login: "",
        avatarUrl: user.avatarUrl,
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
    const database = await db();
    const visible = await visibleStampIds(database);
    const allow = (stamp: string) => (EMOJI_STAMPS as readonly string[]).includes(stamp) || visible.has(stamp);
    if (!body.targetId || !body.stamp || (body.targetType !== "entry" && body.targetType !== "comment") || !allow(body.stamp)) {
      return c.json({ error: "スタンプを確認してください。" }, 400);
    }
    const result = await toggleReaction(database, {
      userId: user.id,
      targetType: body.targetType,
      targetId: body.targetId,
      stamp: body.stamp,
      allow,
    });
    if (!result.ok) return c.json({ error: "スタンプを確認してください。" }, 400);
    return c.json({ ok: true, added: result.added });
  });

  app.post("/api/auth/dev", async (c) => {
    if (!isDevLoginEnabled()) return c.json({ error: "not found" }, 404);
    const body = (await c.req.json()) as { login?: string; name?: string };
    const result = await upsertDevUser(await db(), body.login ?? "");
    if (!result.ok) return c.json({ error: result.error }, 400);
    const token = await sealSession({ userId: result.user.id, githubId: result.user.githubId });
    c.header("Set-Cookie", sessionCookie(token));
    return c.json({ ok: true });
  });

  app.get("/api/auth/github", async (c) => {
    if (!isGithubOAuthConfigured()) return c.json({ error: "github_config" }, 400);
    const state = crypto.randomUUID();
    c.header("Set-Cookie", stateCookie(await sealState(state)));
    return c.redirect(githubAuthorizeUrl(state));
  });

  app.get("/api/auth/callback", async (c) => {
    const code = c.req.query("code");
    const state = c.req.query("state");
    const expected = await openState(readCookie(c.req.header("cookie"), "runteq_oauth_state"));
    c.header("Set-Cookie", stateCookie("", true));
    if (!code || !state || !expected || state !== expected) return c.json({ error: "state" }, 400);
    try {
      const { profile, accessToken } = await exchangeGithubCode(code);
      const database = await db();
      const configured = githubAccessFromEnv();
      const approved = (await approvalStatus(database, profile.githubId)) === "approved";
      const decision = await decideGithubAccess({
        githubId: profile.githubId,
        login: profile.login,
        token: accessToken,
        org: configured.org,
        team: configured.team,
        allowlist: [...configured.allowlist, ...(await listAllowlist(database))],
        approved,
        failClosed: configured.failClosed || isProduction(),
      });
      if (!decision.ok) {
        if (decision.reason === "not-member") {
          c.header("Set-Cookie", gateCookie(await sealGate({ githubId: profile.githubId, login: profile.login })), { append: true });
        }
        return c.redirect(`/login?denied=${decision.reason}`);
      }
      const user = await upsertGithubUser(database, { githubId: profile.githubId, login: profile.login });
      const token = await sealSession({ userId: user.id, githubId: user.githubId });
      c.header("Set-Cookie", sessionCookie(token));
      return c.redirect("/");
    } catch {
      return c.json({ error: "github" }, 400);
    }
  });

  app.get("/api/auth/gate", async (c) => {
    const gate = await openGate(readCookie(c.req.header("cookie"), "runteq_login_gate"));
    if (!gate) return c.json({ error: "ログインを確認してください。" }, 401);
    const status = await approvalStatus(await db(), gate.githubId);
    return c.json({ login: gate.login, githubId: gate.githubId, status: status ?? "none" });
  });

  app.post("/api/auth/gate", async (c) => {
    const gate = await openGate(readCookie(c.req.header("cookie"), "runteq_login_gate"));
    if (!gate) return c.json({ error: "ログインを確認してください。" }, 401);
    const status = await requestApproval(await db(), gate.githubId);
    return c.json({ status: status ?? "none" });
  });

  app.post("/api/auth/logout", (c) => {
    c.header("Set-Cookie", sessionCookie("", true));
    return c.json({ ok: true });
  });

  app.post("/api/me/profile", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    const body = (await c.req.json()) as { nickname?: unknown; iconKey?: unknown; iconSource?: unknown };
    const nickname = sanitizeNickname(typeof body.nickname === "string" ? body.nickname : "");
    const useUpload = body.iconSource === "upload";
    const iconKey = useUpload && typeof body.iconKey === "string" ? body.iconKey.trim() : null;
    if (iconKey && !/^icons\/[0-9a-f-]{36}\.webp$/.test(iconKey)) {
      return c.json({ error: "アイコン画像を選ぶか、GitHubのアイコンを使ってください。" }, 400);
    }
    await saveUserProfile(await db(), user.id, { nickname, iconKey });
    return c.json({ ok: true });
  });

  app.delete("/api/me", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    await deleteUserData(await db(), user.id);
    c.header("Set-Cookie", sessionCookie("", true));
    return c.json({ ok: true });
  });

  app.get("/api/me/vote-notes", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ error: "ログインしてください。" }, 401);
    if (!revealVotesToAuthors()) return c.json({ notes: [] });
    const owned = await listOwnedEntries(await db(), user.id);
    if (owned.length === 0) return c.json({ notes: [] });
    const ids = new Set(owned.map((entry) => entry.id));
    const notes = (await listVoteNotes(await db())).filter((note) => ids.has(note.entryId));
    return c.json({ notes });
  });

  app.get("/api/ops/vote-notes", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    return c.json({ notes: await listVoteNotes(await db()) });
  });

  app.get("/api/ops/vote-notes.csv", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const csv = voteNotesCsv(await listVoteNotes(await db()));
    return c.body(csv, 200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"runteq-fes-vote-notes.csv\"",
    });
  });

  app.get("/api/me/entries", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ entries: [] });
    return c.json({ entries: await listOwnedEntries(await db(), user.id) });
  });

  app.get("/api/me/entry", async (c) => {
    const user = await userFrom(c);
    if (!user) return c.json({ entry: null, shots: [] });
    const id = c.req.query("id") ?? "";
    if (!id) return c.json({ entry: null, shots: [], contact: null });
    const entry = await findOwnedEntry(await db(), user.id, id);
    if (!entry) return c.json({ entry: null, shots: [], contact: null });
    const database = await db();
    return c.json({ entry, contact: await loadContact(database, entry.id), shots: await listShots(database, entry.id) });
  });

  app.get("/api/ops/approvals", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const database = await db();
    const rows = await listApprovalRows(database);
    const accounts = await database.select({ githubId: users.githubId, nickname: users.nickname, iconKey: users.iconKey }).from(users);
    const account = new Map(accounts.map((row) => [row.githubId, row]));
    const visible = rows.filter((row) => row.status === "pending" || row.status === "approved");
    const shaped = await Promise.all(visible.map(async (row) => {
      const person = account.get(row.githubId);
      const view = approvalView(row, person?.nickname?.trim() ? null : await loginFor(row.githubId));
      if (!person) return view;
      return { ...view, login: userLabel(person.nickname, view.login), avatarUrl: userIcon(person.iconKey, row.githubId) };
    }));
    return c.json({
      pending: shaped.filter((row) => row.status === "pending"),
      approved: shaped.filter((row) => row.status === "approved"),
    });
  });

  app.post("/api/ops/approvals/:githubId", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const body = (await c.req.json()) as { event?: string };
    const event = body.event === "approve" || body.event === "reject" || body.event === "revoke" ? body.event : null;
    if (!event) return c.json({ error: "操作を確認してください。" }, 400);
    const ok = await decideApproval(await db(), c.req.param("githubId"), event);
    if (!ok) return c.json({ error: "申請が見つかりません。" }, 404);
    return c.json({ ok: true });
  });

  app.post("/api/ops/allowlist", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const body = (await c.req.json()) as { login?: string };
    const githubId = await githubIdForLogin(body.login ?? "");
    if (!githubId) return c.json({ error: "GitHubのユーザー名から数値IDを取れませんでした。" }, 400);
    await addAllowlist(await db(), githubId);
    return c.json({ githubId });
  });

  app.get("/api/ops/summary", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    return c.json(await dashboardCounts(await db()));
  });

  app.get("/api/ops/contacts", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    return c.json({ contacts: await listContactsForOps(await db()) });
  });

  app.get("/api/ops/contacts.csv", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const csv = contactsCsv(await listContactsForOps(await db()));
    return c.body(csv, 200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"runteq-fes-contacts.csv\"",
    });
  });

  app.post("/api/ops/contacts/delete", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const removed = await deleteContacts(await db(), { force: true });
    return c.json({ removed });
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
    const queue = currentVideoQueue();
    if (queue) await queue.send({ jobId: id });
    else kickVideoQueue();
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

  app.get("/api/stamps", async (c) => {
    const database = await db();
    await ensureStampCatalog(database);
    const rows = await listStampRows(database);
    return c.json({
      stamps: rows.map((row) => ({
        id: row.id,
        label: row.label,
        src: stampPublicSrc(row),
        mime: row.mime,
        hidden: row.hidden === 1,
        sortOrder: row.sortOrder,
      })),
    });
  });

  app.get("/api/stamps/:id/image", async (c) => {
    const database = await db();
    const rows = await database.select().from(stamps).where(eq(stamps.id, c.req.param("id"))).limit(1);
    const row = rows[0];
    if (!row) return c.notFound();
    if (row.path.startsWith("/stamps/")) {
      const name = row.path.slice("/stamps/".length);
      if (!/^[\w.-]+$/.test(name)) return c.notFound();
      const file = path.join(process.cwd(), "public", "stamps", name);
      if (!fs.existsSync(file)) return c.notFound();
      return c.body(new Uint8Array(fs.readFileSync(file)), 200, { "Content-Type": row.mime, "Cache-Control": "public, max-age=3600" });
    }
    const stored = await objectStore().get(row.path);
    if (!stored) return c.notFound();
    return c.body(new Uint8Array(stored.body), 200, { "Content-Type": row.mime, "Cache-Control": "public, max-age=3600" });
  });

  app.post("/api/ops/stamps", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const form = await c.req.formData();
    const label = String(form.get("label") ?? "").trim();
    const file = form.get("file");
    if (label.length < 1 || label.length > 24) return c.json({ error: "表示名は1〜24字です。" }, 400);
    if (!(file instanceof File)) return c.json({ error: "画像がありません。" }, 400);
    const inspected = inspectStampUpload(Buffer.from(await file.arrayBuffer()));
    if (!inspected.ok) return c.json({ error: inspected.error }, 400);
    const database = await db();
    const id = `s_${crypto.randomUUID().slice(0, 8)}`;
    const key = `stamps/${id}.${inspected.file.ext}`;
    await objectStore().put(key, inspected.file.bytes, inspected.file.mime);
    const rows = await listStampRows(database);
    const sortOrder = rows.reduce((max, row) => Math.max(max, row.sortOrder), -1) + 1;
    await database.insert(stamps).values({
      id,
      label,
      path: key,
      mime: inspected.file.mime,
      sortOrder,
      hidden: 0,
      createdAt: Date.now(),
    });
    return c.json({ id, label, src: `/api/stamps/${id}/image` });
  });

  app.post("/api/ops/stamps/reorder", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const body = (await c.req.json()) as { ids?: string[] };
    const database = await db();
    const rows = await listStampRows(database);
    const next = reorderIds(rows.map((row) => row.id), body.ids ?? []);
    if (!next) return c.json({ error: "並びを確認してください。" }, 400);
    for (const [index, id] of next.entries()) {
      await database.update(stamps).set({ sortOrder: index }).where(eq(stamps.id, id));
    }
    return c.json({ ok: true });
  });

  app.post("/api/ops/stamps/:id", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const body = (await c.req.json()) as { event?: string; label?: string };
    const database = await db();
    const id = c.req.param("id");
    if (body.event === "hide" || body.event === "show") {
      await database.update(stamps).set({ hidden: body.event === "hide" ? 1 : 0 }).where(eq(stamps.id, id));
      return c.json({ ok: true });
    }
    if (body.event === "rename") {
      const label = (body.label ?? "").trim();
      if (label.length < 1 || label.length > 24) return c.json({ error: "表示名は1〜24字です。" }, 400);
      await database.update(stamps).set({ label }).where(eq(stamps.id, id));
      return c.json({ ok: true });
    }
    return c.json({ error: "操作を確認してください。" }, 400);
  });

  app.delete("/api/ops/stamps/:id", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが開けます。" }, 403);
    const database = await db();
    const id = c.req.param("id");
    const count = await reactionCountForStamp(database, id);
    if (!canDeleteStamp(count)) return c.json({ error: "反応が残っているので消せません。非表示にしてください。" }, 409);
    await database.delete(stamps).where(eq(stamps.id, id));
    return c.json({ ok: true });
  });

  app.post("/api/admin/purge", async (c) => {
    const user = await userFrom(c);
    if (!user?.isAdmin) return c.json({ error: "運営だけが実行できます。" }, 403);
    const { now, calendar } = await clock(null);
    if (getPhase(now, calendar) !== "after") return c.json({ error: "祭が終わってから実行できます。" }, 409);
    const removed = await purgePersonalData(await db());
    return c.json({ ok: true, removed });
  });

  return app;
}
