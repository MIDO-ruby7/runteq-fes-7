export async function synthesizeZunda(lines: string[], fetchImpl: typeof fetch = fetch): Promise<Uint8Array | null> {
  const base = process.env.VOICEVOX_URL;
  if (!base) return null;
  const speaker = process.env.VOICEVOX_SPEAKER || "3";
  const text = lines.join("。").slice(0, 400);
  try {
    const queryUrl = new URL("/audio_query", base.endsWith("/") ? base : `${base}/`);
    queryUrl.searchParams.set("text", text);
    queryUrl.searchParams.set("speaker", speaker);
    const query = await fetchImpl(queryUrl, { method: "POST" });
    if (!query.ok) return null;
    const body = await query.text();
    const synthUrl = new URL("/synthesis", base.endsWith("/") ? base : `${base}/`);
    synthUrl.searchParams.set("speaker", speaker);
    const synth = await fetchImpl(synthUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (!synth.ok) return null;
    return new Uint8Array(await synth.arrayBuffer());
  } catch {
    return null;
  }
}
