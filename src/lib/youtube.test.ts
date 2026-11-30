import { describe, expect, it } from "vitest";
import { youtubeEmbedSrc, youtubeIdFromUrl, youtubePoster } from "./youtube";

describe("youtube explainer urls", () => {
  it("reads the id from watch, youtu.be, and shorts links", () => {
    expect(youtubeIdFromUrl("https://www.youtube.com/watch?v=jNQXAC9IVRw")).toBe("jNQXAC9IVRw");
    expect(youtubeIdFromUrl("https://m.youtube.com/watch?v=jNQXAC9IVRw&t=12s")).toBe("jNQXAC9IVRw");
    expect(youtubeIdFromUrl("https://youtu.be/jNQXAC9IVRw")).toBe("jNQXAC9IVRw");
    expect(youtubeIdFromUrl("https://www.youtube.com/shorts/jNQXAC9IVRw")).toBe("jNQXAC9IVRw");
    expect(youtubeIdFromUrl("http://youtube.com/watch?v=abcdefghijk")).toBe("abcdefghijk");
  });

  it("rejects other hosts, embed links, and broken ids", () => {
    expect(youtubeIdFromUrl("")).toBeNull();
    expect(youtubeIdFromUrl("https://www.youtube.com/embed/jNQXAC9IVRw")).toBeNull();
    expect(youtubeIdFromUrl("https://www.youtube.com/watch?v=short")).toBeNull();
    expect(youtubeIdFromUrl("https://vimeo.com/123456789")).toBeNull();
    expect(youtubeIdFromUrl("https://www.youtube.com/playlist?list=PL123")).toBeNull();
    expect(youtubeIdFromUrl("javascript:alert(1)")).toBeNull();
    expect(youtubeIdFromUrl("https://youtu.be/jNQXAC9IVRw/extra")).toBeNull();
    expect(youtubeIdFromUrl("https://music.youtube.com/watch?v=jNQXAC9IVRw")).toBeNull();
  });

  it("builds a nocookie embed and a thumbnail without loading the player", () => {
    expect(youtubeEmbedSrc("jNQXAC9IVRw")).toBe(
      "https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?autoplay=1&rel=0&playsinline=1",
    );
    expect(youtubePoster("jNQXAC9IVRw")).toBe("https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg");
  });

  it("can build a nocookie embed without autoplay", () => {
    expect(youtubeEmbedSrc("jNQXAC9IVRw", { autoplay: false })).toBe(
      "https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?autoplay=0&rel=0&playsinline=1",
    );
  });

  it("can build a muted looping embed for list hover", () => {
    expect(youtubeEmbedSrc("jNQXAC9IVRw", { autoplay: true, muted: true, loop: true })).toBe(
      "https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?autoplay=1&rel=0&playsinline=1&mute=1&loop=1&playlist=jNQXAC9IVRw",
    );
  });
});
