import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { isPhasePreviewEnabled } from "./config";
import { db } from "./db/client";
import { isPreviewId, resolveNow, type FestivalCalendar, type PreviewId } from "./phase";
import { loadCalendar, loadLinks, type SiteLinks } from "./settings";

export async function getAppNow(previewParam?: string | string[] | null): Promise<{
  now: Date;
  realNow: Date;
  preview: PreviewId | null;
  calendar: FestivalCalendar;
  links: SiteLinks;
}> {
  await io();
  const realNow = new Date();
  const database = await db();
  const calendar = await loadCalendar(database);
  const links = await loadLinks(database);
  const base = { realNow, calendar, links };
  if (!isPhasePreviewEnabled()) {
    return { ...base, now: realNow, preview: null };
  }
  const raw = Array.isArray(previewParam) ? previewParam[0] : previewParam;
  if (isPreviewId(raw)) {
    return { ...base, now: resolveNow(raw, realNow), preview: raw };
  }
  const stored = (await cookies()).get("fes_phase_preview")?.value;
  if (isPreviewId(stored)) {
    return { ...base, now: resolveNow(stored, realNow), preview: stored };
  }
  return { ...base, now: realNow, preview: null };
}
