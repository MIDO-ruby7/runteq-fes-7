"use client";

import { useState } from "react";
import { makeConfetti } from "@/lib/confetti";

export function ThanksBurst({ onClose }: { onClose: () => void }) {
  const [bits] = useState(() => makeConfetti(96, Math.floor(Math.random() * 100000) + 1));
  return (
    <div className="thanks-screen" role="dialog" aria-label="投票へのお礼">
      <div className="thanks-burst" aria-hidden="true">
        {bits.map((bit, index) => (
          <span
            key={index}
            className="thanks-bit"
            style={{
              left: `${bit.left}%`,
              background: bit.color,
              width: bit.width,
              height: bit.height,
              borderRadius: bit.round ? "99px" : "1px",
              animationDuration: `${1.4 + (bit.duration % 2)}s`,
              animationDelay: `${(bit.delay % 0.4)}s`,
              ["--drift" as string]: `${bit.drift}px`,
              ["--sway" as string]: `${bit.sway}px`,
              ["--spin" as string]: `${bit.spin}deg`,
            }}
          />
        ))}
      </div>
      <p className="thanks-word">大感謝！！！！</p>
      <button type="button" className="thanks-close" onClick={onClose}>
        とじる
      </button>
    </div>
  );
}
