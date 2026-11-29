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
      sub: "",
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

const FRAME_W = 1920;
const FRAME_H = 1080;
const SLOT_W = 1560;
const SLOT_H = 760;

export function fitFrameSize(srcW: number, srcH: number, maxW = SLOT_W, maxH = SLOT_H) {
  const scale = Math.min(1, maxW / srcW, maxH / srcH);
  const evenDown = (value: number) => Math.max(2, Math.floor(value / 2) * 2);
  return { width: evenDown(srcW * scale), height: evenDown(srcH * scale), scale };
}

function run(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (chunk) => {
      err = (err + String(chunk)).slice(-500);
    });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} exited ${code}: ${err}`))));
  });
}

function escapeDrawtext(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\u2019").replace(/%/g, "\\%").slice(0, 80);
}

async function colorCard(file: string, color: string, text: string, sub: string, seconds: number) {
  const font = fs.existsSync(FONT) ? `:fontfile=${FONT}` : "";
  const filter = [
    `drawtext=${font ? font.slice(1) + ":" : ""}text='${escapeDrawtext(text)}':fontsize=84:fontcolor=white:x=(w-text_w)/2:y=(h/2)-90`,
    `drawtext=${font ? font.slice(1) + ":" : ""}text='${escapeDrawtext(sub)}':fontsize=42:fontcolor=white:x=(w-text_w)/2:y=(h/2)+24`,
  ].join(",");
  await run("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `color=c=${color}:s=${FRAME_W}x${FRAME_H}:d=${seconds}`,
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

function probeSize(image: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const child = spawn("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", image], { stdio: ["ignore", "pipe", "ignore"] });
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += String(chunk);
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      const [width, height] = out.trim().split("x").map(Number);
      if (code !== 0 || !width || !height) reject(new Error(`ffprobe exited ${code}`));
      else resolve({ width, height });
    });
  });
}

async function framedShot(file: string, color: string, text: string, _sub: string, seconds: number, image: string) {
  const source = await probeSize(image);
  const fit = fitFrameSize(source.width, source.height);
  const frames = Math.max(25, Math.round(seconds * 25));
  const headroom = Math.min(1.045, source.width / fit.width, source.height / fit.height);
  const zoom = headroom > 1.01;
  const prepW = zoom ? Math.floor((fit.width * headroom) / 2) * 2 : fit.width;
  const prepH = zoom ? Math.floor((fit.height * headroom) / 2) * 2 : fit.height;
  const font = fs.existsSync(FONT) ? `:fontfile=${FONT}` : "";
  const radius = 28;
  const round = `format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(gt(abs(W/2-X),W/2-${radius})*gt(abs(H/2-Y),H/2-${radius}),if(lte(hypot(abs(W/2-X)-(W/2-${radius}),abs(H/2-Y)-(H/2-${radius})),${radius}),255,0),255)'`;
  const picture = zoom
    ? `scale=${prepW}:${prepH}:flags=lanczos,zoompan=z='1+${(headroom - 1).toFixed(4)}*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${fit.width}x${fit.height}:fps=25,${round}`
    : `scale=${fit.width}:${fit.height}:flags=lanczos,${round}`;
  const caption = `drawbox=x=160:y=ih-210:w=iw-320:h=120:color=black@0.42:t=fill,drawtext=${font ? font.slice(1) + ":" : ""}text='${escapeDrawtext(text)}':fontsize=52:fontcolor=white:x=(w-text_w)/2:y=h-172`;
  await run("ffmpeg", [
    "-y",
    "-loop",
    "1",
    "-i",
    image,
    "-f",
    "lavfi",
    "-t",
    String(seconds),
    "-i",
    `color=c=${color}:s=${FRAME_W}x${FRAME_H}:r=25`,
    "-filter_complex",
    `[0:v]${picture},split[sharp][shadowsrc];[shadowsrc]geq=r=0:g=0:b=0:a='alpha(X,Y)*0.45',gblur=sigma=14[shadow];[1:v][shadow]overlay=x=(W-w)/2+10:y=78:shortest=1[bg];[bg][sharp]overlay=x=(W-w)/2:y=64:shortest=1,${caption}`,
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
