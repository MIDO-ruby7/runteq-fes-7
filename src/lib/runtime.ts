import { setMediaBucket, type MediaBucket } from "./video/storage";

export type VideoQueue = { send(body: unknown): Promise<void> };

let videoQueue: VideoQueue | null = null;

export function currentVideoQueue(): VideoQueue | null {
  return videoQueue;
}

export function bindWorkerEnv(env: Record<string, unknown>) {
  process.env.CF_WORKER = "1";
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === "string") process.env[key] = value;
  }
  if (!process.env.NODE_ENV) process.env.NODE_ENV = "production";
  setMediaBucket((env.MEDIA as MediaBucket | undefined) ?? null);
  videoQueue = (env.VIDEO_QUEUE as VideoQueue | undefined) ?? null;
}
