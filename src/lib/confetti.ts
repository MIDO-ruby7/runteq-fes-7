const COLORS = ["#ff4d6d", "#3d6bff", "#ffd23f", "#3ecf8e", "#a855f7", "#ff7a59"];

function mix(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export type ConfettiPiece = {
  left: number;
  delay: number;
  duration: number;
  width: number;
  height: number;
  round: boolean;
  color: string;
  drift: number;
  sway: number;
  spin: number;
};

/** Stable, mixed pieces. Color is chosen independently of horizontal position. */
export function makeConfetti(count: number, seed: number): ConfettiPiece[] {
  const rand = mix(seed);
  return Array.from({ length: count }, () => {
    const width = 6 + rand() * 10;
    return {
      left: rand() * 100,
      delay: rand() * 8,
      duration: 5.5 + rand() * 7,
      width,
      height: width * (0.55 + rand() * 1.3),
      round: rand() > 0.62,
      color: COLORS[Math.floor(rand() * COLORS.length)] ?? COLORS[0],
      drift: (rand() - 0.5) * 180,
      sway: (rand() - 0.5) * 90,
      spin: 160 + rand() * 520,
    };
  });
}
