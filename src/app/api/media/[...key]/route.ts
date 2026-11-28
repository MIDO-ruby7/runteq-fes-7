import { readMedia } from "@/lib/video/storage";

const types: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  gif: "image/gif",
  json: "application/json",
};

export async function GET(_request: Request, context: { params: Promise<{ key: string[] }> }) {
  const { key } = await context.params;
  const relative = key.join("/");
  if (relative.includes("..")) return new Response("見つかりません。", { status: 404 });
  const data = readMedia(relative);
  if (!data) return new Response("見つかりません。", { status: 404 });
  const ext = relative.split(".").pop() ?? "";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": types[ext] ?? "application/octet-stream",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
