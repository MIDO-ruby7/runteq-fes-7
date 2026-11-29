import { READING_DICTIONARY, toReading } from "./reading";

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

function toKatakana(value: string): string {
  return value.replace(/[ぁ-ん]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0x60));
}

let dictionaryReady = false;

async function registerDictionary(base: string, fetchImpl: typeof fetch): Promise<void> {
  if (dictionaryReady || process.env.VOICEVOX_DICT === "off") return;
  dictionaryReady = true;
  for (const entry of READING_DICTIONARY) {
    const url = new URL("user_dict_word", base);
    url.searchParams.set("surface", entry.surface);
    url.searchParams.set("pronunciation", toKatakana(entry.reading));
    url.searchParams.set("accent_type", "0");
    url.searchParams.set("word_type", "PROPER_NOUN");
    try {
      await fetchImpl(url, { method: "POST" });
    } catch {
      // The reading text is already kana. A missing user dictionary must not stop the video.
    }
  }
}

/** One WAV per narration line. Display spelling is rewritten to kana before synthesis. */
export async function synthesizeZunda(lines: string[], fetchImpl: typeof fetch = fetch): Promise<Uint8Array[]> {
  const spoken = lines.map((line) => toReading(line.trim())).filter(Boolean);
  if (spoken.length === 0) throw new VoiceUnavailableError("読み上げる台本がありません。");
  const base = engineBase();
  await registerDictionary(base, fetchImpl);
  const speaker = process.env.VOICEVOX_SPEAKER || "3";
  const parts: Uint8Array[] = [];
  for (const line of spoken) {
    parts.push(await synthesizeLine(base, speaker, line.slice(0, 180), fetchImpl));
  }
  return parts;
}
