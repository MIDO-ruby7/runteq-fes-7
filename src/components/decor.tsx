import Image from "next/image";

const ticker = ["第7回 RUNTEQ祭", "2027.1.9 SAT 15:00–16:00", "在校生も卒業生も", "アプリを出して、触って、投票する"];

export function FestMarquee() {
  const line = [...ticker, ...ticker];
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        {line.map((word, index) => (
          <span key={`${word}-${index}`}>{word}</span>
        ))}
      </div>
    </div>
  );
}

const garland = [
  { src: "/lanterns/lantern-stripe-a.png", left: "1%", top: "10px", delay: "0s", mx: "12%", my: "0px" },
  { src: "/lanterns/lantern-stripe-c.png", left: "12%", top: "36px", delay: "-0.5s", mx: "31%", my: "16px" },
  { src: "/lanterns/lantern-sai.png", left: "23%", top: "16px", delay: "-1s" },
  { src: "/lanterns/lantern-stripe-b.png", left: "35%", top: "48px", delay: "-1.4s" },
  { src: "/lanterns/lantern-stripe-a.png", left: "46%", top: "18px", delay: "-0.3s", mx: "50%", my: "0px" },
  { src: "/lanterns/lantern-sai-b.png", left: "57%", top: "42px", delay: "-1.7s", mx: "69%", my: "16px" },
  { src: "/lanterns/lantern-stripe-c.png", left: "68%", top: "14px", delay: "-0.8s" },
  { src: "/lanterns/lantern-stripe-b.png", left: "79%", top: "46px", delay: "-1.2s" },
  { src: "/lanterns/lantern-sai.png", left: "90%", top: "12px", delay: "-0.6s", mx: "88%", my: "0px" },
];

const confetti = [
  { left: "6%", color: "#ff4d6d", delay: "0s", duration: "8.4s", w: 8, h: 12, drift: 16 },
  { left: "14%", color: "#3d6bff", delay: "-2.1s", duration: "9.2s", w: 9, h: 9, drift: -18, round: true },
  { left: "22%", color: "#ffd23f", delay: "-4.4s", duration: "7.6s", w: 7, h: 11, drift: 12 },
  { left: "31%", color: "#3ecf8e", delay: "-1.2s", duration: "10s", w: 8, h: 8, drift: -10, round: true },
  { left: "39%", color: "#a855f7", delay: "-5.5s", duration: "8.8s", w: 7, h: 13, drift: 20 },
  { left: "48%", color: "#ff7a59", delay: "-3.3s", duration: "9.6s", w: 10, h: 7, drift: -16 },
  { left: "57%", color: "#3d6bff", delay: "-6.2s", duration: "8s", w: 8, h: 8, drift: 14, round: true },
  { left: "66%", color: "#ff4d6d", delay: "-0.6s", duration: "11s", w: 6, h: 12, drift: -12 },
  { left: "74%", color: "#ffd23f", delay: "-4.8s", duration: "7.8s", w: 9, h: 9, drift: 18, round: true },
  { left: "83%", color: "#3ecf8e", delay: "-2.7s", duration: "9.4s", w: 7, h: 11, drift: -20 },
  { left: "91%", color: "#a855f7", delay: "-7s", duration: "8.6s", w: 8, h: 8, drift: 10, round: true },
  { left: "18%", color: "#ff7a59", delay: "-8.1s", duration: "10.4s", w: 6, h: 10, drift: 8 },
];

export function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {confetti.map((bit, index) => (
        <span
          key={index}
          className="confetti-bit"
          style={{
            left: bit.left,
            background: bit.color,
            width: bit.w,
            height: bit.h,
            borderRadius: bit.round ? "99px" : "1px",
            animationDelay: bit.delay,
            animationDuration: bit.duration,
            ["--drift" as string]: `${bit.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

export function Garland() {
  return (
    <div className="garland" aria-hidden="true">
      <svg className="garland-strings string-wide" viewBox="0 0 1200 150" preserveAspectRatio="none">
        <path
          d="M-10 18 C 90 78, 170 8, 270 62 S 430 6, 540 68 S 700 10, 820 64 S 980 8, 1210 36"
          fill="none"
          stroke="#1d2a4d"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <svg className="garland-strings string-narrow" viewBox="0 0 100 40" preserveAspectRatio="none">
        <path
          d="M-4 14 C 2 14, 6 6, 12 6 C 20 6, 24 22, 31 22 C 38 22, 43 6, 50 6 C 57 6, 62 22, 69 22 C 76 22, 82 6, 88 6 C 94 6, 102 14, 106 16"
          fill="none"
          stroke="#1d2a4d"
          strokeWidth="2.4"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {garland.map((item) => (
        <span
          key={`${item.src}-${item.left}`}
          className="garland-item"
          data-mobile={item.mx ? "true" : undefined}
          style={{
            left: item.left,
            top: item.top,
            animationDelay: item.delay,
            ...(item.mx ? { "--mx": item.mx, "--my": item.my } : {}),
          }}
        >
          <Image src={item.src} alt="" width={180} height={240} className="garland-img" />
        </span>
      ))}
    </div>
  );
}

export function HeroScene() {
  return (
    <Image
      src="/illust/hero-festival.png"
      alt="ノートPCを囲む屋台とステージ、投票箱、猫とロボットの文化祭"
      width={1256}
      height={702}
      className="fv-scene"
      priority
    />
  );
}

export function SpotArt({ src }: { src: string }) {
  return <Image src={src} alt="" width={640} height={640} className="spot-art" />;
}

export function SectionLantern({ src = "/lanterns/lantern-stripe-a.png" }: { src?: string }) {
  return <Image src={src} alt="" width={64} height={86} className="accent-lantern" />;
}
