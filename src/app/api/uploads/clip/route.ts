import { getDbUser } from "@/lib/auth";
import { storeClip } from "@/lib/video/clips";

export async function POST(request: Request) {
  const user = await getDbUser();
  if (!user) return Response.json({ error: "ログインしてください。" }, { status: 401 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "ファイルがありません。" }, { status: 400 });
  const stored = await storeClip(file);
  if (!stored.ok) return Response.json({ error: stored.error }, { status: 400 });
  return Response.json({ id: stored.id });
}
