import { spawn } from "node:child_process";
import fs from "node:fs";
import { eq } from "drizzle-orm";
import type { FestivalDb } from "../db/client";
import { entries } from "../db/schema";
import { validateClip } from "../media-rules";
import { mediaPath, writeMedia } from "./storage";

export function probeDuration(file: string): Promise<number | null> {
  return new Promise((resolve) => {
    const child = spawn("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]);
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += String(chunk);
    });
    child.on("error", () => resolve(null));
    child.on("exit", () => {
      const value = Number(out.trim());
      resolve(Number.isFinite(value) ? value : null);
    });
  });
}

export async function storeClip(file: File): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const mime = file.type || "application/octet-stream";
  const bytes = Buffer.from(await file.arrayBuffer());
  const id = crypto.randomUUID();
  const ext = mime === "image/gif" ? "gif" : mime === "video/webm" ? "webm" : "mp4";
  const relative = `tmp/${id}.${ext}`;
  writeMedia(relative, bytes);
  const duration = mime === "image/gif" ? null : await probeDuration(mediaPath(relative));
  const check = validateClip({ size: bytes.length, mime, durationSec: duration });
  if (!check.ok) {
    fs.rmSync(mediaPath(relative), { force: true });
    return check;
  }
  writeMedia(`tmp/${id}.json`, Buffer.from(JSON.stringify({ path: relative, mime }), "utf8"));
  return { ok: true, id };
}

export async function attachClip(database: FestivalDb, entryId: string, clipId: string) {
  const metaFile = mediaPath("tmp", `${clipId}.json`);
  if (!fs.existsSync(metaFile)) return;
  const meta = JSON.parse(fs.readFileSync(metaFile, "utf8")) as { path: string; mime: string };
  await database.update(entries).set({ clipPath: meta.path, clipMime: meta.mime }).where(eq(entries.id, entryId));
}
