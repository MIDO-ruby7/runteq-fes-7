const GAP = 6;
const MARGIN = 8;

export const STAMP_HOLD_MS = 450;

export type Box = { top: number; right: number; bottom: number; left: number };

export type StampPopoverPlacement = {
  position: "" | "fixed";
  top: string;
  bottom: string;
  left: string;
  right: string;
  maxHeight: string;
  zIndex: string;
};

export type StampHoldDecision = "reveal" | "toggle" | "ignore";

/** Long-press shows who pressed. A short tap still toggles. A drag does neither. */
export function decideStampHold(input: {
  elapsedMs: number;
  moved: boolean;
  hasNames: boolean;
  revealed: boolean;
}): StampHoldDecision {
  const held = input.revealed || (!input.moved && input.elapsedMs >= STAMP_HOLD_MS);
  if (held) return input.hasNames ? "reveal" : "ignore";
  if (!input.moved) return "toggle";
  return "ignore";
}

/**
 * Keep the stamp palette inside the visible area.
 * The palette opens under the button. On a phone that runs into the fixed
 * bottom nav, so it flips above the button, or into the band above the nav
 * when neither side can hold it.
 */
export function placeStampPopover(input: {
  anchor: Box;
  popWidth: number;
  popHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  /** Top of a fixed bottom bar, or null when that bar is hidden. */
  barTop: number | null;
}): StampPopoverPlacement {
  const limitBottom = (input.barTop ?? input.viewportHeight) - MARGIN;
  const limitTop = MARGIN;
  const spaceBelow = limitBottom - (input.anchor.bottom + GAP);
  const spaceAbove = input.anchor.top - GAP - limitTop;
  const height = Math.max(input.popHeight, 0);
  const zIndex = input.barTop == null ? "" : "40";

  if (spaceBelow >= height) {
    return { position: "", top: "", bottom: "", ...horizontal(input, false), maxHeight: "", zIndex };
  }
  if (spaceAbove >= height) {
    return {
      position: "",
      top: "auto",
      bottom: `calc(100% + ${GAP}px)`,
      ...horizontal(input, false),
      maxHeight: "",
      zIndex,
    };
  }

  const band = Math.max(0, limitBottom - limitTop);
  const fitted = Math.min(height, band);
  let top = input.anchor.bottom + GAP;
  if (top + fitted > limitBottom) top = limitBottom - fitted;
  if (top < limitTop) top = limitTop;
  return {
    position: "fixed",
    top: `${Math.round(top)}px`,
    bottom: "auto",
    ...horizontal(input, true),
    maxHeight: fitted < height ? `${Math.round(fitted)}px` : "",
    zIndex: "40",
  };
}

/** Keep the "who pressed" bubble on screen, above the stamp unless the top edge is in the way. */
export function placePeopleTip(
  anchor: { top: number; bottom: number; left: number; right: number },
  tip: { width: number; height: number },
  viewport: { width: number; height: number },
): { top: number; left: number; side: "above" | "below" } {
  const margin = 8;
  const gap = 8;
  const above = anchor.top - gap - tip.height;
  const side = above >= margin ? "above" : "below";
  let top = side === "above" ? above : anchor.bottom + gap;
  if (top + tip.height > viewport.height - margin) top = Math.max(margin, viewport.height - margin - tip.height);
  const center = anchor.left + (anchor.right - anchor.left) / 2 - tip.width / 2;
  const left = Math.max(margin, Math.min(center, viewport.width - margin - tip.width));
  return { top: Math.round(top), left: Math.round(left), side };
}

function horizontal(
  input: { anchor: Box; popWidth: number; viewportWidth: number },
  fixed: boolean,
): { left: string; right: string } {
  const overflowsRight = input.anchor.left + input.popWidth > input.viewportWidth - MARGIN;
  if (!overflowsRight) {
    return fixed ? { left: `${Math.round(input.anchor.left)}px`, right: "auto" } : { left: "", right: "" };
  }
  const aligned = input.anchor.right - input.popWidth;
  if (aligned < MARGIN) {
    return fixed
      ? { left: `${MARGIN}px`, right: "auto" }
      : { left: `${Math.round(MARGIN - input.anchor.left)}px`, right: "auto" };
  }
  return fixed
    ? { left: `${Math.round(aligned)}px`, right: "auto" }
    : { left: "auto", right: "0px" };
}
