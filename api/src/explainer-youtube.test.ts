import { describe, expect, it } from "vitest";
import { db } from "../../src/lib/db/client";
import { createApp } from "./festival";
import { saveSettings, settingKeys } from "../../src/lib/settings";

process.env.DATABASE_URL = ":memory:";


describe("explainer youtube setting", () => {
  it("reads a stored YouTube URL from the public guide, and has no ops write endpoint", async () => {
    const database = await db();
    await saveSettings(database, {
      [settingKeys.explainerVideo]: "videos/explainer-v10.mp4",
      [settingKeys.explainerYoutube]: "https://youtu.be/jNQXAC9IVRw",
      [settingKeys.explainerPoster]: "",
      [settingKeys.explainerAbout]: "",
    });
    const app = createApp();

    const body = await (await app.request("http://127.0.0.1:43123/api/guide")).json() as {
      explainer: { src: string | null; youtubeId: string | null; poster: string };
      about: string;
    };
    expect(body.explainer.youtubeId).toBe("jNQXAC9IVRw");
    expect(body.explainer.src).toBeNull();
    expect(body.explainer.poster).toBe("https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg");

    await saveSettings(database, {
      [settingKeys.explainerVideo]: "videos/explainer-v10.mp4",
      [settingKeys.explainerYoutube]: "",
      [settingKeys.explainerPoster]: "",
      [settingKeys.explainerAbout]: "",
    });
    const fallback = await (await app.request("http://127.0.0.1:43123/api/guide")).json() as {
      explainer: { src: string | null; youtubeId: string | null };
    };
    expect(fallback.explainer.youtubeId).toBeNull();
    expect(fallback.explainer.src).toBe("/videos/explainer-6e55e99e4c87.mp4");

    const missing = await app.request("http://127.0.0.1:43123/api/ops/explainer");
    expect(missing.status).toBe(404);
  });
});
