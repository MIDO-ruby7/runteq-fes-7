import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAppOgp, appDetailIdFromPath, absolutePublicUrl, metaContent, resolveAppOgp } from "./app-ogp";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { entries, users } from "./db/schema";
import { replaceShots } from "./shot-store";

const siteHtml = readFileSync(new URL("../../web/index.html", import.meta.url), "utf8");
const origin = "https://runteq-fes.kanzen-ni-rikaishita.com";
const ownerId = "1999000011";
const youtubeId = "1999000012";
const shotId = "1999000013";
const emptyId = "1999000014";
const hiddenId = "1999000015";
const unverifiedId = "1999000016";

const defaultTitle = "第7回 RUNTEQ祭";
const defaultImage = `${origin}/og.png`;
const defaultDescription = "2027年1月9日（土）開催。在校生も卒業生も参加できる文化祭です。";

describe("app detail path", () => {
  it("accepts /apps/:id and rejects list or nested paths", () => {
    expect(appDetailIdFromPath("/apps/entry_asagohan")).toBe("entry_asagohan");
    expect(appDetailIdFromPath("/apps/5e290c34-8784-4c51-b475-ebcc77fe5d15")).toBe("5e290c34-8784-4c51-b475-ebcc77fe5d15");
    expect(appDetailIdFromPath("/apps")).toBeNull();
    expect(appDetailIdFromPath("/apps/")).toBeNull();
    expect(appDetailIdFromPath("/apps/foo/bar")).toBeNull();
    expect(appDetailIdFromPath("/vote")).toBeNull();
  });
});

describe("applyAppOgp", () => {
  it("rewrites title, url, and image, and leaves the site-wide description alone", () => {
    const html = applyAppOgp(siteHtml, {
      title: '朝ごはん当番 & "試食"',
      url: `${origin}/apps/entry_asagohan`,
      image: "https://i.ytimg.com/vi/jNQXAC9IVRw/maxresdefault.jpg",
      imageType: "image/jpeg",
      imageWidth: 1280,
      imageHeight: 720,
    });
    expect(metaContent(html, "property", "og:title")).toBe("朝ごはん当番 &amp; &quot;試食&quot;");
    expect(metaContent(html, "name", "twitter:title")).toBe("朝ごはん当番 &amp; &quot;試食&quot;");
    expect(metaContent(html, "property", "og:url")).toBe(`${origin}/apps/entry_asagohan`);
    expect(metaContent(html, "property", "og:image")).toBe("https://i.ytimg.com/vi/jNQXAC9IVRw/maxresdefault.jpg");
    expect(metaContent(html, "name", "twitter:image")).toBe("https://i.ytimg.com/vi/jNQXAC9IVRw/maxresdefault.jpg");
    expect(metaContent(html, "property", "og:image:type")).toBe("image/jpeg");
    expect(metaContent(html, "property", "og:image:width")).toBe("1280");
    expect(metaContent(html, "property", "og:image:height")).toBe("720");
    expect(metaContent(html, "property", "og:description")).toBe(defaultDescription);
    expect(metaContent(html, "name", "twitter:card")).toBe("summary_large_image");
    expect(html).toContain(`<title>${defaultTitle}</title>`);
  });

  it("drops stale 1200x630 size tags when the image dimensions are unknown", () => {
    const html = applyAppOgp(siteHtml, {
      title: "画面だけのアプリ",
      url: `${origin}/apps/${shotId}`,
      image: `${origin}/seed/screens/habit-1.png`,
      imageType: "image/png",
    });
    expect(metaContent(html, "property", "og:image:width")).toBeNull();
    expect(metaContent(html, "property", "og:image:height")).toBeNull();
    expect(metaContent(html, "property", "og:description")).toBe(defaultDescription);
  });
});

describe("absolutePublicUrl", () => {
  it("turns site paths and media keys into absolute URLs", () => {
    expect(absolutePublicUrl("/seed/screens/habit-1.png", origin)).toBe(`${origin}/seed/screens/habit-1.png`);
    expect(absolutePublicUrl("shots/abc.webp", origin)).toBe(`${origin}/api/media/shots/abc.webp`);
    expect(absolutePublicUrl("https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg", origin)).toBe(
      "https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg",
    );
  });
});

