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
  lines?: string[];
  /** One WAV per spoken line, in order. Missing audio is an error, not a silent video. */
  audioParts?: Uint8Array[] | null;
};

export type IntroScene = {
  text: string;
  sub: string;
  foot: string;
  seconds: number;
  color: string;
  image: string | null;
};

const SCENE_COLORS = ["0xB11B3D", "0x2A4BDB", "0x168A45", "0x7A3FF2", "0xE07A2F"];

export function planIntroScenes(
  story: Pick<IntroStory, "title" | "description" | "highlights" | "credits" | "images" | "lines"> & { lineSeconds?: number[] },
): IntroScene[] {
  const images = (story.images ?? []).filter(Boolean).slice(0, 3);
  const spoken = (story.lines ?? []).map((line) => line.trim()).filter(Boolean);
  const lines = spoken.length
    ? spoken
    : [
        `${story.title}、ちょっと見てほしいのだ`,
        story.description || story.title,
        story.description || story.title,
        story.highlights[0] || story.description || story.title,
        story.highlights[1] || "画面の流れが、その場で分かるのだ",
        "RUNTEQ祭で投票してね",
        story.credits,
      ];
  const defaults = [2, 6, 6, 6, 6, 5, 5, 4];
  return lines.map((line, index) => {
    const ending = index === lines.length - 1;
    const pictured = !ending && index >= 2 && index <= 4;
    const seconds = story.lineSeconds?.[index] ?? defaults[index] ?? 5;
    return {
      text: ending ? story.title : line,
      sub: ending ? "RUNTEQ祭で投票してね" : "",
      foot: ending ? story.credits : "",
      seconds: index === 0 ? Math.max(2, seconds) : Math.max(1.4, seconds),
      color: SCENE_COLORS[index % SCENE_COLORS.length],
      image: pictured ? images[index - 2] ?? null : null,
    };
  });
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
  return value.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\u2019").replace(/%/g, "\\%").slice(0, 90);
}

function captionLines(value: string): [string, string] {
  const chars = [...value.trim()].slice(0, 48);
  if (chars.length <= 24) return [chars.join(""), ""];
  return [chars.slice(0, 24).join(""), chars.slice(24).join("")];
}

async function colorCard(file: string, color: string, text: string, sub: string, foot: string, seconds: number) {
  const font = fs.existsSync(FONT) ? `:fontfile=${FONT}` : "";
  const fontArg = font ? font.slice(1) + ":" : "";
  const fadeOut = Math.max(0, seconds - 0.35).toFixed(2);
  const [lineA, lineB] = captionLines(text);
  const long = [...text].length > 18;
  const draws = [
    text && !long ? `drawtext=${fontArg}text='${escapeDrawtext(text)}':fontsize=72:fontcolor=white:x=(w-text_w)/2:y=(h/2)-120` : "",
    long ? `drawtext=${fontArg}text='${escapeDrawtext(lineA)}':fontsize=48:fontcolor=white:x=(w-text_w)/2:y=(h/2)-140` : "",
    long && lineB ? `drawtext=${fontArg}text='${escapeDrawtext(lineB)}':fontsize=48:fontcolor=white:x=(w-text_w)/2:y=(h/2)-70` : "",
    sub ? `drawtext=${fontArg}text='${escapeDrawtext(sub)}':fontsize=46:fontcolor=white:x=(w-text_w)/2:y=(h/2)+20` : "",
    foot ? `drawtext=${fontArg}text='${escapeDrawtext(foot)}':fontsize=34:fontcolor=white:x=(w-text_w)/2:y=(h/2)+100` : "",
  ].filter(Boolean);
  const filter = [`fade=t=in:st=0:d=0.3,fade=t=out:st=${fadeOut}:d=0.3`, ...draws].join(",");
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
  const fadeOut = Math.max(0, seconds - 0.35).toFixed(2);
  const fontArg = font ? font.slice(1) + ":" : "";
  const [captionMain, captionNext] = captionLines(text);
  const caption = [
    `fade=t=in:st=0:d=0.3,fade=t=out:st=${fadeOut}:d=0.3`,
    "drawbox=x=120:y=ih-250:w=iw-240:h=170:color=black@0.42:t=fill",
    `drawtext=${fontArg}text='${escapeDrawtext(captionMain)}':fontsize=42:fontcolor=white:x=(w-text_w)/2:y=h-210`,
    captionNext ? `drawtext=${fontArg}text='${escapeDrawtext(captionNext)}':fontsize=42:fontcolor=white:x=(w-text_w)/2:y=h-150` : "",
  ].filter(Boolean).join(",");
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

function probeDuration(file: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { stdio: ["ignore", "pipe", "ignore"] });
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += String(chunk);
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      const duration = Number(out.trim());
      if (code !== 0 || !Number.isFinite(duration) || duration <= 0) reject(new Error(`ffprobe exited ${code}`));
      else resolve(duration);
    });
  });
}

