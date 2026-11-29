import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { breakJapanese } from "./line-break";
import { writeMedia } from "./storage";

export type IntroStory = {
  title: string;
  description: string;
  highlights: string[];
  credits: string;
  imageFile?: string | null;
  images?: string[];
  lines?: string[];
  headlines?: string[];
  callouts?: string[];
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
  callout: string;
  focus: "left" | "center" | "right";
};

const SCENE_COLORS = ["0xB11B3D", "0x2A4BDB", "0x168A45", "0x7A3FF2", "0xE07A2F"];

const FOCI = ["left", "center", "right"] as const;

export function planIntroScenes(
  story: Pick<IntroStory, "title" | "description" | "highlights" | "credits" | "images" | "lines" | "headlines" | "callouts"> & { lineSeconds?: number[] },
): IntroScene[] {
  const images = (story.images ?? []).filter(Boolean).slice(0, 3);
  const lines = (story.lines ?? []).map((line) => line.trim()).filter(Boolean);
  const spoken = lines.length
    ? lines
    : [
        `${story.title}、また私？ってなってない？`,
        "同じ人ばかりやって、不公平が続いてるのだ",
        story.highlights[0] ? `${story.highlights[0]}が、ここで分かるのだ` : "最初の画面で、今日やることが分かるのだ",
        story.highlights[1] ? `${story.highlights[1]}が、ここで分かるのだ` : "記録が残るから、あとから見返せるのだ",
        story.highlights[2] ? `${story.highlights[2]}が、ここで分かるのだ` : "次に押すところが、迷わないのだ",
        "RUNTEQ祭で投票してね",
      ];
  const floors = [4.5, 5.5, 7, 7, 7, 5.5];
  return spoken.map((line, index) => {
    const ending = index === spoken.length - 1;
    const pictured = !ending && index >= 2 && index <= 4;
    const voiced = story.lineSeconds?.[index] ?? floors[index] ?? 6;
    const seconds = Math.max(voiced, floors[index] ?? 5);
    return {
      text: ending ? story.title : story.headlines?.[index] || [...line].slice(0, 8).join(""),
      sub: ending ? "RUNTEQ祭で投票してね" : line,
      foot: ending ? story.credits : "",
      seconds: index === 0 ? Math.max(3, seconds) : Math.max(2.2, seconds),
      color: SCENE_COLORS[index % SCENE_COLORS.length],
      image: pictured ? images[index - 2] ?? null : null,
      callout: pictured ? story.callouts?.[index] || story.headlines?.[index] || "" : "",
      focus: FOCI[(index - 2 + FOCI.length) % FOCI.length],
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

/** Fit a screenshot inside the device slot, then pad the rest. Portrait stays letterboxed. */
export function containShotFilter(srcW: number, srcH: number, seconds: number, slotW = 1240, slotH = 700): string {
  const fitted = fitFrameSize(srcW, srcH, slotW, slotH);
  const frames = Math.max(25, Math.round(seconds * 25));
  return `scale=${fitted.width}:${fitted.height}:flags=lanczos,pad=${slotW}:${slotH}:(ow-iw)/2:(oh-ih)/2:color=0xF4F4F4,zoompan=z='1+0.04*on/${frames}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=${frames}:s=${slotW}x${slotH}:fps=25`;
}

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

const BGM_FILE = path.join(process.cwd(), "public/audio/carefree-excerpt.mp3");

function fontArg(): string {
  return fs.existsSync(FONT) ? `fontfile=${FONT}:` : "";
}

function festivalBase(seconds: number): string[] {
  return ["-f", "lavfi", "-t", seconds.toFixed(3), "-i", `color=c=0x3A1020:s=${FRAME_W}x${FRAME_H}:r=25`];
}

function festivalLook(extra: string): string {
  return [
    "geq=r='88+95*Y/H':g='18+34*Y/H':b='40+22*X/W'",
    "drawbox=x=0:y=0:w=34:h=ih:color=0xF2C14E:t=fill",
    "drawbox=x=iw-34:y=0:w=34:h=ih:color=0xB11B3D:t=fill",
    "drawbox=x=48:y=0:w=10:h=ih:color=white@0.18:t=fill",
    "drawbox=x=iw-58:y=0:w=10:h=ih:color=white@0.14:t=fill",
    extra,
  ].filter(Boolean).join(",");
}

function textFilters(headline: string, sub: string, foot: string, place: "hero" | "end" | "banner"): string {
  const font = fontArg();
  const lines = breakJapanese(sub, 18);
  const headlineY = place === "hero" ? "(h-text_h)/2-80+28*exp(-4*t)" : place === "end" ? "(h/2)-150" : "78+36*exp(-3*t)";
  const headlineSize = place === "hero" ? "100+40*(1-exp(-5*t))" : place === "end" ? "96" : "88";
  const subY = place === "hero" ? "(h/2)+70" : place === "end" ? "(h/2)+10" : "188";
  const subY2 = place === "hero" ? "(h/2)+128" : place === "end" ? "(h/2)+64" : "234";
  const draws = [
    `drawtext=${font}text='RUNTEQ祭':fontsize=28:fontcolor=0xF2C14E:x=80:y=36`,
    headline
      ? `drawtext=${font}text='${escapeDrawtext(headline)}':fontsize='${headlineSize}':fontcolor=white:borderw=3:bordercolor=0x2A1020:x=(w-text_w)/2:y='${headlineY}'`
      : "",
    lines[0] ? `drawtext=${font}text='${escapeDrawtext(lines[0])}':fontsize=${place === "banner" ? 36 : 42}:fontcolor=0xFFF6E8:x=(w-text_w)/2:y=${subY}` : "",
    lines[1] ? `drawtext=${font}text='${escapeDrawtext(lines[1])}':fontsize=${place === "banner" ? 36 : 42}:fontcolor=0xFFF6E8:x=(w-text_w)/2:y=${subY2}` : "",
    foot ? `drawtext=${font}text='${escapeDrawtext(foot)}':fontsize=32:fontcolor=white:x=(w-text_w)/2:y=(h/2)+130` : "",
    foot ? `drawtext=${font}text='BGM Carefree / Kevin MacLeod':fontsize=24:fontcolor=white@0.85:x=(w-text_w)/2:y=h-72` : "",
  ];
  return draws.filter(Boolean).join(",");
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

async function festivalCard(file: string, headline: string, sub: string, foot: string, seconds: number, backdrop: string | null) {
  const words = textFilters(headline, sub, foot, foot ? "end" : "hero");
  if (backdrop && fs.existsSync(backdrop)) {
    const plate = `[0:v]scale=320:180,scale=1920:1080:flags=bilinear,eq=brightness=-0.35:saturation=0.85,drawbox=x=0:y=0:w=34:h=ih:color=0xF2C14E:t=fill,drawbox=x=iw-34:y=0:w=34:h=ih:color=0xB11B3D:t=fill,${words}`;
    await run("ffmpeg", ["-y", "-loop", "1", "-i", backdrop, "-t", seconds.toFixed(3), "-filter_complex", plate, "-r", "25", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", file]);
    return;
  }
  await run("ffmpeg", ["-y", ...festivalBase(seconds), "-vf", festivalLook(words), "-r", "25", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", file]);
}

async function deviceShot(
  file: string,
  headline: string,
  sub: string,
  callout: string,
  focus: "left" | "center" | "right",
  seconds: number,
  image: string,
) {
  const source = await probeSize(image);
  const font = fontArg();
  const ring = focus === "right" ? "x=730:y=175:w=500:h=270" : focus === "left" ? "x=100:y=198:w=1060:h=108" : "x=430:y=200:w=430:h=320";
  const label = focus === "right" ? "x=730:y=128:w=280:h=42" : focus === "left" ? "x=100:y=148:w=280:h=42" : "x=430:y=150:w=280:h=42";
  const labelText = focus === "right" ? "x=748:y=136" : focus === "left" ? "x=118:y=156" : "x=448:y=158";
  const calloutDraw = callout
    ? `,drawbox=${ring}:color=0xF2C14E:t=8,drawbox=${label}:color=0xF2C14E:t=fill,drawtext=${font}text='${escapeDrawtext(callout)}':fontsize=28:fontcolor=0x2A1020:${labelText}`
    : "";
  const picture = `${containShotFilter(source.width, source.height, seconds)},pad=1288:748:24:24:color=0x2A2118${calloutDraw}`;
  const plate = `[1:v]${festivalLook("")}[bg];[0:v]${picture}[shot];[bg][shot]overlay=x=(W-w)/2:y=300:shortest=1,${textFilters(headline, sub, "", "banner")}`;
  await run("ffmpeg", [
    "-y",
    "-loop",
    "1",
    "-i",
    image,
    ...festivalBase(seconds),
    "-filter_complex",
    plate,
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

async function crossfade(files: string[], durations: number[], out: string): Promise<void> {
  const blend = 0.32;
  if (files.length === 1) {
    fs.copyFileSync(files[0], out);
    return;
  }
  const args = ["-y"];
  for (const file of files) args.push("-i", file);
  let prev = "[0:v]";
  let offset = durations[0] - blend;
  let filter = "";
  for (let index = 1; index < files.length; index += 1) {
    const label = index === files.length - 1 ? "[v]" : `[x${index}]`;
    const transition = index % 2 === 0 ? "smoothleft" : "slideleft";
    filter += `${prev}[${index}:v]xfade=transition=${transition}:duration=${blend}:offset=${offset.toFixed(3)}${label};`;
    prev = label;
    offset += durations[index] - blend;
  }
  args.push("-filter_complex", filter.slice(0, -1), "-map", "[v]", "-c:v", "libx264", "-crf", "30", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-an", out);
  await run("ffmpeg", args);
}

function transitionTimes(durations: number[], blend = 0.32): number[] {
  const times: number[] = [];
  let offset = durations[0] - blend;
  for (let index = 1; index < durations.length; index += 1) {
    times.push(Math.max(0, offset));
    offset += durations[index] - blend;
  }
  return times;
}

async function mixPromo(picture: string, voice: string, out: string, durations: number[]): Promise<void> {
  if (!fs.existsSync(BGM_FILE)) throw new Error("BGM ファイルがありません。正弦波では書き出しません。");
  const duration = await probeDuration(picture);
  const fade = Math.max(0, duration - 1.4).toFixed(2);
  const hits = transitionTimes(durations);
  const split = hits.map((_, index) => `[s${index}]`).join("");
  const delayed = hits
    .map((time, index) => `[s${index}]adelay=${Math.round(time * 1000)}|${Math.round(time * 1000)},volume=0.18[d${index}]`)
    .join(";");
  const seLabels = hits.map((_, index) => `[d${index}]`).join("");
  const weights = ["0.4", "1", ...hits.map(() => "0.3")].join(" ");
  await run("ffmpeg", [
    "-y",
    "-i",
    picture,
    "-i",
    voice,
    "-stream_loop",
    "-1",
    "-i",
    BGM_FILE,
    "-f",
    "lavfi",
    "-t",
    "0.28",
    "-i",
    "anoisesrc=color=pink:amplitude=0.2,highpass=f=900,lowpass=f=4200,afade=t=in:d=0.02,afade=t=out:st=0.08:d=0.18",
    "-filter_complex",
    `[1:a]asplit=2[voice][sc];[2:a]atrim=0:${duration.toFixed(3)},volume=0.22,afade=t=in:st=0:d=0.8,afade=t=out:st=${fade}:d=1.2[bed];[bed][sc]sidechaincompress=threshold=0.02:ratio=8:attack=25:release=350[ducked];[3:a]asplit=${hits.length}${split};${delayed};[ducked][voice]${seLabels}amix=inputs=${2 + hits.length}:duration=first:normalize=0:weights='${weights}'[a]`,
    "-map",
    "0:v",
    "-map",
    "[a]",
    "-c:v",
    "copy",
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
      const backdrop = (story.images ?? []).find((image) => fs.existsSync(image)) ?? null;
      if (part.image && fs.existsSync(part.image)) {
        await deviceShot(part.file, part.text, part.sub, part.callout, part.focus, part.seconds, part.image);
      } else {
        await festivalCard(part.file, part.text, part.sub, part.foot, part.seconds, part.foot ? null : backdrop);
      }
    }
    const picture = path.join(dir, "picture.mp4");
    await crossfade(parts.map((part) => part.file), parts.map((part) => part.seconds), picture);
    const voice = await voiceTrack(dir, audioParts, parts.map((part) => part.seconds));
    const out = path.join(dir, "intro.mp4");
    await mixPromo(picture, voice, out, parts.map((part) => part.seconds));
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
