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
  images?: string[];
  audioWav?: Uint8Array | null;
};

export type IntroScene = {
  text: string;
  sub: string;
  seconds: number;
  color: string;
  image: string | null;
};

const SCENE_COLORS = ["0xB11B3D", "0x2A4BDB", "0x168A45", "0x7A3FF2", "0xE07A2F"];

export function planIntroScenes(story: Pick<IntroStory, "title" | "description" | "highlights" | "credits" | "images">): IntroScene[] {
  const images = (story.images ?? []).filter(Boolean).slice(0, 8);
  const captions = [story.description, ...story.highlights].map((line) => line.trim()).filter(Boolean);
  if (images.length === 0) {
    return [
      { text: story.title, sub: "文化祭", seconds: 5, color: "0xB11B3D", image: null },
      { text: story.description || story.title, sub: "ひとことで", seconds: 6, color: "0x2A4BDB", image: null },
      { text: story.highlights[0] || "手を入れたところ", sub: story.highlights[1] || "", seconds: 6, color: "0x168A45", image: null },
      { text: story.credits, sub: "", seconds: 5, color: "0x7A3FF2", image: null },
    ];
  }
  return [
    { text: story.title, sub: "文化祭", seconds: 4, color: "0xB11B3D", image: null },
    ...images.map((image, index) => ({
      text: captions[index % Math.max(captions.length, 1)] || story.title,
      sub: "画面",
      seconds: 4,
      color: SCENE_COLORS[index % SCENE_COLORS.length],
      image,
    })),
    { text: story.credits, sub: "", seconds: 4, color: "0x7A3FF2", image: null },
  ];
}

export interface IntroRenderer {
  id: string;
  render(story: IntroStory): Promise<{ relativePath: string; mime: string }>;
}

const FONT = ["/usr/share/fonts/truetype/wqy/wqy-microhei.ttc", "/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf"].find((file) => fs.existsSync(file)) ?? "";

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
    "-r",
    "25",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-an",
    file,
  ]);
}

async function framedShot(file: string, color: string, text: string, sub: string, seconds: number, image: string) {
  const still = file.replace(/\.mp4$/, ".png");
  await run("ffmpeg", ["-y", "-i", image, "-vf", "scale=1200:-1", "-frames:v", "1", still]);
  const frames = Math.max(25, Math.round(seconds * 25));
  const font = fs.existsSync(FONT) ? `:fontfile=${FONT}` : "";
  const caption = [
    `drawtext=${font ? font.slice(1) + ":" : ""}text='${escapeDrawtext(text)}':fontsize=36:fontcolor=white:x=(w-text_w)/2:y=h-92`,
    `drawtext=${font ? font.slice(1) + ":" : ""}text='${escapeDrawtext(sub)}':fontsize=24:fontcolor=white:x=(w-text_w)/2:y=h-48`,
  ].join(",");
  await run("ffmpeg", [
    "-y",
    "-loop",
    "1",
    "-i",
    still,
    "-f",
    "lavfi",
    "-t",
    String(seconds),
    "-i",
    `color=c=${color}:s=1280x720:r=25`,
    "-filter_complex",
    `[0:v]scale=1400:780:force_original_aspect_ratio=decrease,pad=1400:780:(ow-iw)/2:(oh-ih)/2:color=white,zoompan=z='min(1+0.0012*on,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1000x520:fps=25[fg];[1:v][fg]overlay=(W-w)/2:28:shortest=1,${caption}`,
    "-r",
    "25",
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
    const parts = planIntroScenes(story).map((scene, index) => ({ ...scene, file: path.join(dir, `${index + 1}.mp4`) }));
    for (const part of parts) {
      if (part.image && fs.existsSync(part.image)) {
        try {
          await framedShot(part.file, part.color, part.text, part.sub, part.seconds, part.image);
          continue;
        } catch {
          // a missing decoder falls back to the caption card
        }
      }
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
