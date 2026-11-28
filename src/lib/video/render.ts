import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeMedia } from "./storage";

export type IntroStory = {
  title: string;
  description: string;
  highlights: string[];
  credits: string;
  imageFile?: string | null;
  audioWav?: Uint8Array | null;
};

export interface IntroRenderer {
  id: string;
  render(story: IntroStory): Promise<{ relativePath: string; mime: string }>;
}

const FONT = "/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf";

function run(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "ignore" });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`))));
  });
}

function escapeDrawtext(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\u2019").replace(/%/g, "\\%").slice(0, 80);
}

async function colorCard(file: string, color: string, text: string, sub: string, seconds: number) {
  const font = fs.existsSync(FONT) ? `:fontfile=${FONT}` : "";
  const filter = [
    `drawtext=${font ? font.slice(1) + ":" : ""}text='${escapeDrawtext(text)}':fontsize=64:fontcolor=white:x=(w-text_w)/2:y=(h/2)-70`,
    `drawtext=${font ? font.slice(1) + ":" : ""}text='${escapeDrawtext(sub)}':fontsize=32:fontcolor=white:x=(w-text_w)/2:y=(h/2)+20`,
  ].join(",");
  await run("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `color=c=${color}:s=1280x720:d=${seconds}`,
    "-vf",
    filter,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-an",
    file,
  ]);
}

export const ffmpegRenderer: IntroRenderer = {
  id: "ffmpeg",
  async render(story) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fes-intro-"));
    const parts = [
      { file: path.join(dir, "1.mp4"), color: "0xB11B3D", text: story.title, sub: "文化祭", seconds: 5 },
      { file: path.join(dir, "2.mp4"), color: "0x2A4BDB", text: story.description || story.title, sub: "ひとことで", seconds: 6 },
      {
        file: path.join(dir, "3.mp4"),
        color: "0x168A45",
        text: story.highlights[0] || "手を入れたところ",
        sub: story.highlights[1] || "",
        seconds: 6,
      },
      { file: path.join(dir, "4.mp4"), color: "0x7A3FF2", text: story.credits || "出してくれてありがとう", sub: "大感謝", seconds: 5 },
    ];
    for (const part of parts) {
      await colorCard(part.file, part.color, part.text, part.sub, part.seconds);
    }
    const list = path.join(dir, "list.txt");
    fs.writeFileSync(list, parts.map((part) => `file '${part.file}'`).join("\n"));
    const silent = path.join(dir, "silent.mp4");
    await run("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", silent]);
    const out = path.join(dir, "intro.mp4");
    if (story.audioWav && story.audioWav.byteLength > 0) {
      const wav = path.join(dir, "voice.wav");
      fs.writeFileSync(wav, story.audioWav);
      await run("ffmpeg", ["-y", "-i", silent, "-i", wav, "-c:v", "copy", "-c:a", "aac", "-shortest", out]);
    } else {
      fs.copyFileSync(silent, out);
    }
    const relative = writeMedia(`intros/${Date.now()}-${story.title.slice(0, 12).replace(/\W/g, "") || "intro"}.mp4`, fs.readFileSync(out));
    fs.rmSync(dir, { recursive: true, force: true });
    return { relativePath: relative, mime: "video/mp4" };
  },
};

export const storyboardRenderer: IntroRenderer = {
  id: "storyboard",
  async render(story) {
    const relative = `intros/${Date.now()}-story.json`;
    writeMedia(relative, Buffer.from(JSON.stringify(story), "utf8"));
    return { relativePath: relative, mime: "application/json" };
  },
};

export function resolveIntroRenderer(): IntroRenderer {
  if (process.env.INTRO_RENDERER === "storyboard") return storyboardRenderer;
  return ffmpegRenderer;
}
