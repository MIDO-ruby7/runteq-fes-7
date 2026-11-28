"use client";

import { useEffect, useState } from "react";
import { formatRemaining } from "@/lib/format";

export function Countdown({
  nowIso,
  targetIso,
  label,
}: {
  nowIso: string;
  targetIso: string | null;
  label: string;
}) {
  const initial = targetIso
    ? formatRemaining(new Date(targetIso).getTime() - new Date(nowIso).getTime())
    : "";
  const [text, setText] = useState(initial);

  useEffect(() => {
    if (!targetIso) return;
    const base = new Date(nowIso).getTime();
    const started = Date.now();
    const target = new Date(targetIso).getTime();
    const tick = () => setText(formatRemaining(target - (base + (Date.now() - started))));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [nowIso, targetIso]);

  if (!targetIso) {
    return <p className="font-display text-2xl">{label}</p>;
  }

  return (
    <p>
      <span className="block text-sm opacity-80">{label}</span>
      <span className="font-display text-4xl tracking-wide sm:text-5xl">{text}</span>
    </p>
  );
}
