export class VoiceUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VoiceUnavailableError";
  }
}

function engineBase(): string {
  const base = process.env.VOICEVOX_URL?.trim();
  if (!base) {
    throw new VoiceUnavailableError("VOICEVOX_URL が空です。無音の動画は作りません。");
  }
  return base.endsWith("/") ? base : `${base}/`;
}

async function synthesizeLine(base: string, speaker: string, text: string, fetchImpl: typeof fetch): Promise<Uint8Array> {
  const queryUrl = new URL("audio_query", base);
  queryUrl.searchParams.set("text", text);
  queryUrl.searchParams.set("speaker", speaker);
  let query: Response;
  try {
    query = await fetchImpl(queryUrl, { method: "POST" });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "接続できません";
    throw new VoiceUnavailableError(`VOICEVOX に届きません。${reason}`);
  }
  if (!query.ok) {
    throw new VoiceUnavailableError(`VOICEVOX の audio_query が失敗しました (${query.status})。無音の動画は作りません。`);
  }
  const body = await query.text();
  const synthUrl = new URL("synthesis", base);
  synthUrl.searchParams.set("speaker", speaker);
  let synth: Response;
  try {
    synth = await fetchImpl(synthUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "接続できません";
    throw new VoiceUnavailableError(`VOICEVOX の synthesis に届きません。${reason}`);
  }
  if (!synth.ok) {
    throw new VoiceUnavailableError(`VOICEVOX の synthesis が失敗しました (${synth.status})。無音の動画は作りません。`);
  }
  const wav = new Uint8Array(await synth.arrayBuffer());
  if (wav.byteLength < 44) {
    throw new VoiceUnavailableError("VOICEVOX の音声が空です。無音の動画は作りません。");
  }
  return wav;
}

/** One WAV per narration line. Throws when the engine is missing or down. */
export async function synthesizeZunda(lines: string[], fetchImpl: typeof fetch = fetch): Promise<Uint8Array[]> {
  const spoken = lines.map((line) => line.trim()).filter(Boolean);
  if (spoken.length === 0) throw new VoiceUnavailableError("読み上げる台本がありません。");
  const base = engineBase();
  const speaker = process.env.VOICEVOX_SPEAKER || "3";
  const parts: Uint8Array[] = [];
  for (const line of spoken) {
    parts.push(await synthesizeLine(base, speaker, line.slice(0, 180), fetchImpl));
  }
  return parts;
}
