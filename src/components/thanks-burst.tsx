"use client";

const bits = Array.from({ length: 48 }, (_, index) => ({
  left: `${(index * 17) % 100}%`,
  delay: `${(index % 8) * 0.08}s`,
  color: ["#ff4d6d", "#3d6bff", "#ffd23f", "#3ecf8e", "#a855f7", "#ff7a59"][index % 6],
  rotate: `${index * 24}deg`,
}));

export function ThanksBurst({ onClose }: { onClose: () => void }) {
  return (
    <div className="thanks-screen" role="dialog" aria-label="投票へのお礼">
      <div className="thanks-burst" aria-hidden="true">
        {bits.map((bit, index) => (
          <span
            key={index}
            className="thanks-bit"
            style={{ left: bit.left, background: bit.color, animationDelay: bit.delay, ["--spin" as string]: bit.rotate }}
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