describe("resolveAppOgp", () => {
  async function setup() {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    const now = Date.now();
    await opened.db.insert(users).values({ id: ownerId, githubId: "1999000011", role: "user", createdAt: now });
    const base = {
      ownerId,
      description: "OGP確認用です。",
      repoUrl: null,
      techStack: "Vitest",
      entryType: "individual",
      teamMemberNames: "",
      teamGithubLogins: "",
      category: "ミニアプリ",
      acknowledged: 1,
      createdAt: now,
      updatedAt: now,
    } as const;
    for (const row of [
      { ...base, id: youtubeId, appUrl: "https://ogp.example.com/youtube", name: "動画付きアプリ", imageUrl: "/seed/screens/habit-1.png", hidden: 0, verified: 1, youtubeId: "jNQXAC9IVRw" },
      { ...base, id: shotId, appUrl: "https://ogp.example.com/shot", name: "画面だけのアプリ", imageUrl: null, hidden: 0, verified: 1, youtubeId: "" },
      { ...base, id: emptyId, appUrl: "https://ogp.example.com/empty", name: "サムネなしアプリ", imageUrl: null, hidden: 0, verified: 1, youtubeId: "" },
      { ...base, id: hiddenId, appUrl: "https://ogp.example.com/hidden", name: "非公開アプリ", imageUrl: "/seed/screens/chat-1.png", hidden: 1, verified: 1, youtubeId: "jNQXAC9IVRw" },
      { ...base, id: unverifiedId, appUrl: "https://ogp.example.com/unverified", name: "未承認アプリ", imageUrl: "/seed/screens/budget-1.png", hidden: 0, verified: 0, youtubeId: "" },
    ]) {
      await opened.db.insert(entries).values(row);
    }
    const saved = await replaceShots(opened.db, shotId, [
      { path: "shots/first.png", cover: false },
      { path: "shots/second.png", cover: true },
    ]);
    expect(saved.ok).toBe(true);
    return opened.db;
  }

  function fetchImpl(url: string) {
    const ok = String(url).includes("maxresdefault") ? false : true;
    return Promise.resolve(new Response(ok ? "x" : null, {
      status: ok ? 200 : 404,
      headers: ok ? { "content-type": "image/jpeg" } : {},
    }));
  }

  it("prefers a confirmed YouTube poster, then the first screenshot, and hides unpublished works", async () => {
    const database = await setup();
    const youtube = await resolveAppOgp({ database, entryId: youtubeId, origin, fetchImpl });
    expect(youtube).toEqual({
      title: "動画付きアプリ",
      url: `${origin}/apps/${youtubeId}`,
      image: "https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg",
      imageType: "image/jpeg",
      imageWidth: 480,
      imageHeight: 360,
    });

    const maxresFetch: typeof fetch = (url) => Promise.resolve(new Response("x", {
      status: 200,
      headers: { "content-type": "image/jpeg" },
    }));
    const maxres = await resolveAppOgp({ database, entryId: youtubeId, origin, fetchImpl: maxresFetch });
    expect(maxres?.image).toBe("https://i.ytimg.com/vi/jNQXAC9IVRw/maxresdefault.jpg");
    expect(maxres?.imageWidth).toBe(1280);

    const shot = await resolveAppOgp({ database, entryId: shotId, origin, fetchImpl });
    expect(shot).toEqual({
      title: "画面だけのアプリ",
      url: `${origin}/apps/${shotId}`,
      image: `${origin}/api/media/shots/first.png`,
      imageType: "image/png",
    });

    expect(await resolveAppOgp({ database, entryId: emptyId, origin, fetchImpl })).toBeNull();
    expect(await resolveAppOgp({ database, entryId: hiddenId, origin, fetchImpl })).toBeNull();
    expect(await resolveAppOgp({ database, entryId: unverifiedId, origin, fetchImpl })).toBeNull();
    expect(await resolveAppOgp({ database, entryId: "missing-app", origin, fetchImpl })).toBeNull();
  });
});
