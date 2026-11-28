import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { isPhasePreviewEnabled } from "./config";
import { isPreviewId, resolveNow, type PreviewId } from "./phase";

export async function getAppNow(previewParam?: string | string[] | null): Promise<{
  now: Date;
  realNow: Date;
  preview: PreviewId | null;
}> {
  await io();
  const realNow = new Date();
  if (!isPhasePreviewEnabled()) {
    return { now: realNow, realNow, preview: null };
  }
  const raw = Array.isArray(previewParam) ? previewParam[0] : previewParam;
  if (isPreviewId(raw)) {
    return { now: resolveNow(raw, realNow), realNow, preview: raw };
  }
  const stored = (await cookies()).get("fes_phase_preview")?.value;
  if (isPreviewId(stored)) {
    return { now: resolveNow(stored, realNow), realNow, preview: stored };
  }
  return { now: realNow, realNow, preview: null };
}