async function voiceTrack(dir: string, parts: Uint8Array[], sceneSeconds: number[]): Promise<string> {
  if (parts.length === 0) throw new Error("音声がありません。無音の動画は書き出しません。");
  const files: string[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const raw = path.join(dir, `line-${index}.wav`);
    fs.writeFileSync(raw, parts[index]);
    const padded = path.join(dir, `line-${index}-pad.wav`);
    const target = Math.max(sceneSeconds[index] ?? 0.4, 0.4).toFixed(3);
    await run("ffmpeg", ["-y", "-i", raw, "-af", `apad=whole_dur=${target}`, "-t", target, padded]);
    files.push(padded);
  }
  const list = path.join(dir, "voice.txt");
  fs.writeFileSync(list, files.map((file) => `file '${file}'`).join("\n"));
  const out = path.join(dir, "voice.wav");
  await run("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", out]);
  return out;
}

async function mixPromo(picture: string, voice: string, out: string): Promise<void> {
  const duration = await probeDuration(picture);
  const fade = Math.max(0, duration - 1.2).toFixed(2);
  await run("ffmpeg", [
    "-y",
    "-i",
    picture,
    "-i",
    voice,
    "-f",
    "lavfi",
    "-t",
    duration.toFixed(3),
    "-i",
    "aevalsrc=0.045*sin(2*PI*196*t)+0.03*sin(2*PI*247*t)+0.02*sin(2*PI*294*t):s=44100",
    "-filter_complex",
    `[2:a]lowpass=f=900,afade=t=in:st=0:d=0.6,afade=t=out:st=${fade}:d=1.1,volume=0.7[bed];[bed][1:a]sidechaincompress=threshold=0.02:ratio=12:attack=20:release=400[ducked];[ducked][1:a]amix=inputs=2:duration=first:normalize=0:weights='0.35 1'[a]`,
    "-map",
    "0:v",
    "-map",
    "[a]",
    "-c:v",
    "libx264",
    "-crf",
    "30",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    out,
  ]);
}

export const ffmpegRenderer: IntroRenderer = {
  id: "ffmpeg",
  async render(story) {
    const audioParts = story.audioParts ?? [];
    if (audioParts.length === 0) throw new Error("音声がありません。無音の動画は書き出しません。");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fes-intro-"));
    const spoken: number[] = [];
    for (let index = 0; index < audioParts.length; index += 1) {
      const file = path.join(dir, `probe-${index}.wav`);
      fs.writeFileSync(file, audioParts[index]);
      spoken.push((await probeDuration(file)) + 0.28);
    }
    const scenes = planIntroScenes({ ...story, lines: story.lines, lineSeconds: spoken });
    if (scenes.length !== audioParts.length) {
      throw new Error("台本と音声の行数が合いません。無音の動画は書き出しません。");
    }
    const parts = scenes.map((scene, index) => ({ ...scene, file: path.join(dir, `${index + 1}.mp4`) }));
    for (const part of parts) {
      if (part.image && fs.existsSync(part.image)) {
        try {
          await framedShot(part.file, part.color, part.text, part.sub, part.seconds, part.image);
          continue;
        } catch {
          // a missing decoder falls back to the caption card
        }
      }
      await colorCard(part.file, part.color, part.text, part.sub, part.foot, part.seconds);
    }
    const list = path.join(dir, "list.txt");
    fs.writeFileSync(list, parts.map((part) => `file '${part.file}'`).join("\n"));
    const picture = path.join(dir, "picture.mp4");
    await run("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", picture]);
    const voice = await voiceTrack(dir, audioParts, parts.map((part) => part.seconds));
    const out = path.join(dir, "intro.mp4");
    await mixPromo(picture, voice, out);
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
