import { placeHeroBubbles, type HeroBubble } from "@/lib/hero-bubbles";

export function HeroBubbles({ initial }: { initial: HeroBubble[] }) {
  const bubbles = placeHeroBubbles(initial);
  if (bubbles.length === 0) return null;
  return (
    <div className="hero-bubbles" aria-hidden="true">
      {bubbles.map((bubble) => (
        <p key={bubble.id} className="hero-bubble" style={{ left: bubble.x, top: bubble.y, animationDelay: bubble.delay }}>
          {bubble.text}
        </p>
      ))}
    </div>
  );
}
