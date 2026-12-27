import { describe, expect, it } from "vitest";
import { decideStampHold, placePeopleTip, placeStampPopover, STAMP_HOLD_MS } from "./stamp-popover";

const pop = { popWidth: 240, popHeight: 222 };

describe("decideStampHold", () => {
  it("shows names on a long press and does not toggle", () => {
    expect(decideStampHold({ elapsedMs: STAMP_HOLD_MS, moved: false, hasNames: true, revealed: false })).toBe("reveal");
    expect(decideStampHold({ elapsedMs: STAMP_HOLD_MS + 200, moved: false, hasNames: true, revealed: true })).toBe("reveal");
  });

  it("toggles on a short tap", () => {
    expect(decideStampHold({ elapsedMs: 120, moved: false, hasNames: true, revealed: false })).toBe("toggle");
  });

  it("does not toggle when the finger moved or when a long press has no names", () => {
    expect(decideStampHold({ elapsedMs: 80, moved: true, hasNames: true, revealed: false })).toBe("ignore");
    expect(decideStampHold({ elapsedMs: 600, moved: false, hasNames: false, revealed: false })).toBe("ignore");
  });
});

describe("placePeopleTip", () => {
  it("sits above the stamp and stays inside the viewport", () => {
    const placed = placePeopleTip(
      { top: 420, bottom: 456, left: 200, right: 236 },
      { width: 180, height: 32 },
      { width: 1280, height: 800 },
    );
    expect(placed.side).toBe("above");
    expect(placed.top).toBe(420 - 8 - 32);
    expect(placed.left).toBeGreaterThanOrEqual(8);
    expect(placed.left + 180).toBeLessThanOrEqual(1272);
  });

  it("drops below the stamp when the header would cover an upward bubble", () => {
    const placed = placePeopleTip(
      { top: 20, bottom: 56, left: 16, right: 52 },
      { width: 220, height: 40 },
      { width: 390, height: 844 },
    );
    expect(placed.side).toBe("below");
    expect(placed.top).toBeGreaterThanOrEqual(56);
    expect(placed.left).toBeGreaterThanOrEqual(8);
  });
});

describe("placeStampPopover", () => {
  it("opens downward when the area above the bottom nav can hold the palette", () => {
    const placed = placeStampPopover({
      anchor: { top: 400, right: 52, bottom: 436, left: 16 },
      ...pop,
      viewportWidth: 390,
      viewportHeight: 844,
      barTop: 792,
    });
    expect(placed.position).toBe("");
    expect(placed.top).toBe("");
    expect(placed.bottom).toBe("");
    expect(placed.maxHeight).toBe("");
    expect(placed.zIndex).toBe("40");
  });

  it("opens above the button when the bottom nav would cover a downward palette", () => {
    const anchor = { top: 620, right: 360, bottom: 656, left: 324 };
    const placed = placeStampPopover({
      anchor,
      ...pop,
      viewportWidth: 390,
      viewportHeight: 844,
      barTop: 792,
    });
    expect(placed.position).toBe("");
    expect(placed.top).toBe("auto");
    expect(placed.bottom).toBe("calc(100% + 6px)");
    expect(placed.maxHeight).toBe("");
    const popBottom = anchor.top - 6;
    expect(popBottom).toBeLessThan(792);
    expect(anchor.top - 6 - pop.popHeight).toBeGreaterThanOrEqual(8);
  });

  it("keeps every stamp above the nav on a short screen by pinning the palette in the open band", () => {
    const placed = placeStampPopover({
      anchor: { top: 220, right: 200, bottom: 256, left: 164 },
      ...pop,
      viewportWidth: 390,
      viewportHeight: 480,
      barTop: 428,
    });
    expect(placed.position).toBe("fixed");
    const top = Number.parseFloat(placed.top);
    const bottom = top + pop.popHeight;
    expect(top).toBeGreaterThanOrEqual(8);
    expect(bottom).toBeLessThanOrEqual(428 - 8);
    expect(placed.maxHeight).toBe("");
  });

  it("scrolls inside the band when the screen is shorter than the palette", () => {
    const placed = placeStampPopover({
      anchor: { top: 80, right: 80, bottom: 116, left: 44 },
      ...pop,
      viewportWidth: 390,
      viewportHeight: 280,
      barTop: 228,
    });
    expect(placed.position).toBe("fixed");
    const top = Number.parseFloat(placed.top);
    const fitted = Number.parseFloat(placed.maxHeight);
    expect(top).toBeGreaterThanOrEqual(8);
    expect(top + fitted).toBeLessThanOrEqual(228 - 8);
    expect(fitted).toBeLessThan(pop.popHeight);
  });

  it("leaves the desktop dropdown on the stylesheet defaults", () => {
    const placed = placeStampPopover({
      anchor: { top: 240, right: 80, bottom: 276, left: 44 },
      ...pop,
      viewportWidth: 1280,
      viewportHeight: 800,
      barTop: null,
    });
    expect(placed).toEqual({
      position: "",
      top: "",
      bottom: "",
      left: "",
      right: "",
      maxHeight: "",
      zIndex: "",
    });
  });

  it("aligns to the button's right edge when the palette would leave the screen", () => {
    const placed = placeStampPopover({
      anchor: { top: 240, right: 370, bottom: 276, left: 334 },
      ...pop,
      viewportWidth: 390,
      viewportHeight: 844,
      barTop: null,
    });
    expect(placed.left).toBe("auto");
    expect(placed.right).toBe("0px");
  });
});
