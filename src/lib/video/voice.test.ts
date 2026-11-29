import { afterEach, describe, expect, it } from "vitest";
import { synthesizeZunda, VoiceUnavailableError } from "./voice";

const previous = process.env.VOICEVOX_URL;

afterEach(() => {
  if (previous === undefined) delete process.env.VOICEVOX_URL;
  else process.env.VOICEVOX_URL = previous;
});

describe("VOICEVOX", () => {
  it("refuses to invent a silent track when the URL is empty", async () => {
    delete process.env.VOICEVOX_URL;
    await expect(synthesizeZunda(["朝ごはん当番なのだ"])).rejects.toBeInstanceOf(VoiceUnavailableError);
  });

  it("fails loudly when the engine cannot be reached", async () => {
    process.env.VOICEVOX_URL = "http://127.0.0.1:9";
    await expect(synthesizeZunda(["朝ごはん当番なのだ"])).rejects.toThrow(/VOICEVOX/);
  });
});
